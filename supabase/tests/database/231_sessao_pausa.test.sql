-- Fase 11B: sessão com pausa e "parei às" (ADR-060, emenda da ADR-052).

begin;

select plan(33);

insert into auth.users (id, email) values
  ('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', 'a@teste.local'),
  ('bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb', 'b@teste.local');

insert into public.games (id, title) values
  ('01920000-0000-7000-8000-000000000cc1', 'The Division 2');

-- O tempo do servidor é fixo na transação: os testes levam os instantes para trás.
create function pg_temp.shape(p_started_min integer, p_resumed_min integer, p_acc integer)
returns void language sql as $$
  update public.active_sessions
  set started_at = now() - make_interval(mins => p_started_min),
      resumed_at = now() - make_interval(mins => p_resumed_min),
      accumulated_seconds = p_acc
  where user_id = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa'
$$;

set local role authenticated;
set local request.jwt.claims to '{"sub": "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa", "role": "authenticated"}';

select public.add_to_library('01920000-0000-7000-8000-00000000ca01', '01920000-0000-7000-8000-000000000cc1');

-- Sem sessão: pausar e retomar falham com erro claro.
select throws_ok($$ select public.pause_session() $$, 'P0002', 'nenhuma sessão em andamento', 'pausar sem sessão');
select throws_ok($$ select public.resume_session() $$, 'P0002', 'nenhuma sessão em andamento', 'retomar sem sessão');

select is(
  (public.start_session('01920000-0000-7000-8000-00000000cd01', '01920000-0000-7000-8000-00000000ca01')).state,
  'RUNNING', 'a sessão nasce RUNNING'
);
select is((public.current_session() ->> 'state'), 'RUNNING', 'current_session traz o estado');

-- Seis horas atrás, o trecho atual começou há 2 h.
reset role;
select pg_temp.shape(360, 120, 0);
set local role authenticated;
set local request.jwt.claims to '{"sub": "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa", "role": "authenticated"}';

select is((public.pause_session()).state, 'PAUSED', 'pausar muda para PAUSED');
select is((select accumulated_seconds from public.active_sessions), 7200, 'pausar acumula o trecho (2 h)');
select ok((select paused_at is not null from public.active_sessions), 'pausar grava paused_at');
select is((public.pause_session()).accumulated_seconds, 7200, 'pausar de novo é idempotente');
select is((public.current_session() ->> 'accumulated_seconds')::integer, 7200, 'current_session traz o acumulado');
select is((public.current_session() ->> 'state'), 'PAUSED', 'current_session mostra PAUSED');

-- Pausar e retomar não geram XP nem sessão.
select is(
  (select count(*)::integer from public.xp_events where rule_key = 'SESSION_LOGGED'), 0,
  'pausar não gera XP'
);

select throws_ok(
  $$ select public.stop_session('01920000-0000-7000-8000-00000000cd01', null, false, null, now() - interval '5 minutes') $$,
  '22023', 'a sessão está pausada: o tempo já parou de contar', 'em PAUSED não há "parei às"'
);

select is((public.resume_session()).state, 'RUNNING', 'retomar volta a RUNNING');
select is((select paused_at from public.active_sessions), null, 'retomar limpa paused_at');
select is((public.resume_session()).state, 'RUNNING', 'retomar de novo é idempotente');
select is((select accumulated_seconds from public.active_sessions), 7200, 'retomar mantém o acumulado');

-- Várias pausas: 2 h + 1 h + 30 min, com o tempo pausado fora (sessão começou há 6 h).
reset role;
select pg_temp.shape(360, 60, 7200);
set local role authenticated;
set local request.jwt.claims to '{"sub": "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa", "role": "authenticated"}';
select is((public.pause_session()).accumulated_seconds, 10800, 'segunda pausa soma mais 1 h');
select public.resume_session();
reset role;
select pg_temp.shape(360, 30, 10800);
set local role authenticated;
set local request.jwt.claims to '{"sub": "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa", "role": "authenticated"}';

