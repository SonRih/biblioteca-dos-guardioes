-- Jornada: isolamento A×B, anônimo e visibilidade efetiva (doc 04 §6/§14, doc 05, ADR-018).
--
-- A cria um user_game com um registro em cada tabela filha. B tenta ler, alterar,
-- apagar, inserir como A e pendurar dados próprios no user_game de A.

begin;

select plan(76);

insert into auth.users (id, email) values
  ('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', 'a@teste.local'),
  ('bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb', 'b@teste.local');

insert into public.games (id, title) values ('01920000-0000-7000-8000-0000000000c1', 'Hades');

-- A monta a jornada (tudo PRIVATE por padrão) -----------------------------------

set local role authenticated;
set local request.jwt.claims to '{"sub": "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa", "role": "authenticated"}';

insert into public.user_games (id, game_id, status)
values ('01920000-0000-7000-8000-00000000a001', '01920000-0000-7000-8000-0000000000c1', 'PLAYING');
insert into public.user_game_private_notes (id, user_game_id, body)
values ('01920000-0000-7000-8000-00000000a002', '01920000-0000-7000-8000-00000000a001', 'segredo');
insert into public.user_game_platforms (id, user_game_id, platform_id)
select '01920000-0000-7000-8000-00000000a003', '01920000-0000-7000-8000-00000000a001', id
from public.platforms where slug = 'steam';
insert into public.game_sessions (id, user_game_id, duration_seconds)
values ('01920000-0000-7000-8000-00000000a004', '01920000-0000-7000-8000-00000000a001', 3600);
insert into public.playtime_snapshots (id, user_game_id, source, total_seconds)
values ('01920000-0000-7000-8000-00000000a005', '01920000-0000-7000-8000-00000000a001', 'MANUAL', 36000);
insert into public.game_completions (id, user_game_id, completed_on, date_precision)
values ('01920000-0000-7000-8000-00000000a006', '01920000-0000-7000-8000-00000000a001', '2024-05-10', 'DAY');
insert into public.completion_participants (id, completion_id, kind, display_name)
values ('01920000-0000-7000-8000-00000000a007', '01920000-0000-7000-8000-00000000a006', 'GUEST', 'Joãozinho');
insert into public.game_moments (id, user_game_id, title, date_precision)
values ('01920000-0000-7000-8000-00000000a008', '01920000-0000-7000-8000-00000000a001', 'Chefe final', 'UNKNOWN');
insert into public.captures (id, user_game_id, mime_type, size_bytes, date_precision)
values ('01920000-0000-7000-8000-00000000a009', '01920000-0000-7000-8000-00000000a001', 'image/png', 1000, 'UNKNOWN');
insert into public.user_game_achievements (id, user_game_id, custom_name, date_precision)
values ('01920000-0000-7000-8000-00000000a010', '01920000-0000-7000-8000-00000000a001', 'Platina', 'UNKNOWN');

reset role;
with g as (insert into public.games (title) values ('Hades II') returning id)
insert into public.game_merges (user_id, from_game_id, to_game_id)
select 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', '01920000-0000-7000-8000-0000000000c1', id from g;

-- B: user_game próprio do mesmo jogo, para tentar pendurar coisas no de A.
set local role authenticated;
set local request.jwt.claims to '{"sub": "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb", "role": "authenticated"}';
insert into public.user_games (id, game_id) values ('01920000-0000-7000-8000-00000000b001', '01920000-0000-7000-8000-0000000000c1');

-- B não lê nada de A (tudo PRIVATE) ----------------------------------------------

