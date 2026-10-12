-- Jornada: invariantes, colunas protegidas, idempotência e ciclo de vida
-- (doc 04 §6/§13, doc 06, ADR-012/013/014/016/019/020/031).

begin;

select plan(77);

-- A invariante de COMPLETED é diferida (constraint trigger); aqui ela é checada
-- a cada comando, salvo onde o teste volta a diferir de propósito.
set constraints all immediate;

insert into auth.users (id, email) values
  ('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', 'a@teste.local'),
  ('bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb', 'b@teste.local');

insert into public.games (id, title) values
  ('01920000-0000-7000-8000-0000000000c1', 'Hades'),
  ('01920000-0000-7000-8000-0000000000c2', 'Celeste'),
  ('01920000-0000-7000-8000-0000000000c3', 'Outer Wilds'),
  ('01920000-0000-7000-8000-0000000000c4', 'Celeste (duplicata)');
update public.games set merged_into_game_id = '01920000-0000-7000-8000-0000000000c2'
where id = '01920000-0000-7000-8000-0000000000c4';
insert into public.games (id, owner_user_id, title) values
  ('01920000-0000-7000-8000-0000000000b9', 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb', 'Jogo manual de B');

set local role authenticated;
set local request.jwt.claims to '{"sub": "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa", "role": "authenticated"}';

-- user_games: criação e evento inicial -------------------------------------------------

select lives_ok(
  $$ insert into public.user_games (id, game_id, client_created_at)
     values ('01920000-0000-7000-8000-00000000a001', '01920000-0000-7000-8000-0000000000c1', '2001-01-01') $$,
  'A adiciona um jogo (status padrão BACKLOG)'
);
select results_eq(
  $$ select from_status::text, to_status::text, date_precision::text, local_date, origin::text
     from public.user_game_status_events where user_game_id = '01920000-0000-7000-8000-00000000a001' $$,
  $$ values (null::text, 'BACKLOG'::text, 'DAY'::text, (now() at time zone 'America/Sao_Paulo')::date, 'MANUAL'::text) $$,
  'criação gera o evento inicial com a data local do usuário'
);
select results_eq(
  $$ select status::text, visibility::text, added_on, added_precision::text, status_changed_at, row_version, client_created_at
     from public.user_games where id = '01920000-0000-7000-8000-00000000a001' $$,
  $$ values ('BACKLOG'::text, 'PRIVATE'::text, (now() at time zone 'America/Sao_Paulo')::date, 'DAY'::text, now(), 1, '2001-01-01'::timestamptz) $$,
  'padrões do servidor: PRIVATE, adicionado hoje (data local), status_changed_at e row_version'
);

update public.user_settings set default_game_visibility = 'FRIENDS';
insert into public.user_games (id, game_id) values ('01920000-0000-7000-8000-00000000a002', '01920000-0000-7000-8000-0000000000c3');
select is(
  (select visibility::text from public.user_games where id = '01920000-0000-7000-8000-00000000a002'),
  'FRIENDS',
  'visibilidade padrão vem de user_settings.default_game_visibility'
);

select throws_ok(
  $$ insert into public.user_games (id, game_id) values ('01920000-0000-7000-8000-00000000a0f1', '01920000-0000-7000-8000-0000000000c1') $$,
  '23505', null, 'um user_game ativo por jogo'
);
select throws_ok(
  $$ insert into public.user_games (id, game_id) values ('01920000-0000-7000-8000-00000000a001', '01920000-0000-7000-8000-0000000000c2') $$,
  '23505', null, 'idempotência: reenviar o mesmo id não duplica'
);
select lives_ok(
  $$ insert into public.user_games (id, game_id) values ('01920000-0000-7000-8000-00000000a001', '01920000-0000-7000-8000-0000000000c1')
     on conflict (id) do nothing $$,
  'idempotência: reenvio com on conflict do nothing é aceito'
);
select is(
  (select count(*) from public.user_game_status_events where user_game_id = '01920000-0000-7000-8000-00000000a001'),
  1::bigint,
  'idempotência: o reenvio não gera outro evento'
);
select throws_ok(
  $$ insert into public.user_games (id, game_id) values ('01920000-0000-7000-8000-00000000a0f2', '01920000-0000-7000-8000-0000000000c4') $$,
  '23514', null, 'jogo fundido não é adicionado (usar o destino)'
);
select throws_ok(
  $$ insert into public.user_games (id, game_id) values ('01920000-0000-7000-8000-00000000a0f3', '01920000-0000-7000-8000-0000000000b9') $$,
  '23503', null, 'jogo manual de outro usuário não é adicionado'
);
select throws_ok(
  $$ insert into public.user_games (id, game_id) values ('2c1d3c9e-7a8b-4f6a-9e0d-1b2c3d4e5f60', '01920000-0000-7000-8000-0000000000c2') $$,
  '23514', null, 'id de user_game precisa ser v7'
);

-- Colunas protegidas (grants) --------------------------------------------------------------

select throws_ok($$ update public.user_games set status = 'PLAYING' $$, '42501', null, 'status não muda por UPDATE direto');
select throws_ok($$ update public.user_games set hold_reason = 'OTHER' $$, '42501', null, 'hold_reason não muda por UPDATE direto');
select throws_ok($$ update public.user_games set status_note = 'x' $$, '42501', null, 'status_note não muda por UPDATE direto');
select throws_ok($$ update public.user_games set game_id = '01920000-0000-7000-8000-0000000000c2' $$, '42501', null, 'game_id não é editável');
select throws_ok($$ update public.user_games set user_id = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb' $$, '42501', null, 'user_id não é editável');
select throws_ok($$ update public.user_games set created_at = now() $$, '42501', null, 'created_at não é editável');
select throws_ok($$ update public.user_games set row_version = 9 $$, '42501', null, 'row_version não é editável');
select throws_ok($$ update public.user_games set server_seq = 1 $$, '42501', null, 'server_seq não é editável');
select throws_ok($$ update public.user_games set deleted_at = now() $$, '42501', null, 'deleted_at não é editável (lixeira é por RPC)');
select throws_ok($$ update public.user_games set origin = 'IMPORT' $$, '42501', null, 'origin não é editável');
select throws_ok(
  $$ insert into public.game_sessions (id, user_game_id, duration_seconds, source)
     values ('01920000-0000-7000-8000-00000000a0f4', '01920000-0000-7000-8000-00000000a001', 60, 'IMPORT') $$,
  '42501', null, 'cliente não declara sessão importada'
);
select throws_ok(
  $$ insert into public.user_game_status_events (user_id, user_game_id, to_status)
     values ('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', '01920000-0000-7000-8000-00000000a001', 'COMPLETED') $$,
  '42501', null, 'cliente não escreve eventos de status'
);
select lives_ok(
  $$ update public.user_games set favorite = true, rating = 9, progress_percent = 40, tracking_mode = 'OPEN_ENDED'
     where id = '01920000-0000-7000-8000-00000000a001' $$,
  'campos declarados (favorito, nota, progresso, modo) são editáveis'
);
select is(
  (select row_version from public.user_games where id = '01920000-0000-7000-8000-00000000a001'),
  2,
  'UPDATE incrementa row_version'
);

-- Invariantes de status ------------------------------------------------------------------------

select throws_ok(
  $$ insert into public.user_games (id, game_id, status) values ('01920000-0000-7000-8000-00000000a0f5', '01920000-0000-7000-8000-0000000000c2', 'ON_HOLD') $$,
  '23514', null, 'ON_HOLD exige hold_reason'
);
select throws_ok(
  $$ insert into public.user_games (id, game_id, status, hold_reason)
     values ('01920000-0000-7000-8000-00000000a0f6', '01920000-0000-7000-8000-0000000000c2', 'PLAYING', 'TAKING_BREAK') $$,
  '23514', null, 'hold_reason só existe com ON_HOLD'
);
select throws_ok(
  $$ insert into public.user_games (id, game_id, status) values ('01920000-0000-7000-8000-00000000a0f7', '01920000-0000-7000-8000-0000000000c2', 'COMPLETED') $$,
  '23514', null, 'COMPLETED exige ao menos uma conclusão ativa'
);

-- Mesma transação: user_game COMPLETED + conclusão; a checagem diferida passa no fim.
set constraints all deferred;
insert into public.user_games (id, game_id, status, status_note)
values ('01920000-0000-7000-8000-00000000a003', '01920000-0000-7000-8000-0000000000c2', 'COMPLETED', 'Zerei!');
insert into public.game_completions (id, user_game_id, completed_on, date_precision)
values ('01920000-0000-7000-8000-00000000a004', '01920000-0000-7000-8000-00000000a003', '2025-12-01', 'MONTH');
select lives_ok('set constraints all immediate', 'COMPLETED com conclusão na mesma transação é aceito');

select throws_ok(
  $$ update public.game_completions set deleted_at = now() where id = '01920000-0000-7000-8000-00000000a004' $$,
  '42501', null, 'cliente não apaga conclusão por UPDATE direto'
);
reset role;
select throws_ok(
  $$ update public.game_completions set deleted_at = now() where id = '01920000-0000-7000-8000-00000000a004' $$,
  '23514', null, 'apagar a última conclusão de um jogo COMPLETED sem novo status falha'
);
select lives_ok(
  $$ update public.user_games set status = 'PLAYING' where id = '01920000-0000-7000-8000-00000000a003';
     update public.game_completions set deleted_at = now() where id = '01920000-0000-7000-8000-00000000a004' $$,
  'com novo status na mesma operação, a última conclusão pode ir para a lixeira'
);

-- Eventos [E] imutáveis (inclusive para o dono do banco) ----------------------------------

select throws_ok($$ update public.user_game_status_events set note = 'x' $$, 'P0001', null, 'evento de status não aceita UPDATE');
select throws_ok($$ delete from public.user_game_status_events $$, 'P0001', null, 'evento de status não aceita DELETE');

set local role authenticated;
set local request.jwt.claims to '{"sub": "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa", "role": "authenticated"}';

-- Conclusões e datas parciais ----------------------------------------------------------------

select throws_ok(
  $$ insert into public.game_completions (id, user_game_id, completed_on, date_precision)
     values ('01920000-0000-7000-8000-00000000a0e1', '01920000-0000-7000-8000-00000000a001', '2024-05-15', 'MONTH') $$,
  '23514', null, 'data parcial MONTH exige dia 1'
);
select throws_ok(
  $$ insert into public.game_completions (id, user_game_id, completed_on, date_precision)
     values ('01920000-0000-7000-8000-00000000a0e2', '01920000-0000-7000-8000-00000000a001', '2024-05-01', 'UNKNOWN') $$,
  '23514', null, 'UNKNOWN ⇒ data nula'
);
select throws_ok(
  $$ insert into public.game_completions (id, user_game_id, completed_on, date_precision)
     values ('01920000-0000-7000-8000-00000000a0e3', '01920000-0000-7000-8000-00000000a001', null, 'DAY') $$,
  '23514', null, 'data nula ⇒ UNKNOWN'
);
select throws_ok(
  $$ insert into public.game_completions (id, user_game_id, completed_on, date_precision, started_on, started_precision)
     values ('01920000-0000-7000-8000-00000000a0e4', '01920000-0000-7000-8000-00000000a001', '2024-05-10', 'DAY', '2024-05-11', 'DAY') $$,
  '23514', null, 'início depois da conclusão é rejeitado'
);
select lives_ok(
  $$ insert into public.game_completions (id, user_game_id, date_precision, kind, mode, rating)
     values ('01920000-0000-7000-8000-00000000a005', '01920000-0000-7000-8000-00000000a001', 'UNKNOWN', 'FULL', 'COOP_LOCAL', 10) $$,
  'conclusão sem data (UNKNOWN) é aceita, independente de status'
);
select throws_ok(
  $$ update public.game_completions set rating = 11 where id = '01920000-0000-7000-8000-00000000a005' $$,
  '23514', null, 'nota da conclusão é 1–10'
);
select is(
  (select visibility::text from public.game_completions where id = '01920000-0000-7000-8000-00000000a005'),
  'PRIVATE',
  'visibilidade padrão da conclusão vem de default_completion_visibility'
);

-- Participantes (Fase 1: só GUEST) --------------------------------------------------------------

select throws_ok(
  $$ insert into public.completion_participants (id, completion_id, kind)
     values ('01920000-0000-7000-8000-00000000a0d1', '01920000-0000-7000-8000-00000000a005', 'REMOVED') $$,
  '42501', null, 'cliente só cria participante GUEST'
);
select throws_ok(
  $$ insert into public.completion_participants (id, completion_id, kind, participant_user_id, invite_status)
     values ('01920000-0000-7000-8000-00000000a0d2', '01920000-0000-7000-8000-00000000a005', 'USER',
             'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb', 'PENDING') $$,
  '42501', null, 'cliente não marca usuário cadastrado (Fase Social)'
);
select throws_ok(
  $$ insert into public.completion_participants (id, completion_id, kind, display_name)
     values ('01920000-0000-7000-8000-00000000a0d3', '01920000-0000-7000-8000-00000000a005', 'GUEST', '  ') $$,
  '23514', null, 'GUEST exige nome'
);
select lives_ok(
  $$ insert into public.completion_participants (id, completion_id, kind, display_name)
     values ('01920000-0000-7000-8000-00000000a006', '01920000-0000-7000-8000-00000000a005', 'GUEST', 'Maria') $$,
  'GUEST com nome é aceito'
);

-- Sessões -------------------------------------------------------------------------------------

select throws_ok(
  $$ insert into public.game_sessions (id, user_game_id, duration_seconds)
     values ('01920000-0000-7000-8000-00000000a0c1', '01920000-0000-7000-8000-00000000a001', 0) $$,
  '23514', null, 'sessão com 0 s é rejeitada'
);
select throws_ok(
  $$ insert into public.game_sessions (id, user_game_id, duration_seconds)
     values ('01920000-0000-7000-8000-00000000a0c2', '01920000-0000-7000-8000-00000000a001', 86401) $$,
  '23514', null, 'sessão acima de 24 h é rejeitada'
);
select lives_ok(
  $$ insert into public.game_sessions (id, user_game_id, duration_seconds)
     values ('01920000-0000-7000-8000-00000000a0c3', '01920000-0000-7000-8000-00000000a001', 86400),
            ('01920000-0000-7000-8000-00000000a0c4', '01920000-0000-7000-8000-00000000a001', 1) $$,
  'sessões de 1 s e de 24 h são aceitas'
);
select throws_ok(
  $$ insert into public.game_sessions (id, user_game_id, duration_seconds, started_at, ended_at)
     values ('01920000-0000-7000-8000-00000000a0c5', '01920000-0000-7000-8000-00000000a001', 60,
             '2026-01-01 10:00+00', '2026-01-01 09:00+00') $$,
  '23514', null, 'fim antes do início é rejeitado'
);
select throws_ok(
  $$ insert into public.game_sessions (id, user_game_id, duration_seconds, tz)
     values ('01920000-0000-7000-8000-00000000a0c6', '01920000-0000-7000-8000-00000000a001', 60, 'Marte/Olympus') $$,
  '23514', null, 'fuso da sessão precisa ser IANA'
);
insert into public.game_sessions (id, user_game_id, duration_seconds, started_at)
values ('01920000-0000-7000-8000-00000000a007', '01920000-0000-7000-8000-00000000a001', 3600, '2026-01-01 02:00+00');
select results_eq(
  $$ select local_date, tz from public.game_sessions where id = '01920000-0000-7000-8000-00000000a007' $$,
  $$ values ('2025-12-31'::date, 'America/Sao_Paulo'::text) $$,
  'local_date e tz gravados na criação pelo fuso do usuário'
);
update public.user_settings set timezone = 'Asia/Tokyo';
select is(
  (select local_date from public.game_sessions where id = '01920000-0000-7000-8000-00000000a007'),
  '2025-12-31'::date,
  'mudar o fuso depois não move a jogada'
);
select lives_ok(
  $$ insert into public.game_sessions (id, user_game_id, duration_seconds) values ('01920000-0000-7000-8000-00000000a007', '01920000-0000-7000-8000-00000000a001', 3600)
     on conflict (id) do nothing $$,
  'idempotência: reenviar a mesma sessão não falha'
);
select is(
  (select count(*) from public.game_sessions where id = '01920000-0000-7000-8000-00000000a007'),
  1::bigint,
  'idempotência: a sessão não é duplicada'
);

-- Snapshots de tempo -------------------------------------------------------------------------

select throws_ok(
  $$ insert into public.playtime_snapshots (id, user_game_id, source, total_seconds)
     values ('01920000-0000-7000-8000-00000000a0b1', '01920000-0000-7000-8000-00000000a001', 'STEAM', 100) $$,
  '42501', null, 'cliente não grava snapshot de integração'
);
select throws_ok(
  $$ insert into public.playtime_snapshots (id, user_game_id, source, total_seconds)
     values ('01920000-0000-7000-8000-00000000a0b2', '01920000-0000-7000-8000-00000000a001', 'MANUAL', -1) $$,
  '23514', null, 'total negativo é rejeitado'
);
select lives_ok(
  $$ insert into public.playtime_snapshots (id, user_game_id, source, total_seconds, as_of)
     values ('01920000-0000-7000-8000-00000000a008', '01920000-0000-7000-8000-00000000a001', 'MANUAL', 7200, '2026-01-01 23:30-03') $$,
  'total MANUAL declarado'
);
select is(
  (select as_of_date from public.playtime_snapshots where id = '01920000-0000-7000-8000-00000000a008'),
  '2026-01-02'::date,
  'as_of_date é gerada em UTC'
);
select throws_ok(
  $$ insert into public.playtime_snapshots (id, user_game_id, source, total_seconds, as_of)
     values ('01920000-0000-7000-8000-00000000a0b3', '01920000-0000-7000-8000-00000000a001', 'MANUAL', 9000, '2026-01-02 10:00+00') $$,
  '23505', null, 'no máximo um snapshot por fonte por dia'
);
select throws_ok(
  $$ update public.playtime_snapshots set total_seconds = 1 $$,
  '42501', null, 'snapshot não é editável pelo cliente'
);

-- Momentos, capturas, conquistas, jogo principal ------------------------------------------------

select throws_ok(
  $$ insert into public.game_moments (id, user_game_id, date_precision)
     values ('01920000-0000-7000-8000-00000000a0a1', '01920000-0000-7000-8000-00000000a001', 'UNKNOWN') $$,
  '23514', null, 'momento exige título ou texto'
);
select lives_ok(
  $$ insert into public.captures (id, user_game_id, mime_type, size_bytes, date_precision)
     values ('01920000-0000-7000-8000-00000000a009', '01920000-0000-7000-8000-00000000a001', 'image/webp', 10485760, 'UNKNOWN') $$,
  'captura WebP de 10 MB é aceita'
);
select is(
  (select storage_path from public.captures where id = '01920000-0000-7000-8000-00000000a009'),
  'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa/captures/01920000-0000-7000-8000-00000000a009.webp',
  'caminho da captura é gerado pelo servidor ({user_id}/captures/{id}.{ext})'
);
select throws_ok(
  $$ insert into public.captures (id, user_game_id, mime_type, size_bytes, date_precision)
     values ('01920000-0000-7000-8000-00000000a0a2', '01920000-0000-7000-8000-00000000a001', 'image/png', 10485761, 'UNKNOWN') $$,
  '23514', null, 'captura acima de 10 MB é rejeitada'
);
select throws_ok(
  $$ insert into public.captures (id, user_game_id, mime_type, size_bytes, date_precision)
     values ('01920000-0000-7000-8000-00000000a0a3', '01920000-0000-7000-8000-00000000a001', 'image/svg+xml', 100, 'UNKNOWN') $$,
  '23514', null, 'SVG é rejeitado'
);
select throws_ok(
  $$ insert into public.captures (id, user_game_id, mime_type, size_bytes, date_precision)
     values ('01920000-0000-7000-8000-00000000a0a4', '01920000-0000-7000-8000-00000000a001', 'image/gif', 100, 'UNKNOWN') $$,
  '23514', null, 'GIF é rejeitado'
);
select throws_ok(
  $$ insert into public.captures (id, user_game_id, completion_id, mime_type, size_bytes, date_precision)
     values ('01920000-0000-7000-8000-00000000a0a5', '01920000-0000-7000-8000-00000000a001',
             '01920000-0000-7000-8000-00000000a004', 'image/png', 100, 'UNKNOWN') $$,
  '23503', null, 'captura não se vincula a conclusão de outro jogo'
);
select throws_ok(
  $$ insert into public.user_game_achievements (id, user_game_id, date_precision)
     values ('01920000-0000-7000-8000-00000000a0a6', '01920000-0000-7000-8000-00000000a001', 'UNKNOWN') $$,
  '23514', null, 'conquista manual exige nome'
);
select lives_ok(
  $$ update public.user_games set featured_slot = 1 where id = '01920000-0000-7000-8000-00000000a001' $$,
  'A define o jogo principal'
);
select throws_ok(
  $$ update public.user_games set featured_slot = 1 where id = '01920000-0000-7000-8000-00000000a002' $$,
  '23505', null, 'só um jogo por posição de destaque'
);
select throws_ok(
  $$ update public.user_games set featured_slot = 5 where id = '01920000-0000-7000-8000-00000000a002' $$,
  '23514', null, 'posições de destaque vão de 1 a 4'
);

-- Jogo manual visível por quem vê o user_game (doc 04 §4) ------------------------------------------

insert into public.games (id, owner_user_id, title)
values ('01920000-0000-7000-8000-0000000000a9', 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', 'Jogo manual de A');
insert into public.user_games (id, game_id, visibility)
values ('01920000-0000-7000-8000-00000000a00a', '01920000-0000-7000-8000-0000000000a9', 'PUBLIC');

set local request.jwt.claims to '{"sub": "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb", "role": "authenticated"}';
select is(
  (select count(*) from public.games where id = '01920000-0000-7000-8000-0000000000a9'),
  0::bigint,
  'jogo manual de A invisível enquanto a biblioteca é PRIVATE'
);

set local request.jwt.claims to '{"sub": "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa", "role": "authenticated"}';
update public.user_settings set library_visibility = 'PUBLIC';

set local request.jwt.claims to '{"sub": "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb", "role": "authenticated"}';
select is(
  (select count(*) from public.games where id = '01920000-0000-7000-8000-0000000000a9'),
  1::bigint,
  'jogo manual de A visível a quem vê o user_game PUBLIC que o referencia'
);

-- Expurgo e exclusão de conta (cascata, ADR-019) -------------------------------------------------

reset role;

select lives_ok(
  $$ delete from public.user_games where id = '01920000-0000-7000-8000-00000000a003' $$,
  'expurgo físico de user_game leva os eventos em cascata'
);
select is(
  (select count(*) from public.user_game_status_events where user_game_id = '01920000-0000-7000-8000-00000000a003'),
  0::bigint,
  'eventos do user_game expurgado foram removidos'
);

insert into public.game_merges (user_id, from_game_id, to_game_id, kept_user_game_id)
values ('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', '01920000-0000-7000-8000-0000000000a9', '01920000-0000-7000-8000-0000000000c2',
        '01920000-0000-7000-8000-00000000a00a');

select lives_ok(
  $$ delete from auth.users where id = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa' $$,
  'exclusão de conta com jogos manuais, jornada e fusões'
);
select is(
  (select count(*) from public.user_games where user_id = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa')
  + (select count(*) from public.user_game_status_events where user_id = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa')
  + (select count(*) from public.game_sessions where user_id = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa')
  + (select count(*) from public.playtime_snapshots where user_id = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa')
  + (select count(*) from public.game_completions where user_id = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa')
  + (select count(*) from public.completion_participants where user_id = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa')
  + (select count(*) from public.captures where user_id = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa')
  + (select count(*) from public.game_merges where user_id = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa')
  + (select count(*) from public.games where owner_user_id = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa'),
  0::bigint,
  'nada do usuário excluído sobra'
);

select * from finish();

rollback;
