-- Fase 15.4 (ADR-095): presente de Natal, efeitos, decoração do quarto e lembrança.

begin;

select plan(27);

insert into auth.users (id, email) values
  ('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', 'a@teste.local'),
  ('bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb', 'b@teste.local');
insert into public.games (id, title)
select ('01920000-0000-7000-8000-00000034300' || n)::uuid, 'Jogo ' || n from generate_series(1, 3) n;

create function pg_temp.premio(p_key text) returns uuid language sql as
  $$ select id from public.rewards where key = p_key $$;
create function pg_temp.a() returns uuid language sql immutable as
  $$ select 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa'::uuid $$;
create function pg_temp.b() returns uuid language sql immutable as
  $$ select 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb'::uuid $$;
create function pg_temp.armario(p_user uuid, p_dia date) returns jsonb language sql as
  $$ select private.wardrobe_at(p_user, p_dia) $$;
create function pg_temp.presente(p_user uuid, p_dia date) returns jsonb language sql as $$
  select e from jsonb_array_elements(private.wardrobe_at(p_user, p_dia) -> 'events') e where e ->> 'kind' = 'GIFT'
$$;

select results_eq(
  $$ select starts_on, ends_on, needs::int from public.events where key = 'NATAL_2026' $$,
  $$ values ('2026-12-25'::date, '2027-01-06'::date, 0) $$, 'do Natal ao Dia de Reis, sem missão');
select is((select count(*)::int from public.rewards where event_series = 'NATAL_2026'), 7, 'sete itens na caixa');

-- Surpresa até a hora.
select is(pg_temp.presente(pg_temp.a(), '2026-12-24'), null, 'antes do Natal ninguém vê o presente');
select is(pg_temp.presente(pg_temp.a(), '2026-12-25') ->> 'claimed', 'false', 'no Natal ele chega, fechado');
select is(
  (select count(*)::int from jsonb_array_elements(pg_temp.armario(pg_temp.a(), '2026-12-25') -> 'skins') s
    where s ->> 'key' = 'SKIN_NATAL_2026'),
  0, 'a skin do presente fechado não aparece na lista');
select throws_ok(
  format('select private.claim_gift_at(%L, %L, %L)', pg_temp.a(), 'NATAL_2026', '2026-12-24'),
  '22023', 'este presente não está aberto', 'não abre antes');
select throws_ok(
  format('select private.claim_gift_at(%L, %L, %L)', pg_temp.a(), 'CABRA_2027', '2027-02-10'),
  '22023', 'presente inválido', 'evento com missão não é presente');

-- A tem uma jornada; B acabou de criar a conta.
set local role authenticated;
set local request.jwt.claims to '{"sub": "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa", "role": "authenticated"}';
select public.add_to_library(('01920000-0000-7000-8000-00000343a00' || n)::uuid, ('01920000-0000-7000-8000-00000034300' || n)::uuid)
from generate_series(1, 3) n;
select public.save_completion('01920000-0000-7000-8000-00000343c001', '01920000-0000-7000-8000-00000343a001',
  'DAY', '2010-05-01');
select public.save_completion('01920000-0000-7000-8000-00000343c002', '01920000-0000-7000-8000-00000343a002',
  'DAY', '2026-11-02', p_participants => array['Diego']);
reset role;

select lives_ok(format('select private.claim_gift_at(%L, %L, %L)', pg_temp.a(), 'NATAL_2026', '2026-12-25'), 'abre no Natal');
select lives_ok(format('select private.claim_gift_at(%L, %L, %L)', pg_temp.a(), 'NATAL_2026', '2026-12-26'), 'abrir de novo não dá erro');
select is(
  (select count(*)::int from public.user_rewards ur join public.rewards r on r.id = ur.reward_id
    where ur.user_id = pg_temp.a() and r.event_series = 'NATAL_2026'),
  7, 'os sete itens, uma vez cada');
