-- Fase 8A: XP e níveis — ledger, tetos, compensação, reconstrução (ADR-028, ADR-050).

begin;

select plan(47);

insert into auth.users (id, email) values
  ('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', 'a@teste.local'),
  ('bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb', 'b@teste.local'),
  ('cccccccc-cccc-4ccc-8ccc-cccccccccccc', 'c@teste.local');

insert into public.games (id, title) values
  ('01920000-0000-7000-8000-0000000008c1', 'Alan Wake'),
  ('01920000-0000-7000-8000-0000000008c2', 'Green Hell'),
  ('01920000-0000-7000-8000-0000000008c3', 'Jogo Importado');

-- Saldo do usuário pelo ledger e pelo cache.
create function pg_temp.ledger(p_user uuid) returns integer language sql as
  $$ select coalesce(sum(amount), 0)::integer from public.xp_events where user_id = p_user $$;
create function pg_temp.cached(p_user uuid) returns integer language sql as
  $$ select coalesce((select total_xp from public.user_levels where user_id = p_user), 0) $$;
create function pg_temp.net(p_source uuid) returns integer language sql as
  $$ select coalesce(sum(amount), 0)::integer from public.xp_events where source_id = p_source $$;

set local role authenticated;
set local request.jwt.claims to '{"sub": "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa", "role": "authenticated"}';

-- Créditos -----------------------------------------------------------------------------------

select public.add_to_library('01920000-0000-7000-8000-00000008a001', '01920000-0000-7000-8000-0000000008c1');
select public.add_to_library('01920000-0000-7000-8000-00000008a001', '01920000-0000-7000-8000-0000000008c1');

select results_eq(
  $$ select rule_key, amount from public.xp_events order by created_at, server_seq $$,
  $$ values ('GAME_ADDED'::text, 10) $$,
  'jogo adicionado rende 10 XP, uma vez (add_to_library é idempotente)'
);

select public.set_status('01920000-0000-7000-8000-00000008a001', 'PLAYING', '01920000-0000-7000-8000-00000008b001');
select public.set_status('01920000-0000-7000-8000-00000008a001', 'ON_HOLD', '01920000-0000-7000-8000-00000008b002', 'TAKING_BREAK');
select public.set_status('01920000-0000-7000-8000-00000008a001', 'PLAYING', '01920000-0000-7000-8000-00000008b003');

select is(
  (select count(*)::integer from public.xp_events where rule_key = 'GAME_STARTED'),
  1,
  'só a primeira vez em PLAYING rende XP; as outras mudanças de status não'
);

insert into public.game_sessions (id, user_game_id, local_date, tz, duration_seconds) values
  ('01920000-0000-7000-8000-00000008d001', '01920000-0000-7000-8000-00000008a001', '2026-10-20', 'America/Sao_Paulo', 600),
  ('01920000-0000-7000-8000-00000008d002', '01920000-0000-7000-8000-00000008a001', '2026-10-21', 'America/Sao_Paulo', 1800);

select results_eq(
  $$ select source_id from public.xp_events where rule_key = 'SESSION_LOGGED' $$,
  $$ values ('01920000-0000-7000-8000-00000008d002'::uuid) $$,
  'sessão abaixo de 15 min não rende; a de 30 min rende'
);

update public.game_sessions set duration_seconds = 3600 where id = '01920000-0000-7000-8000-00000008d001';
select is(
  (select count(*)::integer from public.xp_events where rule_key = 'SESSION_LOGGED'),
  1,
  'editar a sessão para 1 h não gera XP (edições nunca geram)'
);

select public.save_completion('01920000-0000-7000-8000-00000008e001', '01920000-0000-7000-8000-00000008a001', 'DAY', '2026-10-01');
select public.save_completion('01920000-0000-7000-8000-00000008e001', '01920000-0000-7000-8000-00000008a001', 'DAY', '2026-10-01', p_rating => 9::smallint);
select public.save_completion('01920000-0000-7000-8000-00000008e002', '01920000-0000-7000-8000-00000008a001', 'DAY', '2026-10-10');

select results_eq(
  $$ select source_id, rule_key, amount from public.xp_events where source_type = 'completion' order by created_at, server_seq $$,
  $$ values ('01920000-0000-7000-8000-00000008e001'::uuid, 'COMPLETION'::text, 150),
            ('01920000-0000-7000-8000-00000008e002'::uuid, 'REPLAY_COMPLETED'::text, 100) $$,
  'conclusão rende 150; a segunda do mesmo jogo é replay (100); editar não rende'
);

