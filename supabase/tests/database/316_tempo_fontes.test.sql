-- Fase 13D: tempo das lojas nas estatísticas e na página do jogo (doc 18 regra 20, ADR-064).

begin;

select plan(19);

insert into auth.users (id, email) values
  ('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', 'a@teste.local'),
  ('bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb', 'b@teste.local');

insert into public.games (id, title) values
  ('01920000-0000-7000-8000-00000000d001', 'Just Cause 3'),
  ('01920000-0000-7000-8000-00000000d002', 'Borderlands 2'),
  ('01920000-0000-7000-8000-00000000d003', 'Jogo Antigo'),
  ('01920000-0000-7000-8000-00000000d004', 'Sem Tempo');

insert into public.user_games (id, user_id, game_id, status, origin) values
  ('01920000-0000-7000-8000-00000000e001', 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', '01920000-0000-7000-8000-00000000d001', 'PLAYING', 'IMPORT'),
  ('01920000-0000-7000-8000-00000000e002', 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', '01920000-0000-7000-8000-00000000d002', 'BACKLOG', 'IMPORT'),
  ('01920000-0000-7000-8000-00000000e003', 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', '01920000-0000-7000-8000-00000000d003', 'BACKLOG', 'IMPORT'),
  ('01920000-0000-7000-8000-00000000e004', 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', '01920000-0000-7000-8000-00000000d004', 'BACKLOG', 'IMPORT');

insert into public.integration_accounts (id, user_id, source, external_account_id) values
  ('01920000-0000-7000-8000-00000000a001', 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', 'STEAM', '76561198000000001'),
  ('01920000-0000-7000-8000-00000000a002', 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', 'PLAYNITE', 'playnite');

insert into public.external_library_entries (
  id, user_id, integration_account_id, external_game_id, title, store, playtime_seconds, last_played_at,
  state, imported_user_game_id, fetched_at
) values
  ('01920000-0000-7000-8000-00000000f001', 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', '01920000-0000-7000-8000-00000000a001', '1', 'Just Cause 3', 'steam', 43200, '2026-06-01T12:00:00Z', 'IMPORTED', '01920000-0000-7000-8000-00000000e001', '2026-12-17T10:00:00Z'),
  ('01920000-0000-7000-8000-00000000f002', 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', '01920000-0000-7000-8000-00000000a001', '2', 'Borderlands 2', 'steam', 172800, '2026-12-01T12:00:00Z', 'IMPORTED', '01920000-0000-7000-8000-00000000e002', '2026-12-17T10:00:00Z'),
  ('01920000-0000-7000-8000-00000000f003', 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', '01920000-0000-7000-8000-00000000a001', '3', 'Jogo Antigo', 'steam', 36000, '2025-03-01T12:00:00Z', 'IMPORTED', '01920000-0000-7000-8000-00000000e003', '2026-12-17T10:00:00Z');

insert into public.playtime_snapshots (id, user_id, user_game_id, source, total_seconds, as_of, origin, integration_account_id) values
  ('01920000-0000-7000-8000-00000000c001', 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', '01920000-0000-7000-8000-00000000e001', 'STEAM', 36000, '2026-05-01T12:00:00Z', 'IMPORT', '01920000-0000-7000-8000-00000000a001'),
  ('01920000-0000-7000-8000-00000000c002', 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', '01920000-0000-7000-8000-00000000e001', 'STEAM', 43200, '2026-06-01T12:00:00Z', 'IMPORT', '01920000-0000-7000-8000-00000000a001'),
  ('01920000-0000-7000-8000-00000000c003', 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', '01920000-0000-7000-8000-00000000e002', 'STEAM', 172800, '2026-12-01T12:00:00Z', 'IMPORT', '01920000-0000-7000-8000-00000000a001'),
  ('01920000-0000-7000-8000-00000000c004', 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', '01920000-0000-7000-8000-00000000e003', 'STEAM', 36000, '2025-03-01T12:00:00Z', 'IMPORT', '01920000-0000-7000-8000-00000000a001');

insert into public.game_sessions (id, user_id, user_game_id, local_date, tz, duration_seconds, source, origin) values
  ('01920000-0000-7000-8000-00000000b001', 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', '01920000-0000-7000-8000-00000000e001', '2026-05-10', 'America/Sao_Paulo', 3600, 'MANUAL', 'MANUAL');

create function pg_temp.totals(p_from date, p_to date, p_imports boolean default true) returns jsonb language sql as $$
  select public.stats_game_totals(
    'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', p_from, p_to, null, null, null, null, p_imports, 50
  )
$$;

set local role authenticated;
set local request.jwt.claims to '{"sub": "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa", "role": "authenticated"}';

-- Total por jogo no ano -----------------------------------------------------------------------------

select is((pg_temp.totals('2026-01-01', '2026-12-31') ->> 'games')::int, 2, '2026: dois jogos jogados no ano');
select is(
  (select string_agg(i ->> 'title', ',' order by (i ->> 'total_seconds')::bigint desc)
   from jsonb_array_elements(pg_temp.totals('2026-01-01', '2026-12-31') -> 'items') i),
  'Borderlands 2,Just Cause 3', 'ordenado pelo total acumulado'
);
select is(
  (select (i ->> 'total_seconds')::bigint from jsonb_array_elements(pg_temp.totals('2026-01-01', '2026-12-31') -> 'items') i
   where i ->> 'title' = 'Borderlands 2'),
  172800::bigint, 'o total é o acumulado do jogo (48 h), não "horas do ano"'
);
select is(
  (select i ->> 'reason' from jsonb_array_elements(pg_temp.totals('2026-01-01', '2026-12-31') -> 'items') i
   where i ->> 'title' = 'Borderlands 2'),
  'LAST_PLAYED', 'entrou pela última vez jogado no ano'
);
select is(
  (select i ->> 'last_played_on' from jsonb_array_elements(pg_temp.totals('2026-01-01', '2026-12-31') -> 'items') i
   where i ->> 'title' = 'Borderlands 2'),
  '2026-12-01', 'devolve a última vez jogado'
);
select is(
  (select i ->> 'reason' from jsonb_array_elements(pg_temp.totals('2026-01-01', '2026-12-31') -> 'items') i
   where i ->> 'title' = 'Just Cause 3'),
  'SESSION', 'sessão no ano tem prioridade como motivo'
);
select is(
  (pg_temp.totals('2026-01-01', '2026-12-31') ->> 'total_seconds')::bigint,
  (172800 + 43200 + 3600)::bigint, 'soma = totais acumulados dos jogos listados (lojas + sessões)'
);
select is(
  (select count(*)::int from jsonb_array_elements(pg_temp.totals('2026-01-01', '2026-12-31') -> 'items') i
   where i ->> 'title' in ('Jogo Antigo', 'Sem Tempo')),
  0, 'quem só jogou em 2025 e quem não tem tempo não entra em 2026'
);

-- Intervalo entre snapshots e outro ano ---------------------------------------------------------------

select is(
  (select i ->> 'reason' from jsonb_array_elements(pg_temp.totals('2026-06-01', '2026-06-30') -> 'items') i
   where i ->> 'title' = 'Just Cause 3'),
  'INTERVAL', 'o intervalo entre snapshots em junho conta como jogado em junho'
);
select is(
  (select string_agg(i ->> 'title', ',') from jsonb_array_elements(pg_temp.totals('2025-01-01', '2025-12-31') -> 'items') i),
  'Jogo Antigo', '2025: só o jogo da última vez jogado em 2025'
);
select is((pg_temp.totals(null, null) ->> 'games')::int, 3, 'a vida toda: todos com tempo');
select is(
  (pg_temp.totals('2026-01-01', '2026-12-31', false) ->> 'games')::int, 1,
  'sem importações: sobra só o jogo com sessão própria'
);

-- Visibilidade e escrita -------------------------------------------------------------------------------

set local request.jwt.claims to '{"sub": "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb", "role": "authenticated"}';
select throws_ok(
  $$ select public.stats_game_totals('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa') $$,
  '42501', null, 'estatísticas privadas de outra pessoa não abrem'
);
select throws_ok(
  $$ select public.set_sync_on_open('01920000-0000-7000-8000-00000000a001', true) $$,
  'P0002', null, 'outra pessoa não liga a sincronização de uma conta alheia'
);
select throws_ok(
  $$ select public.import_set_recent_playtime('01920000-0000-7000-8000-00000000a001', '[{"id":"1","seconds":10}]') $$,
  'P0002', null, 'outra pessoa não grava as 2 semanas de uma conta alheia'
);

set local request.jwt.claims to '{"sub": "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa", "role": "authenticated"}';
select public.set_sync_on_open('01920000-0000-7000-8000-00000000a001', true);
select is(
  (select sync_on_open from public.integration_accounts where id = '01920000-0000-7000-8000-00000000a001'),
  true, 'o dono liga "sincronizar ao abrir"'
);
select throws_ok(
  $$ select public.set_sync_on_open('01920000-0000-7000-8000-00000000a002', true) $$,
  'P0002', null, 'só a Steam tem sincronização ao abrir'
);
select throws_ok(
  $$ select public.import_set_recent_playtime('01920000-0000-7000-8000-00000000a001', '[{"id":"1","seconds":-1}]') $$,
  '22023', null, 'tempo negativo das 2 semanas é rejeitado'
);
select public.import_set_recent_playtime('01920000-0000-7000-8000-00000000a001', '[{"id":"1","seconds":7200}]');
select is(
  (public.game_import_sources('01920000-0000-7000-8000-00000000e001') -> 0 ->> 'playtime_2weeks_seconds')::int,
  7200, 'a página do jogo recebe as 2 semanas e a data da sincronização'
);

select * from finish();
rollback;
