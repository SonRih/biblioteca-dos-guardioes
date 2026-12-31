-- Fase 15.1 (ADR-091): baú do ano — tamanho pelas metas, prêmios pelo estilo.

begin;

select plan(20);

-- Estilo: os mesmos casos de src/domain/stats/player-style.parity.test.ts.
create function pg_temp.recap(total int, coop int, games int, secs int, top int, genres int[]) returns jsonb
language sql as $$
  select jsonb_build_object(
    'overview', jsonb_build_object(
      'completions', jsonb_build_object('total', total, 'coop', coop, 'unique_games', games),
      'playtime', jsonb_build_object('sessions_seconds', secs, 'approx_seconds', 0)),
    'top_games', case when top is null then '[]'::jsonb
      else jsonb_build_array(jsonb_build_object('title', 'Jogo', 'value', top)) end,
    'top_genres', coalesce((select jsonb_agg(jsonb_build_object('key', 'g' || o, 'value', v) order by o)
      from unnest(genres) with ordinality u(v, o)), '[]'::jsonb));
$$;

select is(private.retro_style(pg_temp.recap(4, 3, 4, 0, null, '{}')), 'COMPANHEIRO', 'mais da metade em co-op');
select is(private.retro_style(pg_temp.recap(2, 2, 2, 0, null, '{}')), 'GUARDIAO', 'menos de 3 conclusões não define');
select is(private.retro_style(pg_temp.recap(1, 0, 1, 40000, 30000, '{30000,10000}')), 'ESPECIALISTA', 'um jogo dominou');
select is(private.retro_style(pg_temp.recap(1, 0, 1, 35999, 35999, '{35999}')), 'GUARDIAO', 'menos de 10 h não define');
select is(private.retro_style(pg_temp.recap(14, 0, 14, 40000, 5000, '{20000,20000}')), 'CONQUISTADOR', 'um por mês');
select is(private.retro_style(pg_temp.recap(2, 0, 2, 50000, 9000, '{12000,11000,10000,9000,8000}')), 'EXPLORADOR', 'cinco gêneros sem dono');
select is(private.retro_style(pg_temp.recap(12, 6, 12, 0, null, '{}')), 'COMPANHEIRO', 'empate segue a ordem do cliente');

select is(array(select private.retro_tier(n) from generate_series(0, 8) n)::int[],
  '{1,1,1,2,2,3,3,4,4}'::int[], 'baú por metas cumpridas: 0, 3, 5 e 7');

insert into auth.users (id, email) values
  ('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', 'a@teste.local'),
  ('bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb', 'b@teste.local');
insert into public.games (id, title)
select ('01920000-0000-7000-8000-00000034000' || n)::uuid, 'Jogo ' || n from generate_series(1, 4) n;

-- A: 1 conclusão de 60 h sem nota → 1 meta (50 h) → madeira.
set local role authenticated;
set local request.jwt.claims to '{"sub": "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa", "role": "authenticated"}';
select public.add_to_library('01920000-0000-7000-8000-00000340a001', '01920000-0000-7000-8000-000000340001');
select public.save_completion('01920000-0000-7000-8000-00000340c001', '01920000-0000-7000-8000-00000340a001',
  'DAY', '2026-03-10', p_duration_seconds => 216000);
reset role;

create temp table abertura as
  select private.claim_year_gift_at('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', 2026, '2026-12-20') as s;
select is((select s ->> 'tier' from abertura), '1', 'uma meta: baú de madeira');
select is((select s ->> 'style' from abertura), 'GUARDIAO', 'estilo decidido no servidor');
select is(
  array(select r.key from public.user_rewards ur join public.rewards r on r.id = ur.reward_id
    where ur.user_id = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa' and r.edition_year = 2026 order by r.sort_order),
  array['TITLE_RETRO_2026_GUARDIAO', 'SKIN_RETRO_2026'], 'madeira traz o título do estilo e a skin do ano (ADR-125)');
select is((select jsonb_array_length(s -> 'locked') from abertura), 7, 'mostra o que os baús maiores trariam');

-- A cumpre mais metas: 4 jogos zerados em co-op, com nota → 3 jogos, 50 h, 3 notas = 3 metas → prata.
set local role authenticated;
select public.add_to_library(('01920000-0000-7000-8000-00000340a00' || n)::uuid, ('01920000-0000-7000-8000-00000034000' || n)::uuid)
  from generate_series(2, 4) n;
select public.save_completion(('01920000-0000-7000-8000-00000340c00' || n)::uuid, ('01920000-0000-7000-8000-00000340a00' || n)::uuid,
  'DAY', '2026-05-10', p_mode => 'COOP_LOCAL', p_rating => 8) from generate_series(2, 4) n;
select is(public.year_retrospective(2026) #>> '{gift,tier}', '2', 'três metas: baú de prata');
select is(public.year_retrospective(2026) #>> '{gift,style}', 'GUARDIAO', 'o estilo fica o da primeira abertura');
reset role;

select private.claim_year_gift_at('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', 2026, '2027-01-31');
select private.claim_year_gift_at('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', 2026, '2027-01-31');
select is(
  array(select r.key from public.user_rewards ur join public.rewards r on r.id = ur.reward_id
    where ur.user_id = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa' and r.edition_year = 2026 order by r.sort_order),
  array['TITLE_RETRO_2026_GUARDIAO', 'BORDER_RETRO_2026_GUARDIAO', 'SKIN_RETRO_2026', 'STAND_RETRO_2026'],
  'abrir de novo leva só o que falta, sem duplicar');

-- Apagar um registro não toma o prêmio nem encolhe o baú.
update public.game_completions set deleted_at = now()
  where user_id = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa' and mode = 'COOP_LOCAL';
select is(private.retro_gift_state('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', 2026, '2027-01-31') ->> 'tier', '2',
  'o baú já aberto não encolhe');

-- B: já tinha o kit Eclipse; continua com ele e ainda abre o baú. Tempo importado conta para jogar,
-- sessão importada não conta para registrar.
insert into public.user_rewards (user_id, reward_id)
  select 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb', id from public.rewards where edition_year = 2026 and edition_tier = 4;
set local role authenticated;
set local request.jwt.claims to '{"sub": "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb", "role": "authenticated"}';
select public.add_to_library('01920000-0000-7000-8000-00000340b001', '01920000-0000-7000-8000-000000340001');
select public.save_completion('01920000-0000-7000-8000-00000340d001', '01920000-0000-7000-8000-00000340b001', 'YEAR', '2026-01-01');
select is((public.year_retrospective(2026) #>> '{gift,claimed}')::boolean, false, 'quem tem só o kit Eclipse ainda pode abrir o baú');
select is(jsonb_array_length(public.year_retrospective(2026) #> '{gift,items}'), 2, 'sem metas: o título e a skin');
reset role;

select throws_ok(
  $$ insert into public.rewards (key, type, name, edition_year) values ('TITLE_X', 'TITLE', 'X', 2027) $$,
  '23514', null, 'presente de edição precisa dizer o baú');

set local role authenticated;
select throws_ok(
  $$ select private.retro_goals('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', 2026, '{}') $$,
  '42501', null, 'cliente não chama as regras diretamente');

select * from finish();
rollback;
