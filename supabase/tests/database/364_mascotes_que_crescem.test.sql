-- ADR-123: cada mascote cresce com o XP que a pessoa ganha enquanto ele está com ela.

begin;

select plan(34);

insert into auth.users (id, email) values
  ('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', 'a@teste.local'),
  ('bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb', 'b@teste.local');

create function pg_temp.a() returns uuid language sql immutable as
  $$ select 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa'::uuid $$;
create function pg_temp.pet(p_name text) returns uuid language sql as
  $$ select id from public.rewards where asset_ref = 'mascote-' || p_name $$;
create function pg_temp.nivel(p_name text) returns text language sql as
  $$ select u.xp || '/' || u.level from public.user_pets u where u.user_id = pg_temp.a() and u.reward_id = pg_temp.pet(p_name) $$;
create function pg_temp.peca(p_name text) returns jsonb language sql as $$
  select p from jsonb_array_elements(private.wardrobe_at(pg_temp.a(), '2026-12-31') -> 'pieces') p
  where p ->> 'asset_ref' = 'mascote-' || p_name
$$;
-- O momento do fato só é escolhido por quem refaz o ledger; aqui, para contar a história no passado.
create function pg_temp.ganha(p_rule text, p_type text, n integer, p_at timestamptz) returns uuid language plpgsql as $$
declare
  v_id uuid;
begin
  perform set_config('app.xp_rebuild', 'on', true);
  v_id := private.grant_xp(pg_temp.a(), p_rule, p_type, pg_temp.fato(n), p_at);
  perform set_config('app.xp_rebuild', 'off', true);
  perform private.refresh_pets(pg_temp.a());
  return v_id;
end;
$$;
create function pg_temp.fato(n integer) returns uuid language sql immutable as
  $$ select ('01920000-0000-7000-8000-0000036400' || lpad(n::text, 2, '0'))::uuid $$;

-- ------------------------------------------------------------ a curva
select is(private.pet_level(0, 2), 1, 'sem XP é filhote');
select is(private.pet_level(1797, 2), 29, 'a um passo de crescer');
select is(private.pet_level(1798, 2), 30, 'o incomum fica adulto com 1.798 de XP');
select is(private.pet_level(4495, 5), 30, 'o lendário, com 4.495');
select is(private.pet_level(999999, 2), 30, 'e ninguém passa do 30');
select is((select count(*)::int from public.rewards where type = 'CHARACTER_PET'), 22, 'vinte e dois mascotes');
select is((select count(*)::int from public.rewards where type = 'CHARACTER_PET' and rarity is null), 0, 'todos com raridade');

-- ------------------------------------------------------------ quem está junto é que cresce
insert into public.user_rewards (user_id, reward_id)
select pg_temp.a(), r.id from public.rewards r where r.asset_ref in ('mascote-gato', 'mascote-lobo', 'mascote-dragao');
insert into public.pet_periods (user_id, reward_id, started_at, ended_at) values
  (pg_temp.a(), pg_temp.pet('gato'), '2026-12-02', '2026-12-05'),
  (pg_temp.a(), pg_temp.pet('lobo'), '2026-12-05', null);

select isnt(pg_temp.ganha('COMPLETION', 'completion', 1, '2026-12-01 12:00Z'), null, 'um jogo zerado antes de haver mascote');
select isnt(pg_temp.ganha('COMPLETION', 'completion', 2, '2026-12-03 12:00Z'), null, 'outro com o gato');
select isnt(pg_temp.ganha('SESSION_LOGGED', 'session', 3, '2026-12-06 12:00Z'), null, 'uma sessão com o lobo');
select is(pg_temp.nivel('gato'), '150/8', 'o gato leva só o que foi com ele');
select is(pg_temp.nivel('lobo'), '15/2', 'o lobo começou do 1 e leva o dele');