select is((select count(*) from public.user_games where user_id = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa'), 0::bigint, 'B não lê user_games de A');
select is((select count(*) from public.user_game_private_notes where user_id = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa'), 0::bigint, 'B não lê notas privadas de A');
select is((select count(*) from public.user_game_platforms where user_id = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa'), 0::bigint, 'B não lê user_game_platforms de A');
select is((select count(*) from public.user_game_status_events where user_id = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa'), 0::bigint, 'B não lê eventos de status de A');
select is((select count(*) from public.game_sessions where user_id = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa'), 0::bigint, 'B não lê sessões de A');
select is((select count(*) from public.playtime_snapshots where user_id = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa'), 0::bigint, 'B não lê snapshots de A');
select is((select count(*) from public.game_completions where user_id = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa'), 0::bigint, 'B não lê conclusões de A');
select is((select count(*) from public.completion_participants where user_id = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa'), 0::bigint, 'B não lê participantes de A');
select is((select count(*) from public.game_moments where user_id = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa'), 0::bigint, 'B não lê momentos de A');
select is((select count(*) from public.captures where user_id = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa'), 0::bigint, 'B não lê capturas de A');
select is((select count(*) from public.user_game_achievements where user_id = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa'), 0::bigint, 'B não lê conquistas do jogo de A');
select is((select count(*) from public.game_merges where user_id = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa'), 0::bigint, 'B não lê fusões de A');

-- B não altera nada de A ------------------------------------------------------------

select is_empty($$ update public.user_games set favorite = true where id = '01920000-0000-7000-8000-00000000a001' returning id $$, 'B não altera user_game de A');
select is_empty($$ update public.user_game_private_notes set body = 'x' where id = '01920000-0000-7000-8000-00000000a002' returning id $$, 'B não altera nota de A');
select is_empty($$ update public.game_sessions set note = 'x' where id = '01920000-0000-7000-8000-00000000a004' returning id $$, 'B não altera sessão de A');
select is_empty($$ update public.game_completions set rating = 1 where id = '01920000-0000-7000-8000-00000000a006' returning id $$, 'B não altera conclusão de A');
select is_empty($$ update public.completion_participants set display_name = 'x' where id = '01920000-0000-7000-8000-00000000a007' returning id $$, 'B não altera participante de A');
select is_empty($$ update public.game_moments set title = 'x' where id = '01920000-0000-7000-8000-00000000a008' returning id $$, 'B não altera momento de A');
select is_empty($$ update public.captures set caption = 'x' where id = '01920000-0000-7000-8000-00000000a009' returning id $$, 'B não altera captura de A');
select is_empty($$ update public.user_game_achievements set custom_name = 'x' where id = '01920000-0000-7000-8000-00000000a010' returning id $$, 'B não altera conquista de A');

-- Ninguém apaga fisicamente pela API (exclusão é lógica, por RPC) ---------------------

select throws_ok($$ delete from public.user_games $$, '42501', null, 'cliente não apaga user_games');
select throws_ok($$ delete from public.user_game_private_notes $$, '42501', null, 'cliente não apaga notas');
select throws_ok($$ delete from public.user_game_platforms $$, '42501', null, 'cliente não apaga user_game_platforms');
select throws_ok($$ delete from public.user_game_status_events $$, '42501', null, 'cliente não apaga eventos de status');
select throws_ok($$ delete from public.game_sessions $$, '42501', null, 'cliente não apaga sessões');
select throws_ok($$ delete from public.playtime_snapshots $$, '42501', null, 'cliente não apaga snapshots');
select throws_ok($$ delete from public.game_completions $$, '42501', null, 'cliente não apaga conclusões');
select throws_ok($$ delete from public.completion_participants $$, '42501', null, 'cliente não apaga participantes');
select throws_ok($$ delete from public.game_moments $$, '42501', null, 'cliente não apaga momentos');
select throws_ok($$ delete from public.captures $$, '42501', null, 'cliente não apaga capturas');
select throws_ok($$ delete from public.user_game_achievements $$, '42501', null, 'cliente não apaga conquistas');
select throws_ok($$ delete from public.game_merges $$, '42501', null, 'cliente não apaga fusões');

-- B não insere em nome de A (RLS WITH CHECK) --------------------------------------------

select throws_ok(
  $$ insert into public.user_games (id, user_id, game_id)
     values ('01920000-0000-7000-8000-00000000b0f1', 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', '01920000-0000-7000-8000-0000000000c1') $$,
  '42501', null, 'B não cria user_game como A');
select throws_ok(
  $$ insert into public.game_sessions (id, user_id, user_game_id, duration_seconds)
     values ('01920000-0000-7000-8000-00000000b0f2', 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', '01920000-0000-7000-8000-00000000a001', 60) $$,
  '42501', null, 'B não cria sessão como A');
select throws_ok(
  $$ insert into public.user_game_private_notes (id, user_id, user_game_id, body)
     values ('01920000-0000-7000-8000-00000000b0f3', 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', '01920000-0000-7000-8000-00000000a001', 'x') $$,
  '42501', null, 'B não cria nota como A');
select throws_ok(
  $$ insert into public.user_game_platforms (id, user_id, user_game_id, platform_id)
     select '01920000-0000-7000-8000-00000000b0f4', 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', '01920000-0000-7000-8000-00000000a001', id
     from public.platforms where slug = 'gog' $$,
  '42501', null, 'B não cria user_game_platform como A');
select throws_ok(
  $$ insert into public.playtime_snapshots (id, user_id, user_game_id, source, total_seconds)
     values ('01920000-0000-7000-8000-00000000b0f5', 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', '01920000-0000-7000-8000-00000000a001', 'MANUAL', 1) $$,
  '42501', null, 'B não cria snapshot como A');
select throws_ok(
  $$ insert into public.game_completions (id, user_id, user_game_id, date_precision)
     values ('01920000-0000-7000-8000-00000000b0f6', 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', '01920000-0000-7000-8000-00000000a001', 'UNKNOWN') $$,
  '42501', null, 'B não cria conclusão como A');
select throws_ok(
  $$ insert into public.completion_participants (id, user_id, completion_id, kind, display_name)
     values ('01920000-0000-7000-8000-00000000b0f7', 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', '01920000-0000-7000-8000-00000000a006', 'GUEST', 'x') $$,
  '42501', null, 'B não cria participante como A');
select throws_ok(
  $$ insert into public.game_moments (id, user_id, user_game_id, title, date_precision)
     values ('01920000-0000-7000-8000-00000000b0f8', 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', '01920000-0000-7000-8000-00000000a001', 'x', 'UNKNOWN') $$,
  '42501', null, 'B não cria momento como A');
select throws_ok(
  $$ insert into public.captures (id, user_id, user_game_id, mime_type, size_bytes, date_precision)
     values ('01920000-0000-7000-8000-00000000b0f9', 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', '01920000-0000-7000-8000-00000000a001', 'image/png', 1, 'UNKNOWN') $$,
  '42501', null, 'B não cria captura como A');
select throws_ok(
  $$ insert into public.user_game_achievements (id, user_id, user_game_id, custom_name, date_precision)
     values ('01920000-0000-7000-8000-00000000b0fa', 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', '01920000-0000-7000-8000-00000000a001', 'x', 'UNKNOWN') $$,
  '42501', null, 'B não cria conquista como A');

-- B não pendura dados próprios no user_game/conclusão de A (coerência dono × pai) -------

select throws_ok(
  $$ insert into public.game_sessions (id, user_game_id, duration_seconds)
     values ('01920000-0000-7000-8000-00000000b101', '01920000-0000-7000-8000-00000000a001', 60) $$,
  '23503', null, 'B não cria sessão no user_game de A');
select throws_ok(
  $$ insert into public.user_game_private_notes (id, user_game_id, body)
     values ('01920000-0000-7000-8000-00000000b102', '01920000-0000-7000-8000-00000000a001', 'x') $$,
  '23503', null, 'B não cria nota no user_game de A');
select throws_ok(
  $$ insert into public.user_game_platforms (id, user_game_id, platform_id)
     select '01920000-0000-7000-8000-00000000b103', '01920000-0000-7000-8000-00000000a001', id
     from public.platforms where slug = 'gog' $$,
  '23503', null, 'B não cria plataforma no user_game de A');
select throws_ok(
  $$ insert into public.playtime_snapshots (id, user_game_id, source, total_seconds)
     values ('01920000-0000-7000-8000-00000000b104', '01920000-0000-7000-8000-00000000a001', 'MANUAL', 1) $$,
  '23503', null, 'B não cria snapshot no user_game de A');
select throws_ok(
  $$ insert into public.game_completions (id, user_game_id, date_precision)
     values ('01920000-0000-7000-8000-00000000b105', '01920000-0000-7000-8000-00000000a001', 'UNKNOWN') $$,
  '23503', null, 'B não cria conclusão no user_game de A');
select throws_ok(
  $$ insert into public.completion_participants (id, completion_id, kind, display_name)
     values ('01920000-0000-7000-8000-00000000b106', '01920000-0000-7000-8000-00000000a006', 'GUEST', 'x') $$,
  '23503', null, 'B não cria participante na conclusão de A');
select throws_ok(
  $$ insert into public.game_moments (id, user_game_id, title, date_precision)
     values ('01920000-0000-7000-8000-00000000b107', '01920000-0000-7000-8000-00000000a001', 'x', 'UNKNOWN') $$,
  '23503', null, 'B não cria momento no user_game de A');
select throws_ok(
  $$ insert into public.captures (id, user_game_id, mime_type, size_bytes, date_precision)
     values ('01920000-0000-7000-8000-00000000b108', '01920000-0000-7000-8000-00000000a001', 'image/png', 1, 'UNKNOWN') $$,
  '23503', null, 'B não cria captura no user_game de A');
select throws_ok(
  $$ insert into public.user_game_achievements (id, user_game_id, custom_name, date_precision)
     values ('01920000-0000-7000-8000-00000000b109', '01920000-0000-7000-8000-00000000a001', 'x', 'UNKNOWN') $$,
  '23503', null, 'B não cria conquista no user_game de A');
select throws_ok(
  $$ insert into public.captures (id, user_game_id, completion_id, mime_type, size_bytes, date_precision)
     values ('01920000-0000-7000-8000-00000000b10a', '01920000-0000-7000-8000-00000000b001',
             '01920000-0000-7000-8000-00000000a006', 'image/png', 1, 'UNKNOWN') $$,
  '23503', null, 'B não vincula captura própria à conclusão de A');

-- Anônimo ------------------------------------------------------------------------------

set local role anon;
set local request.jwt.claims to '{"role": "anon"}';

select is(
  (select count(*) from public.user_games) + (select count(*) from public.user_game_platforms)
  + (select count(*) from public.user_game_status_events) + (select count(*) from public.game_sessions)
  + (select count(*) from public.playtime_snapshots) + (select count(*) from public.game_completions)
  + (select count(*) from public.game_moments) + (select count(*) from public.captures)
  + (select count(*) from public.user_game_achievements),
  0::bigint,
  'anônimo não lê nada privado da jornada'
);
select throws_ok('select * from public.user_game_private_notes', '42501', null, 'anônimo não tem acesso a notas privadas');
select throws_ok('select * from public.completion_participants', '42501', null, 'anônimo não tem acesso a participantes');
select throws_ok(
  $$ insert into public.user_games (id, game_id) values ('01920000-0000-7000-8000-00000000f001', '01920000-0000-7000-8000-0000000000c1') $$,
  '42501', null, 'anônimo não escreve na jornada');

-- Visibilidade efetiva = a mais restritiva (item ∧ user_game ∧ biblioteca) ----------------

set local role authenticated;
set local request.jwt.claims to '{"sub": "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa", "role": "authenticated"}';
update public.user_games set visibility = 'PUBLIC' where id = '01920000-0000-7000-8000-00000000a001';

set local request.jwt.claims to '{"sub": "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb", "role": "authenticated"}';
select is((select count(*) from public.user_games where user_id = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa'), 0::bigint,
  'jogo PUBLIC em biblioteca PRIVATE continua invisível');

set local request.jwt.claims to '{"sub": "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa", "role": "authenticated"}';
update public.user_settings set library_visibility = 'PUBLIC';

set local request.jwt.claims to '{"sub": "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb", "role": "authenticated"}';
select is((select count(*) from public.user_games where user_id = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa'), 1::bigint, 'jogo e biblioteca PUBLIC: B vê o user_game');
select is((select count(*) from public.game_sessions where user_id = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa'), 1::bigint, 'sessões herdam a visibilidade do user_game');
select is((select count(*) from public.user_game_platforms where user_id = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa'), 1::bigint, 'plataformas herdam a visibilidade do user_game');
-- 2: o inicial e a mudança para Concluído trazida pela conclusão (ADR-083).
select is((select count(*) from public.user_game_status_events where user_id = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa'), 2::bigint, 'eventos de status herdam a visibilidade do user_game');
select is((select count(*) from public.playtime_snapshots where user_id = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa'), 1::bigint, 'snapshots herdam a visibilidade do user_game');
select is((select count(*) from public.user_game_achievements where user_id = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa'), 1::bigint, 'conquistas do jogo herdam a visibilidade do user_game');
select is((select count(*) from public.game_completions where user_id = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa'), 0::bigint, 'conclusão PRIVATE continua invisível');
select is((select count(*) from public.game_moments where user_id = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa'), 0::bigint, 'momento PRIVATE continua invisível');
select is((select count(*) from public.captures where user_id = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa'), 0::bigint, 'captura PRIVATE continua invisível');
select is((select count(*) from public.user_game_private_notes where user_id = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa'), 0::bigint, 'nota privada nunca é visível');
select is((select count(*) from public.completion_participants where user_id = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa'), 0::bigint, 'participante por nome nunca é visível a terceiros');

set local request.jwt.claims to '{"sub": "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa", "role": "authenticated"}';
update public.game_completions set visibility = 'PUBLIC' where id = '01920000-0000-7000-8000-00000000a006';

set local request.jwt.claims to '{"sub": "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb", "role": "authenticated"}';
select is((select count(*) from public.game_completions where user_id = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa'), 1::bigint, 'conclusão PUBLIC em jogo PUBLIC: B vê');

set local role anon;
set local request.jwt.claims to '{"role": "anon"}';
select is((select count(*) from public.game_completions), 1::bigint, 'anônimo vê conclusão PUBLIC');

set local role authenticated;
set local request.jwt.claims to '{"sub": "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa", "role": "authenticated"}';
update public.user_settings set library_visibility = 'FRIENDS';

set local request.jwt.claims to '{"sub": "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb", "role": "authenticated"}';
select is((select count(*) from public.game_completions where user_id = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa'), 0::bigint,
  'biblioteca FRIENDS rebaixa tudo para não amigos');

-- Lixeira: item excluído some para terceiros, continua para o dono ---------------------------

set local request.jwt.claims to '{"sub": "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa", "role": "authenticated"}';
update public.user_settings set library_visibility = 'PUBLIC';
reset role;
update public.user_games set deleted_at = now() where id = '01920000-0000-7000-8000-00000000a001';

set local role authenticated;
set local request.jwt.claims to '{"sub": "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb", "role": "authenticated"}';
select is((select count(*) from public.user_games where user_id = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa'), 0::bigint, 'user_game na lixeira some para terceiros');
select is((select count(*) from public.game_completions where user_id = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa'), 0::bigint, 'filhos de user_game na lixeira somem para terceiros');

set local request.jwt.claims to '{"sub": "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa", "role": "authenticated"}';
select is((select count(*) from public.user_games), 1::bigint, 'dono continua vendo a lixeira');
select is_empty(
  $$ update public.user_games set favorite = true where id = '01920000-0000-7000-8000-00000000a001' returning id $$,
  'item na lixeira não é editável pelo cliente'
);
select throws_ok(
  $$ insert into public.game_sessions (id, user_game_id, duration_seconds)
     values ('01920000-0000-7000-8000-00000000a0f1', '01920000-0000-7000-8000-00000000a001', 60) $$,
  'P0001', null, 'não se cria filho sob user_game na lixeira');

select * from finish();

rollback;
