-- RPCs set_status e complete_game (ADR-012, ADR-013, doc 06 §1–2).

begin;

select plan(33);

insert into auth.users (id, email) values
  ('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', 'a@teste.local'),
  ('bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb', 'b@teste.local');
insert into public.games (id, title) values ('01920000-0000-7000-8000-0000000000c1', 'Hollow Knight');

set local role authenticated;
set local request.jwt.claims to '{"sub": "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa", "role": "authenticated"}';

insert into public.user_games (id, game_id) values ('01920000-0000-7000-8000-00000000a001', '01920000-0000-7000-8000-0000000000c1');

-- set_status ---------------------------------------------------------------------------

select results_eq(
  $$ select status::text from public.set_status(
       '01920000-0000-7000-8000-00000000a001', 'PLAYING', '01920000-0000-7000-8000-00000000e001') $$,
  $$ values ('PLAYING'::text) $$,
  'set_status muda o status declarado'
);
select results_eq(
  $$ select from_status::text, to_status::text, local_date, date_precision::text
     from public.user_game_status_events where id = '01920000-0000-7000-8000-00000000e001' $$,
  $$ values ('BACKLOG'::text, 'PLAYING'::text, (now() at time zone 'America/Sao_Paulo')::date, 'DAY'::text) $$,
  'set_status grava o evento com a data local'
);
select lives_ok(
  $$ select public.set_status('01920000-0000-7000-8000-00000000a001', 'PLAYING', '01920000-0000-7000-8000-00000000e001') $$,
  'idempotência: reenviar a mesma mutação não falha'
);
select is(
  (select count(*) from public.user_game_status_events where user_game_id = '01920000-0000-7000-8000-00000000a001'),
  2::bigint,
  'idempotência: o reenvio não gera evento novo'
);
select throws_ok(
  $$ select public.set_status('01920000-0000-7000-8000-00000000a001', 'ON_HOLD', '01920000-0000-7000-8000-00000000e002') $$,
  '23514', null, 'ON_HOLD sem motivo é rejeitado'
);
select lives_ok(
  $$ select public.set_status('01920000-0000-7000-8000-00000000a001', 'ON_HOLD', '01920000-0000-7000-8000-00000000e003',
       'WAITING_GROUP', 'Esperando a squad') $$,
  'ON_HOLD com motivo e nota'
);
select results_eq(
  $$ select status::text, hold_reason::text, status_note from public.user_games where id = '01920000-0000-7000-8000-00000000a001' $$,
  $$ values ('ON_HOLD'::text, 'WAITING_GROUP'::text, 'Esperando a squad'::text) $$,
  'agregado reflete pausa com contexto'
);
select throws_ok(
  $$ select public.set_status('01920000-0000-7000-8000-00000000a001', 'DROPPED', '01920000-0000-7000-8000-00000000e004', 'OTHER') $$,
  '23514', null, 'hold_reason só existe com ON_HOLD'
);
select lives_ok(
  $$ select public.set_status('01920000-0000-7000-8000-00000000a001', 'DROPPED', '01920000-0000-7000-8000-00000000e005') $$,
  'DROPPED é decisão explícita e válida a partir de ON_HOLD'
);
select is(
  (select hold_reason from public.user_games where id = '01920000-0000-7000-8000-00000000a001'),
  null,
  'sair de ON_HOLD limpa o motivo'
);
select throws_ok(
  $$ select public.set_status('01920000-0000-7000-8000-00000000a001', 'COMPLETED', '01920000-0000-7000-8000-00000000e006') $$,
  '23514', null, 'COMPLETED por set_status sem conclusão é rejeitado'
);
select lives_ok(
  $$ select public.set_status('01920000-0000-7000-8000-00000000a001', 'PLAYING', '01920000-0000-7000-8000-00000000e007',
       null, null, '2024-01-01', 'YEAR') $$,
  'data do fato parcial ("voltei a jogar em 2024")'
);
select results_eq(
  $$ select local_date, date_precision::text from public.user_game_status_events where id = '01920000-0000-7000-8000-00000000e007' $$,
  $$ values ('2024-01-01'::date, 'YEAR'::text) $$,
  'evento guarda a data do fato e a precisão'
);
select throws_ok(
  $$ select public.set_status('01920000-0000-7000-8000-00000000a001', 'BACKLOG', gen_random_uuid()) $$,
  '22023', null, 'chave de idempotência precisa ser v7'
);
select throws_ok(
  $$ select public.set_status('01920000-0000-7000-8000-0000000000c1', 'BACKLOG', '01920000-0000-7000-8000-00000000e008') $$,
  'P0002', null, 'user_game inexistente'
);

-- complete_game --------------------------------------------------------------------------

