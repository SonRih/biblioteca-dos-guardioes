-- Fase 8.5A: cronômetro de sessão com estado no servidor (ADR-052).

begin;

select plan(22);

insert into auth.users (id, email) values
  ('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', 'a@teste.local'),
  ('bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb', 'b@teste.local');

insert into public.games (id, title) values
  ('01920000-0000-7000-8000-000000000bc1', 'The Division 2'),
  ('01920000-0000-7000-8000-000000000bc2', 'Borderlands 2');

-- Leva o início da sessão ativa para trás (só o servidor grava started_at/resumed_at).
create function pg_temp.rewind(p_user uuid, p_minutes integer) returns void language sql as $$
  update public.active_sessions
  set started_at = now() - make_interval(mins => p_minutes), resumed_at = now() - make_interval(mins => p_minutes)
  where user_id = p_user
$$;

set local role authenticated;
set local request.jwt.claims to '{"sub": "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa", "role": "authenticated"}';

select public.add_to_library('01920000-0000-7000-8000-00000000ba01', '01920000-0000-7000-8000-000000000bc1');
select public.add_to_library('01920000-0000-7000-8000-00000000ba02', '01920000-0000-7000-8000-000000000bc2');

select is(
  (public.start_session('01920000-0000-7000-8000-00000000bd01', '01920000-0000-7000-8000-00000000ba01')).started_at,
  now(),
  'start_session grava started_at do servidor'
);
select is(
  (public.start_session('01920000-0000-7000-8000-00000000bd01', '01920000-0000-7000-8000-00000000ba01')).id,
  '01920000-0000-7000-8000-00000000bd01'::uuid,
  'repetir o mesmo start é idempotente'
);
select throws_ok(
  $$ select public.start_session('01920000-0000-7000-8000-00000000bd02', '01920000-0000-7000-8000-00000000ba02') $$,
  'P0001', 'já existe uma sessão em andamento', 'só uma sessão ativa por usuário (erro claro)'
);
select throws_ok(
  $$ insert into public.active_sessions (user_id, id, user_game_id)
     values ('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', '01920000-0000-7000-8000-00000000bd09', '01920000-0000-7000-8000-00000000ba01') $$,
  '42501', null, 'cliente não escreve na sessão ativa direto'
);
select throws_ok(
  $$ update public.active_sessions set started_at = now() - interval '10 hours' $$,
  '42501', null, 'cliente não muda o início'
);

select is(
  (public.current_session() ->> 'session_number')::integer,
  1,
  'current_session: primeira sessão do jogo, com a hora do servidor'
);
select ok(public.current_session() ? 'server_now', 'current_session traz server_now');

-- Trocar o jogo mantém o início.
select is(
  (public.switch_session_game('01920000-0000-7000-8000-00000000ba02')).user_game_id,
  '01920000-0000-7000-8000-00000000ba02'::uuid,
  'trocar de jogo mantém a sessão'
);
select public.switch_session_game('01920000-0000-7000-8000-00000000ba01');

-- B e anônimo não leem a sessão de A.
set local request.jwt.claims to '{"sub": "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb", "role": "authenticated"}';
select is((select count(*)::integer from public.active_sessions), 0, 'B não lê a sessão ativa de A');
select is(public.current_session(), null, 'B não tem sessão ativa');
select throws_ok(
  $$ select public.stop_session('01920000-0000-7000-8000-00000000bd01') $$,
  'P0002', null, 'B não encerra a sessão de A'
);
reset role;
set local role anon;
select throws_ok($$ select * from public.active_sessions $$, '42501', null, 'anônimo não lê sessões ativas');

-- Duração calculada no servidor; XP pela regra de sessão.
reset role;
select pg_temp.rewind('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', 72);
set local role authenticated;
set local request.jwt.claims to '{"sub": "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa", "role": "authenticated"}';
select is(
  public.stop_session('01920000-0000-7000-8000-00000000bd01', '  Zona Escura  '),
  '{"status": "SAVED", "session_id": "01920000-0000-7000-8000-00000000bd01", "duration_seconds": 4320}'::jsonb,
  'stop calcula a duração no servidor (72 min)'
);
select results_eq(
  $$ select duration_seconds, (select n.body from public.game_session_notes n where n.session_id = game_sessions.id), origin::text, source::text, ended_at - started_at
     from public.game_sessions where id = '01920000-0000-7000-8000-00000000bd01' $$,
  $$ values (4320, 'Zona Escura'::text, 'MANUAL'::text, 'MANUAL'::text, interval '72 minutes') $$,
  'vira uma game_session manual, com início, fim e nota'
);
select is(
  public.stop_session('01920000-0000-7000-8000-00000000bd01'),
  '{"status": "SAVED", "session_id": "01920000-0000-7000-8000-00000000bd01", "duration_seconds": 4320}'::jsonb,
  'stop é idempotente'
);
select is(
  (select count(*)::integer from public.xp_events where source_id = '01920000-0000-7000-8000-00000000bd01' and rule_key = 'SESSION_LOGGED'),
  1,
  'XP da sessão pelo ledger, uma vez'
);
select is(
  (select status::text from public.user_games where id = '01920000-0000-7000-8000-00000000ba01'),
  'BACKLOG',
  'o status não muda sozinho'
);

-- Abaixo de 1 min: descarta.
select public.start_session('01920000-0000-7000-8000-00000000bd03', '01920000-0000-7000-8000-00000000ba01');
select is(
  public.stop_session('01920000-0000-7000-8000-00000000bd03') ->> 'status',
  'TOO_SHORT',
  'menos de 1 min é descartado com aviso'
);

-- Acima de 12 h: pede confirmação ou ajuste.
select public.start_session('01920000-0000-7000-8000-00000000bd04', '01920000-0000-7000-8000-00000000ba01');
reset role;
select pg_temp.rewind('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', 14 * 60);
set local role authenticated;
select is(
  public.stop_session('01920000-0000-7000-8000-00000000bd04') ->> 'status',
  'NEEDS_CONFIRMATION',
  'mais de 12 h pede confirmação e não grava'
);
select throws_ok(
  $$ select public.stop_session('01920000-0000-7000-8000-00000000bd04', null, true, 20 * 3600) $$,
  '22023', null, 'o ajuste nunca aumenta a duração'
);
select is(
  (public.stop_session('01920000-0000-7000-8000-00000000bd04', null, true, 2 * 3600) ->> 'duration_seconds')::integer,
  7200,
  'confirmação com a duração real (2 h) grava'
);

-- Cancelar não registra nada.
select public.start_session('01920000-0000-7000-8000-00000000bd05', '01920000-0000-7000-8000-00000000ba01');
select public.cancel_session();
select is(
  (select count(*)::integer from public.game_sessions where id in ('01920000-0000-7000-8000-00000000bd03', '01920000-0000-7000-8000-00000000bd05')),
  0,
  'cancelar e sessão curta não registram'
);

select * from finish();

rollback;