-- B não mexe na sessão de A.
set local request.jwt.claims to '{"sub": "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb", "role": "authenticated"}';
select throws_ok($$ select public.pause_session() $$, 'P0002', null, 'B não pausa a sessão de A');
select throws_ok($$ select public.resume_session() $$, 'P0002', null, 'B não retoma a sessão de A');
select throws_ok(
  $$ select public.stop_session('01920000-0000-7000-8000-00000000cd01') $$, 'P0002', null,
  'B não encerra a sessão de A'
);
reset role;
set local role anon;
select throws_ok($$ select public.pause_session() $$, '42501', null, 'anônimo não pausa');
reset role;
set local role authenticated;
set local request.jwt.claims to '{"sub": "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa", "role": "authenticated"}';
select throws_ok(
  $$ update public.active_sessions set state = 'PAUSED' $$, '42501', null,
  'cliente não muda o estado direto'
);

-- Duração = tempo jogado (3 h + 30 min), sem as pausas; o fim é o momento do encerramento.
select is(
  public.stop_session('01920000-0000-7000-8000-00000000cd01'),
  '{"status": "SAVED", "session_id": "01920000-0000-7000-8000-00000000cd01", "duration_seconds": 12600}'::jsonb,
  'stop soma só os trechos RUNNING (3 h 30 min)'
);
select results_eq(
  $$ select duration_seconds, ended_at - started_at from public.game_sessions
     where id = '01920000-0000-7000-8000-00000000cd01' $$,
  $$ values (12600, interval '6 hours') $$,
  'a sessão guarda o intervalo todo, com a duração só do tempo jogado'
);
select is(
  (select count(*)::integer from public.xp_events
   where source_id = '01920000-0000-7000-8000-00000000cd01' and rule_key = 'SESSION_LOGGED'),
  1, 'XP só ao encerrar, uma vez, pela duração jogada'
);

-- Encerrar pausada usa o acumulado.
select public.start_session('01920000-0000-7000-8000-00000000cd02', '01920000-0000-7000-8000-00000000ca01');
reset role;
select pg_temp.shape(300, 90, 0);
set local role authenticated;
set local request.jwt.claims to '{"sub": "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa", "role": "authenticated"}';
select public.pause_session();
select is(
  (public.stop_session('01920000-0000-7000-8000-00000000cd02') ->> 'duration_seconds')::integer,
  5400, 'encerrar pausada grava o tempo acumulado (90 min)'
);

-- "Parei às": entre o último retomar e agora.
select public.start_session('01920000-0000-7000-8000-00000000cd03', '01920000-0000-7000-8000-00000000ca01');
reset role;
select pg_temp.shape(300, 180, 0);
set local role authenticated;
set local request.jwt.claims to '{"sub": "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa", "role": "authenticated"}';
select throws_ok(
  $$ select public.stop_session('01920000-0000-7000-8000-00000000cd03', null, false, null, now() + interval '1 hour') $$,
  '22023', 'a hora precisa ficar entre o último retomar e agora', '"parei às" no futuro é recusado'
);
select throws_ok(
  $$ select public.stop_session('01920000-0000-7000-8000-00000000cd03', null, false, null, now() - interval '200 minutes') $$,
  '22023', 'a hora precisa ficar entre o último retomar e agora', '"parei às" antes do último retomar é recusado'
);
select throws_ok(
  $$ select public.stop_session('01920000-0000-7000-8000-00000000cd03', null, false, null, now() - interval '179 minutes 30 seconds') $$,
  '22023', 'com essa hora a sessão ficaria com menos de 1 min', '"parei às" que deixa menos de 1 min não descarta em silêncio'
);
select is(
  (select count(*)::integer from public.active_sessions), 1,
  'a sessão continua ativa depois de uma hora recusada'
);
select is(
  public.stop_session('01920000-0000-7000-8000-00000000cd03', null, false, null, now() - interval '120 minutes'),
  '{"status": "SAVED", "session_id": "01920000-0000-7000-8000-00000000cd03", "duration_seconds": 3600}'::jsonb,
  '"parei às" conta só o tempo jogado até ali (1 h)'
);
select is(
  (select ended_at from public.game_sessions where id = '01920000-0000-7000-8000-00000000cd03'),
  now() - interval '120 minutes', 'o fim da sessão é a hora informada'
);

reset role;
select ok(
  not has_function_privilege('anon', 'public.resume_session()', 'execute')
  and has_function_privilege('authenticated', 'public.resume_session()', 'execute')
  and not has_function_privilege('anon', 'public.stop_session(uuid, text, boolean, integer, timestamptz)', 'execute'),
  'grants: só authenticated executa as RPCs da sessão'
);

select * from finish();

rollback;