insert into public.game_moments (id, user_game_id, title, date_precision) values
  ('01920000-0000-7000-8000-00000008f001', '01920000-0000-7000-8000-00000008a001', 'O farol', 'UNKNOWN');
insert into public.captures (id, user_game_id, mime_type, size_bytes, date_precision) values
  ('01920000-0000-7000-8000-00000008f101', '01920000-0000-7000-8000-00000008a001', 'image/webp', 1000, 'UNKNOWN');
insert into public.collections (id, name) values ('01920000-0000-7000-8000-00000008f201', 'No radar');

select results_eq(
  $$ select rule_key, amount from public.xp_events where source_type in ('moment', 'capture', 'collection') order by rule_key $$,
  $$ values ('CAPTURE'::text, 10), ('COLLECTION_CREATED'::text, 20), ('MOMENT'::text, 15) $$,
  'momento, captura e lista rendem pelo valor da regra'
);

select is(pg_temp.cached('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa'), 340, 'cache = 10 + 20 + 15 + 150 + 100 + 15 + 10 + 20');
select is(
  (select level from public.user_levels where user_id = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa'),
  5,
  '340 XP = nível 5 (240 ≤ 340 < 350)'
);
select results_eq(
  $$ select level from public.user_level_ups order by level $$,
  $$ values (2), (3), (4), (5) $$,
  'a primeira vez em cada nível fica registrada'
);

-- Leituras do dono ---------------------------------------------------------------------------

select is(
  public.xp_progress(),
  '{"total_xp": 340, "level": 5, "level_xp": 240, "next_level_xp": 350}'::jsonb,
  'xp_progress: total, nível e limiares'
);
select is(
  (select array_agg(xp_required order by level) from public.levels where level in (1, 2, 10, 100)),
  array[0, 30, 990, 99990],
  'curva: 10 × (L² − 1)'
);
select results_eq(
  $$ select description, kind, label from public.xp_history(1) $$,
  $$ values ('Lista criada'::text, 'GRANT'::text, 'No radar'::text) $$,
  'histórico com o motivo legível e o nome da lista'
);
select is(
  (select label from public.xp_history(50) where rule_key = 'COMPLETION'),
  'Alan Wake',
  'histórico traz o jogo da conclusão'
);

-- Nada escreve além do servidor --------------------------------------------------------------

select throws_ok(
  $$ insert into public.xp_events (user_id, rule_key, source_type, source_id, amount, local_date)
     values ('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', 'COMPLETION', 'completion', '01920000-0000-7000-8000-00000008e999', 150, current_date) $$,
  '42501', null, 'cliente não insere no ledger'
);
select throws_ok(
  $$ update public.user_levels set total_xp = 99999 $$,
  '42501', null, 'cliente não altera o cache'
);
select throws_ok(
  $$ insert into public.user_levels (user_id, total_xp) values ('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', 99999) $$,
  '42501', null, 'cliente não cria cache'
);
select throws_ok(
  $$ insert into public.user_level_ups (user_id, level, xp_event_id)
     select 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', 50, id from public.xp_events limit 1 $$,
  '42501', null, 'cliente não registra subida de nível'
);
select throws_ok(
  $$ update public.xp_rules set amount = 1000 where rule_key = 'COMPLETION' $$,
  '42501', null, 'cliente não muda regras'
);
select throws_ok(
  $$ insert into public.levels (level, xp_required) values (101, 1) $$,
  '42501', null, 'cliente não muda a curva'
);
select throws_ok(
  $$ select private.grant_xp('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', 'COMPLETION', 'completion', '01920000-0000-7000-8000-00000008e998') $$,
  '42501', null, 'cliente não chama grant_xp'
);
select throws_ok(
  $$ select private.rebuild_xp('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa') $$,
  '42501', null, 'cliente não chama rebuild_xp'
);

-- A×B e anônimo ------------------------------------------------------------------------------

set local request.jwt.claims to '{"sub": "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb", "role": "authenticated"}';
select is((select count(*)::integer from public.xp_events), 0, 'B não lê o ledger de A');
select is((select count(*)::integer from public.user_levels), 0, 'B não lê o nível de A');
select is((select count(*)::integer from public.user_level_ups), 0, 'B não lê as subidas de A');
select is(public.xp_progress() ->> 'total_xp', '0', 'B sem eventos: 0 XP, nível 1');

reset role;
set local role anon;
select throws_ok($$ select * from public.xp_events $$, '42501', null, 'anônimo não lê o ledger');
select throws_ok($$ select * from public.user_levels $$, '42501', null, 'anônimo não lê níveis');
select throws_ok($$ select public.xp_progress() $$, '42501', null, 'anônimo não chama xp_progress');

-- Lixeira: compensação e restauração ---------------------------------------------------------

reset role;
set local role authenticated;
set local request.jwt.claims to '{"sub": "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa", "role": "authenticated"}';

select public.restore_trash(public.trash_item('moment', '01920000-0000-7000-8000-00000008f001'));
select public.restore_trash(public.trash_item('moment', '01920000-0000-7000-8000-00000008f001'));
select public.trash_item('moment', '01920000-0000-7000-8000-00000008f001');

select results_eq(
  $$ select kind, amount from public.xp_history(50) where source_id = '01920000-0000-7000-8000-00000008f001'
     order by created_at, kind $$,
  $$ values ('COMPENSATION'::text, -15), ('COMPENSATION'::text, -15), ('COMPENSATION'::text, -15),
            ('GRANT'::text, 15), ('RESTORATION'::text, 15), ('RESTORATION'::text, 15) $$,
  'lixeira compensa e restaurar devolve, cada vez com um evento novo'
);
select is(pg_temp.net('01920000-0000-7000-8000-00000008f001'), 0, 'momento na lixeira: líquido 0');

select public.restore_trash((select deleted_batch_id from public.game_moments where id = '01920000-0000-7000-8000-00000008f001'));
select is(pg_temp.net('01920000-0000-7000-8000-00000008f001'), 15, 'restaurado: líquido = valor da regra, nunca mais');

-- Jogo inteiro na lixeira leva o XP dele e dos filhos; restaurar devolve tudo.
select public.trash_item('user_game', '01920000-0000-7000-8000-00000008a001');
select is(pg_temp.cached('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa'), 20, 'jogo na lixeira: sobra só a lista');
select is(
  (select level from public.user_levels where user_id = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa'),
  1,
  'o nível acompanha o XP líquido'
);
select public.restore_trash((select deleted_batch_id from public.user_games where id = '01920000-0000-7000-8000-00000008a001'));
select is(pg_temp.cached('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa'), 340, 'restaurado: tudo de volta');
select is(
  (select count(*)::integer from public.user_level_ups),
  4,
  'voltar a um nível já alcançado não grava de novo'
);
select is(pg_temp.ledger('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa'), pg_temp.cached('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa'),
  'cache = soma do ledger');

-- Importação e expurgo -----------------------------------------------------------------------

reset role;
insert into public.user_games (id, user_id, game_id, status, origin) values
  ('01920000-0000-7000-8000-00000008a003', 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', '01920000-0000-7000-8000-0000000008c3', 'PLAYING', 'IMPORT');
insert into public.game_sessions (id, user_id, user_game_id, local_date, tz, duration_seconds, source, origin) values
  ('01920000-0000-7000-8000-00000008d003', 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', '01920000-0000-7000-8000-00000008a001',
   '2026-10-21', 'America/Sao_Paulo', 7200, 'IMPORT', 'IMPORT');
select is(
  (select count(*)::integer from public.xp_events
   where source_id in ('01920000-0000-7000-8000-00000008a003', '01920000-0000-7000-8000-00000008d003')),
  0,
  'importação nunca gera XP (jogo, início em PLAYING e sessão)'
);

-- Expurgo físico de uma sessão vencida na lixeira: o ledger fica como está.
update public.game_sessions set deleted_at = now() - interval '31 days', deleted_batch_id = private.uuid_generate_v7()
where id = '01920000-0000-7000-8000-00000008d002';
select lives_ok($$ select public.purge_expired_trash() $$, 'expurgo roda');
select is(
  (select array_agg(amount order by amount) from public.xp_events where source_id = '01920000-0000-7000-8000-00000008d002'),
  array[-15, -15, 15, 15],
  'expurgo não mexe no ledger (o histórico da sessão continua inteiro)'
);

-- Reconstrução reproduz o cache --------------------------------------------------------------

-- Limite conhecido (ADR-050 §6): a sessão editada para 1 h renderia no rebuild,
-- que só vê o valor atual. Volta aos 10 min para comparar o resto.
update public.game_sessions set duration_seconds = 600 where id = '01920000-0000-7000-8000-00000008d001';
create temporary table antes as
  select total_xp, level from public.user_levels where user_id = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
select private.rebuild_xp('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa');
select results_eq(
  $$ select total_xp, level from public.user_levels where user_id = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa' $$,
  $$ select total_xp, level from antes $$,
  'rebuild_xp reproduz exatamente o user_levels'
);
select is(pg_temp.ledger('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa'), pg_temp.cached('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa'),
  'depois do rebuild, cache = soma do ledger');
select is(
  (select min(created_at) from public.xp_events where user_id = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa'),
  (select created_at from public.user_games where id = '01920000-0000-7000-8000-00000008a001'),
  'eventos reconstruídos levam a data da fonte'
);
select throws_ok(
  $$ delete from public.xp_events where user_id = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa' $$,
  'P0001', null, 'fora do rebuild, o ledger é imutável (nem o postgres apaga)'
);

-- Teto diário pela data de registro (C) ------------------------------------------------------

set local role authenticated;
set local request.jwt.claims to '{"sub": "cccccccc-cccc-4ccc-8ccc-cccccccccccc", "role": "authenticated"}';

select public.add_to_library('01920000-0000-7000-8000-00000008c001', '01920000-0000-7000-8000-0000000008c1');
select public.add_to_library('01920000-0000-7000-8000-00000008c002', '01920000-0000-7000-8000-0000000008c2');

-- 100 conclusões retroativas (2015) registradas hoje, nos dois jogos.
select public.save_completion(
  ('01920000-0000-7000-8000-' || lpad(to_hex(1000 + n), 12, '0'))::uuid,
  case when n % 2 = 0 then '01920000-0000-7000-8000-00000008c001'::uuid else '01920000-0000-7000-8000-00000008c002'::uuid end,
  'DAY', '2015-06-01'::date, p_mark_completed => false
)
from generate_series(1, 100) as n;

select results_eq(
  $$ select rule_key, count(*)::integer, sum(amount)::integer from public.xp_events
     where source_type = 'completion' group by rule_key order by rule_key $$,
  $$ values ('COMPLETION'::text, 2, 300), ('REPLAY_COMPLETED'::text, 3, 300) $$,
  '100 conclusões retroativas no mesmo dia: 2 primeiras (uma por jogo) e o teto de 3 replays'
);

-- Mesmas conclusões registradas em dias diferentes rendem por dia (rebuild pela data de registro).
reset role;
set local session_replication_role = replica;
update public.game_completions set created_at = created_at - ((n % 10) || ' days')::interval
from (select id, row_number() over (order by id) as n from public.game_completions
      where user_id = 'cccccccc-cccc-4ccc-8ccc-cccccccccccc') ordered
where game_completions.id = ordered.id;
set local session_replication_role = origin;
select private.rebuild_xp('cccccccc-cccc-4ccc-8ccc-cccccccccccc');
select is(
  (select count(*)::integer from public.xp_events where user_id = 'cccccccc-cccc-4ccc-8ccc-cccccccccccc'
   and rule_key = 'REPLAY_COMPLETED'),
  30,
  'registradas em 10 dias: teto de 3 replays por dia de registro'
);

-- Exclusão de conta apaga o ledger inteiro, com a cadeia de anulações.
set local role authenticated;
set local request.jwt.claims to '{"sub": "cccccccc-cccc-4ccc-8ccc-cccccccccccc", "role": "authenticated"}';
select public.restore_trash(public.trash_item('user_game', '01920000-0000-7000-8000-00000008c002'));
reset role;
select lives_ok(
  $$ delete from auth.users where id = 'cccccccc-cccc-4ccc-8ccc-cccccccccccc' $$,
  'excluir a conta apaga ledger, cadeia de anulações e cache'
);
select is(
  (select count(*)::integer from public.xp_events where user_id = 'cccccccc-cccc-4ccc-8ccc-cccccccccccc'),
  0,
  'nada do ledger de C sobra'
);

select * from finish();

rollback;