select results_eq(
  format($$ select evidence ->> 'games', evidence ->> 'completed', evidence #>> '{first,title}',
    evidence #>> '{first,year}', evidence #>> '{last,title}', evidence #>> '{companion,name}', evidence ->> 'on'
    from public.user_rewards where user_id = %L and reward_id = %L $$, pg_temp.a(), pg_temp.premio('CARD_NATAL_2026')),
  $$ values ('3', '2', 'Jogo 1', '2010', 'Jogo 2', 'Diego', '2026-12-25') $$, 'o cartão guarda o retrato do dia');
select is(
  (select count(*)::int from public.user_rewards where user_id = pg_temp.a() and evidence is not null),
  1, 'só o cartão tem retrato');
select lives_ok(format('select private.claim_gift_at(%L, %L, %L)', pg_temp.b(), 'NATAL_2026', '2027-01-06'), 'conta nova também ganha, até o último dia');
select is(
  (select evidence ->> 'games' from public.user_rewards where user_id = pg_temp.b() and evidence is not null),
  '0', 'biblioteca vazia: cartão com zero');
select throws_ok(
  format('select private.claim_gift_at(%L, %L, %L)', pg_temp.b(), 'NATAL_2026', '2027-01-07'),
  '22023', 'este presente não está aberto', 'depois do Dia de Reis não abre mais');

-- Guarda-roupa: edição única, itens guardados e eventos ao mesmo tempo.
select is(
  (select s ->> 'unique' from jsonb_array_elements(pg_temp.armario(pg_temp.a(), '2027-06-01') -> 'skins') s
    where s ->> 'key' = 'SKIN_NATAL_2026'),
  'true', 'quem ganhou continua com a skin, marcada como edição única');
select is(jsonb_array_length(pg_temp.armario(pg_temp.a(), '2027-06-01') -> 'items'), 3, 'efeito, decoração e cartão');
select is(
  (select count(*)::int from jsonb_array_elements(pg_temp.armario(pg_temp.b(), '2027-06-01') -> 'skins') s
    where s ->> 'key' = 'SKIN_CABRA'),
  0, 'evento que passou e não volta some para quem não ganhou');
select is(
  (select array_agg(e ->> 'key') from jsonb_array_elements(pg_temp.armario(pg_temp.a(), '2026-12-30') -> 'events') e),
  array['NATAL_2026', 'CABRA_2027', 'CARNAVAL_2027'], 'presente e próximo evento juntos');
select is(pg_temp.armario(pg_temp.a(), '2026-12-30') #>> '{event,key}', 'CABRA_2027', 'app antigo segue vendo o evento de missões');

-- Usar: só o que é da pessoa.
set local role authenticated;
select lives_ok($$ select public.set_character(null, '{"outfit": "natal", "hat": "natal", "aura": "neve"}') $$, 'veste a skin e o efeito');
select lives_ok(format('select public.set_room_decor(%L)', pg_temp.premio('DECOR_NATAL_2026')), 'põe o pinheiro no quarto');
select is(public.my_wardrobe() ->> 'decor', 'sala-pinheiro', 'o guarda-roupa diz o que está no quarto');
select throws_ok(format('select public.set_room_decor(%L)', pg_temp.premio('SKIN_NATAL_2026')), '42501',
  'decoração não conquistada', 'só decoração vai para o quarto');
select is(
  (select count(*)::int from jsonb_array_elements(public.my_rewards()) r
    where r ->> 'type' not in ('TITLE', 'AVATAR_BORDER', 'PROFILE_BANNER')),
  0, 'a lista de títulos e molduras não muda de forma');
reset role;
delete from auth.users where id = pg_temp.b();
insert into auth.users (id, email) values ('bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb', 'b2@teste.local');
set local role authenticated;
set local request.jwt.claims to '{"sub": "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb", "role": "authenticated"}';
select throws_ok($$ select public.set_character(null, '{"aura": "neve"}') $$, '42501',
  'esta skin ainda não foi conquistada', 'efeito que não é da pessoa não veste');
reset role;
set local role anon;
select throws_ok($$ select public.claim_gift('NATAL_2026') $$, '42501', null, 'anônimo não abre');
reset role;

select * from finish();
rollback;