select is(private.void_xp(pg_temp.a(), pg_temp.fato(2), '2026-12-07'), 1, 'apagar o jogo zerado com o gato');
select is(pg_temp.nivel('gato'), '0/1', 'tira do gato, mesmo com o lobo ao lado agora');
select is(pg_temp.nivel('lobo'), '15/2', 'e não mexe no lobo');
select is(private.restore_xp(pg_temp.a(), pg_temp.fato(2), '2026-12-08'), 1, 'voltar da lixeira');
select is(pg_temp.nivel('gato'), '150/8', 'devolve ao gato');

-- ------------------------------------------------------------ a aparência leva o nível
set local role authenticated;
set local request.jwt.claims to '{"sub": "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa", "role": "authenticated"}';
select lives_ok($$ select public.set_character(null, '{"pet": "gato", "petLevel": 30}') $$, 'pede o gato no nível 30');
select is((select character_look ->> 'petLevel' from public.user_settings), '8', 'mas quem escreve o nível é o servidor');
select throws_ok($$ select public.set_character(null, '{"pet": "gato", "gear": "coleira"}') $$, '42501', null, 'coleira só no nível 10');
select throws_ok($$ select public.set_character(null, '{"pet": "lobo", "ride": true}') $$, '42501', null, 'montar, só no 20');
select throws_ok($$ select public.set_character(null, '{"pet": "gato", "gear": "coroa"}') $$, '22023', null, 'traje que não existe não entra');
select throws_ok(
  $$ insert into public.pet_periods (user_id, reward_id) select auth.uid(), id from public.rewards where asset_ref = 'mascote-dragao' $$,
  '42501', null, 'ninguém escreve o próprio período');
select throws_ok($$ update public.user_pets set level = 30 $$, '42501', null, 'nem o próprio nível');
reset role;
select is(
  (select string_agg(r.asset_ref, ',') from public.pet_periods p join public.rewards r on r.id = p.reward_id
    where p.user_id = pg_temp.a() and p.ended_at is null),
  'mascote-gato', 'trocar fecha o período do lobo e abre o do gato');

-- Sobe o gato ao 10 e confere a aparência guardada, a coleira e o guarda-roupa.
update public.pet_periods set started_at = '2026-12-09' where user_id = pg_temp.a() and ended_at is null;
select pg_temp.ganha('COMPLETION', 'completion', 4, '2026-12-10 12:00Z');
select is((select character_look ->> 'petLevel' from public.user_settings where user_id = pg_temp.a()), '12',
  'cresceu: a aparência guardada já mostra');
set local role authenticated;
select lives_ok($$ select public.set_character(null, '{"pet": "gato", "gear": "coleira"}') $$, 'e a coleira serve');
reset role;
select is(pg_temp.peca('gato') -> 'growth', '{"level": 12, "xp": 300, "from": 286, "to": 336}'::jsonb, 'o guarda-roupa diz quanto falta');

-- Um fato de agora chega sozinho ao mascote, e refazer o ledger refaz os mascotes com ele.
select isnt(private.grant_xp(pg_temp.a(), 'SESSION_LOGGED', 'session', pg_temp.fato(5)), null, 'mais uma sessão, agora');
select is(pg_temp.nivel('gato'), '315/12', 'o gato cresce na hora');
select private.rebuild_xp(pg_temp.a());
select is(pg_temp.nivel('gato'), '0/1', 'sem os registros por trás, nada sobra: o nível é só conta');

-- ------------------------------------------------------------ outros
set local role authenticated;
set local request.jwt.claims to '{"sub": "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb", "role": "authenticated"}';
select is((select count(*)::int from public.user_pets) + (select count(*)::int from public.pet_periods), 0, 'ninguém vê o mascote do outro');
select throws_ok($$ select public.lab_set_pet_level(30) $$, '42501', null, 'o laboratório é só da conta de testes');
reset role;
insert into public.user_roles (user_id, role) values ('bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb', 'TESTER');
set local role authenticated;
select public.lab_set_pet_level(20);
select is((select count(*)::int from public.user_pets where level = 20), 22, 'que põe todos no nível pedido');
reset role;

select * from finish();
rollback;