select lives_ok(
  $$ select public.complete_game('01920000-0000-7000-8000-00000000a001', '01920000-0000-7000-8000-00000000c001',
       'MONTH', '2025-11-01') $$,
  'complete_game registra a conclusão'
);
select results_eq(
  $$ select status::text from public.user_games where id = '01920000-0000-7000-8000-00000000a001' $$,
  $$ values ('COMPLETED'::text) $$,
  'complete_game marca COMPLETED'
);
select results_eq(
  $$ select to_status::text, local_date, date_precision::text from public.user_game_status_events
     where user_game_id = '01920000-0000-7000-8000-00000000a001' and to_status = 'COMPLETED' $$,
  $$ values ('COMPLETED'::text, '2025-11-01'::date, 'MONTH'::text) $$,
  'evento de conclusão usa a data (parcial) da conclusão'
);
select lives_ok(
  $$ select public.complete_game('01920000-0000-7000-8000-00000000a001', '01920000-0000-7000-8000-00000000c001',
       'MONTH', '2025-11-01') $$,
  'idempotência: reenviar a mesma conclusão não falha'
);
select is(
  (select count(*) from public.game_completions where user_game_id = '01920000-0000-7000-8000-00000000a001'),
  1::bigint,
  'idempotência: a conclusão não é duplicada'
);

-- Replay: COMPLETED → PLAYING → nova conclusão. Conclusões antigas permanecem.
select lives_ok(
  $$ select public.set_status('01920000-0000-7000-8000-00000000a001', 'PLAYING', '01920000-0000-7000-8000-00000000e009') $$,
  'replay: COMPLETED → PLAYING'
);
select lives_ok(
  $$ select public.complete_game('01920000-0000-7000-8000-00000000a001', '01920000-0000-7000-8000-00000000c002',
       'UNKNOWN', null, null, 'UNKNOWN', 'FULL', 'COOP_ONLINE') $$,
  'segunda conclusão (sem data, 100%, co-op)'
);
select is(
  (select count(*) from public.game_completions where user_game_id = '01920000-0000-7000-8000-00000000a001' and deleted_at is null),
  2::bigint,
  'replays preservam o histórico de conclusões'
);
select lives_ok(
  $$ select public.set_status('01920000-0000-7000-8000-00000000a001', 'COMPLETED', '01920000-0000-7000-8000-00000000e00a') $$,
  'set_status para COMPLETED é aceito quando há conclusão ativa'
);
select throws_ok(
  $$ select public.complete_game('01920000-0000-7000-8000-00000000a001', '01920000-0000-7000-8000-00000000c003',
       'DAY', null) $$,
  '23514', null, 'complete_game valida a data parcial'
);

-- Isolamento --------------------------------------------------------------------------------

set local request.jwt.claims to '{"sub": "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb", "role": "authenticated"}';

select throws_ok(
  $$ select public.set_status('01920000-0000-7000-8000-00000000a001', 'DROPPED', '01920000-0000-7000-8000-00000000eb01') $$,
  'P0002', null, 'B não muda o status do jogo de A'
);
select throws_ok(
  $$ select public.complete_game('01920000-0000-7000-8000-00000000a001', '01920000-0000-7000-8000-00000000cb01', 'UNKNOWN') $$,
  'P0002', null, 'B não conclui o jogo de A'
);
select throws_ok(
  $$ select public.set_status('01920000-0000-7000-8000-00000000a001', 'PLAYING', '01920000-0000-7000-8000-00000000e009') $$,
  '23505', null, 'B não reaproveita a chave de idempotência de A para ver o estado'
);
select throws_ok(
  $$ select public.complete_game('01920000-0000-7000-8000-00000000a001', '01920000-0000-7000-8000-00000000c001', 'UNKNOWN') $$,
  '23505', null, 'B não lê a conclusão de A pela chave de idempotência'
);

reset role;
select is(
  (select status::text from public.user_games where id = '01920000-0000-7000-8000-00000000a001'),
  'COMPLETED',
  'status de A intacto'
);

set local role anon;
set local request.jwt.claims to '{"role": "anon"}';
select throws_ok(
  $$ select public.set_status('01920000-0000-7000-8000-00000000a001', 'DROPPED', '01920000-0000-7000-8000-00000000ef01') $$,
  '42501', null, 'anônimo não executa set_status'
);
select throws_ok(
  $$ select public.complete_game('01920000-0000-7000-8000-00000000a001', '01920000-0000-7000-8000-00000000cf01', 'UNKNOWN') $$,
  '42501', null, 'anônimo não executa complete_game'
);

reset role;
select ok(
  (select bool_and(p.prosecdef and 'search_path=""' = any (p.proconfig))
   from pg_proc p join pg_namespace n on n.oid = p.pronamespace
   where n.nspname = 'public' and p.proname in ('set_status', 'complete_game', 'trash_item', 'restore_trash', 'merge_game')),
  'RPCs são SECURITY DEFINER com search_path vazio'
);

select * from finish();

rollback;
