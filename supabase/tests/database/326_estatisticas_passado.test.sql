-- Fase 14.2C (ADR-073): o passado conta. Conclusão importada com dia exato aparece no mapa de
-- atividade; o tempo para zerar sai por mês; cada número das conclusões tem a lista de jogos.

begin;

select plan(13);

insert into auth.users (id, email) values
  ('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', 'a@teste.local'),
  ('bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb', 'b@teste.local');
insert into public.games (id, title) values
  ('01920000-0000-7000-8000-000000326001', 'Just Cause 3'),
  ('01920000-0000-7000-8000-000000326002', 'Alan Wake'),
  ('01920000-0000-7000-8000-000000326003', 'Mês Só');

set local role authenticated;
set local request.jwt.claims to '{"sub": "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa", "role": "authenticated"}';

select public.add_to_library('01920000-0000-7000-8000-00000000a001', '01920000-0000-7000-8000-000000326001');
select public.add_to_library('01920000-0000-7000-8000-00000000a002', '01920000-0000-7000-8000-000000326002');
select public.add_to_library('01920000-0000-7000-8000-00000000a003', '01920000-0000-7000-8000-000000326003');

-- Importadas: dia exato (26/01 e 31/01) e só o mês (inseridas como a rotina de importação, fora do papel do app).
reset role;
insert into public.game_completions (id, user_id, user_game_id, completed_on, date_precision, origin, duration_seconds, mode)
values
  ('01920000-0000-7000-8000-00000000b001', 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', '01920000-0000-7000-8000-00000000a001', '2026-01-26', 'DAY', 'IMPORT', 22800, 'SOLO'),
  ('01920000-0000-7000-8000-00000000b002', 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', '01920000-0000-7000-8000-00000000a002', '2026-01-31', 'DAY', 'IMPORT', 18000, 'COOP_ONLINE'),
  ('01920000-0000-7000-8000-00000000b003', 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', '01920000-0000-7000-8000-00000000a003', '2026-01-01', 'MONTH', 'IMPORT', 3600, 'SOLO');
set local role authenticated;
-- Segunda conclusão (replay) do Just Cause 3, no app.
select public.save_completion('01920000-0000-7000-8000-00000000b004', '01920000-0000-7000-8000-00000000a001', 'DAY', '2026-02-10', p_duration_seconds => 18000);

-- Mapa de atividade: sem "incluir importados", a conclusão importada de dia exato conta.
select is((public.activity_heatmap(2026) ->> 'active_days')::int, 3, 'dias com conclusão de dia exato contam, mesmo importadas (26/01, 31/01 e 10/02)');
select is(
  (select e -> 'completed' -> 0 ->> 'title' from jsonb_array_elements(public.activity_heatmap(2026) -> 'days') e where e ->> 'date' = '2026-01-31'),
  'Alan Wake', 'o dia traz o título zerado para o tooltip'
);
select is(
  (public.activity_heatmap(2026) -> 'excluded' ->> 'partial')::int, 1,
  'conclusão só com o mês fica fora do mapa, contada'
);
select is((public.activity_heatmap(2026) -> 'excluded' ->> 'imports')::int, 0, 'importada com dia não é "excluída"');

-- Série mensal: jogos zerados e tempo para zerar por mês.
select results_eq(
  $$ select (e ->> 'start')::date, (e ->> 'total')::int, (e ->> 'duration_seconds')::int, (e ->> 'with_duration')::int
     from jsonb_array_elements(public.stats_completions('month', null, '2026-01-01', '2026-12-31') -> 'series') e
     order by 1 $$,
  $$ values ('2026-01-01'::date, 3, 44400, 3), ('2026-02-01'::date, 1, 18000, 1) $$,
  'por mês: conclusões e soma do tempo para zerar (não distribuído por dia)'
);

-- Listas por trás dos números.
select is((public.stats_completion_games('total', null, null, '2026-01-01', '2026-12-31') ->> 'completions')::int, 4, 'total: 4 conclusões');
select is((public.stats_completion_games('total', null, null, '2026-01-01', '2026-12-31') ->> 'games')::int, 3, 'total: 3 jogos');
select is(
  (select count(*)::int from jsonb_array_elements(public.stats_completion_games('replays', null, null, '2026-01-01', '2026-12-31') -> 'items')),
  1, 'replays: só o Just Cause 3'
);
select is(
  (public.stats_completion_games('coop', null, null) -> 'items' -> 0 ->> 'title'), 'Alan Wake', 'co-op: Alan Wake'
);
select is(
  (public.stats_completion_games('mode', 'COOP_ONLINE', null) ->> 'games')::int, 1, 'por modo'
);
select is(
  (public.stats_completion_games('first', null, null, '2026-02-01', '2026-02-28') ->> 'games')::int, 0, 'período sem primeiras vezes: lista vazia'
);
select throws_ok($$ select public.stats_completion_games('nada') $$, '22023', null, 'grupo inválido');

-- Outro usuário nunca vê a lista do dono.
set local request.jwt.claims to '{"sub": "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb", "role": "authenticated"}';
select is((public.stats_completion_games('total', null, null) ->> 'games')::int, 0, 'B não vê jogos de A');

select * from finish();
rollback;
