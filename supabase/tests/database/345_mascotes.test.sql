-- Fase 15.6 (ADR-097): criaturas, lendárias, mascotes e efeitos por missão.

begin;

select plan(13);

insert into auth.users (id, email) values
  ('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', 'a@teste.local'),
  ('bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb', 'b@teste.local');
insert into public.games (id, title) select ('01920000-0000-7000-8000-00000345200' || n)::uuid, 'Jogo ' || n
from generate_series(1, 2) n;

create function pg_temp.premio(p_key text) returns uuid language sql as
  $$ select id from public.rewards where key = p_key $$;
create function pg_temp.a() returns uuid language sql immutable as
  $$ select 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa'::uuid $$;
create function pg_temp.peca(p_ref text) returns jsonb language sql as $$
  select p from jsonb_array_elements(private.wardrobe_at(pg_temp.a(), '2026-12-27') -> 'pieces') p
  where p ->> 'asset_ref' = p_ref
$$;

select is(
  (select count(*)::int from public.rewards r where r.by_quests and (r.rarity is null
    or not exists (select 1 from public.quests q where q.reward_id = r.id))),
  0, 'todo prêmio de missão tem etapa e selo');
select is(
  (select count(*)::int from public.quests q where q.genres is not null
    and exists (select 1 from unnest(q.genres) s where not exists (select 1 from public.genres g where g.slug = s))),
  0, 'os gêneros existem');
select is(jsonb_array_length(private.wardrobe_at(pg_temp.a(), '2026-12-27') -> 'pieces'), 30,
  'vinte e dois mascotes e oito efeitos, com ou sem dono');
select is(jsonb_array_length(private.wardrobe_at(pg_temp.a(), '2026-12-27') -> 'items'), 0,
  'peça que falta não aparece entre as que a pessoa tem');

set local role authenticated;
set local request.jwt.claims to '{"sub": "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa", "role": "authenticated"}';
select throws_ok(
  $$ select public.set_character(null, '{"pet": "lobo", "petColor": "#7a6a5c"}') $$, '42501', null,
  'mascote que falta não acompanha ninguém');
select throws_ok(
  $$ select public.set_character(null, '{"aura": "chamas"}') $$, '42501', null, 'nem efeito que falta');
select throws_ok(
  format('select public.claim_skin(%L)', pg_temp.premio('PET_LOBO')), '42501', null, 'missão incompleta não entrega');
select public.add_to_library(('01920000-0000-7000-8000-00000345a00' || n)::uuid, ('01920000-0000-7000-8000-00000345200' || n)::uuid)
from generate_series(1, 2) n;
reset role;
insert into public.game_completions (id, user_id, user_game_id, completed_on, date_precision, mode, visibility, server_seq)
select ('01920000-0000-7000-8000-00000345c00' || n)::uuid, pg_temp.a(), ('01920000-0000-7000-8000-00000345a00' || n)::uuid,
  '2025-02-10', 'DAY', 'COOP_LOCAL', 'PRIVATE', 0 from generate_series(1, 2) n;
select is(pg_temp.peca('mascote-lobo') #>> '{quests,0,done}', 'true', 'dois jogos em co-op: missão feita');

set local role authenticated;
select lives_ok(format('select public.claim_skin(%L)', pg_temp.premio('PET_LOBO')), 'o mesmo resgate das skins entrega o mascote');
select lives_ok(
  $$ select public.set_character(null, '{"pet": "lobo", "petColor": "#7a6a5c"}') $$, 'e ele acompanha o personagem');
reset role;
select isnt(pg_temp.peca('mascote-lobo') ->> 'unlocked_at', null, 'aparece como ganho');
select ok((select bool_and((q ->> 'done')::boolean) from jsonb_array_elements(pg_temp.peca('mascote-lobo') -> 'quests') q),
  'com as missões que o deram, sem nada pendente (ADR-112)');

set local role authenticated;
set local request.jwt.claims to '{"sub": "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb", "role": "authenticated"}';
select throws_ok(
  $$ select public.set_character(null, '{"pet": "lobo"}') $$, '42501', null, 'o mascote de uma pessoa não vale para outra');

select * from finish();
rollback;
