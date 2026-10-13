-- Fase 4A: defaults, busca, jogo manual, adicionar à biblioteca e total MANUAL.

begin;

select plan(38);

insert into auth.users (id, email) values
  ('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', 'a@teste.local'),
  ('bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb', 'b@teste.local');
insert into public.games (id, title, tracking_hint) values
  ('01920000-0000-7000-8000-0000000000c1', 'Resident Evil 4', 'STORY'),
  ('01920000-0000-7000-8000-0000000000c2', 'Resident Evil 4 (2005)', 'STORY'),
  ('01920000-0000-7000-8000-0000000000c3', 'Counter-Strike 2', 'OPEN_ENDED');
insert into public.game_relations (from_game_id, to_game_id, relation_type)
values ('01920000-0000-7000-8000-0000000000c1', '01920000-0000-7000-8000-0000000000c2', 'REMAKE_OF');
update public.user_settings set default_game_visibility = 'FRIENDS', default_completion_visibility = 'PUBLIC'
where user_id = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';

set local role authenticated;
set local request.jwt.claims to '{"sub": "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa", "role": "authenticated"}';

-- Defaults (pendência da Fase 2) ---------------------------------------------------------------

select lives_ok(
  $$ insert into public.user_games (id, game_id) values ('01920000-0000-7000-8000-00000000a001', '01920000-0000-7000-8000-0000000000c3') $$,
  'INSERT sem server_seq nem visibility funciona'
);
select results_eq(
  $$ select visibility::text, server_seq > 0 from public.user_games where id = '01920000-0000-7000-8000-00000000a001' $$,
  $$ values ('FRIENDS'::text, true) $$,
  'visibilidade padrão do usuário e server_seq do trigger'
);
select lives_ok(
  $$ insert into public.captures (id, user_game_id, mime_type, size_bytes, date_precision)
     values ('01920000-0000-7000-8000-00000000a0c1', '01920000-0000-7000-8000-00000000a001', 'image/png', 10, 'UNKNOWN') $$,
  'INSERT de captura sem storage_path funciona'
);
select is(
  (select storage_path from public.captures where id = '01920000-0000-7000-8000-00000000a0c1'),
  'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa/captures/01920000-0000-7000-8000-00000000a0c1.png',
  'storage_path continua gerado pelo servidor'
);
select results_eq(
  $$ select column_default is not null from information_schema.columns
     where table_schema = 'public' and table_name = 'user_games' and column_name in ('server_seq', 'visibility')
     order by column_name $$,
  $$ values (true), (true) $$,
  'colunas preenchidas por trigger têm default (tipos de INSERT opcionais)'
);

-- Busca ------------------------------------------------------------------------------------------

select results_eq(
  $$ select title from public.search_games('resident evil 4') order by score desc, title $$,
  $$ values ('Resident Evil 4'::text), ('Resident Evil 4 (2005)'::text) $$,
  'busca normalizada, título exato primeiro'
);
select is(
  (select related -> 0 ->> 'title' from public.search_games('resident evil 4') where title = 'Resident Evil 4'),
  'Resident Evil 4 (2005)',
  'busca traz jogos relacionados (remake)'
);
select is(
  (select user_game_id from public.search_games('counter strike')),
  '01920000-0000-7000-8000-00000000a001'::uuid,
  'busca indica o que já está na biblioteca (pontuação ignorada)'
);
select is_empty($$ select * from public.search_games('   ') $$, 'termo vazio não traz nada');
select ok((select count(*) <= 50 from public.search_games('e', 500)), 'limite máximo de 50');

-- Jogo manual --------------------------------------------------------------------------------------

select lives_ok(
  $$ select public.create_manual_game('01920000-0000-7000-8000-00000000a0f1', ' SOS OPS! ', '2024-01-01', 'YEAR',
       'https://exemplo.com/capa.jpg', null, 'STORY',
       array(select id from public.genres where slug in ('indie', 'shooter')),
       array(select id from public.platforms where slug = 'steam'),
       (select id from public.genres where slug = 'shooter')) $$,
  'cria jogo manual com gêneros e plataformas'
);
select results_eq(
  $$ select g.title, g.owner_user_id, (select count(*) from public.game_genres where game_id = g.id)::int,
            (select count(*) from public.game_platforms where game_id = g.id)::int
     from public.games g where g.id = '01920000-0000-7000-8000-00000000a0f1' $$,
  $$ values ('SOS OPS!'::text, 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa'::uuid, 2, 1) $$,
  'jogo manual com título aparado, dono, 2 gêneros e 1 plataforma'
);
select is(
  (select g.title from public.games g join public.game_genres gg on gg.game_id = g.id and gg.is_primary
   join public.genres ge on ge.id = gg.genre_id where g.id = '01920000-0000-7000-8000-00000000a0f1' and ge.slug = 'shooter'),
  'SOS OPS!', 'gênero primário marcado'
);
select lives_ok(
  $$ select public.create_manual_game('01920000-0000-7000-8000-00000000a0f1', 'Outro título') $$,
  'idempotência: reenviar o mesmo id não falha'
);
select is(
  (select title from public.games where id = '01920000-0000-7000-8000-00000000a0f1'), 'SOS OPS!',
  'idempotência: o reenvio não altera nada'
);
select throws_ok(
  $$ select public.create_manual_game('01920000-0000-7000-8000-00000000a0f2', 'X', null, 'UNKNOWN', 'http://inseguro.com/x.jpg') $$,
  '23514', null, 'capa só https'
);
select is(
  (select count(*) from public.search_games('sos ops') where is_manual), 1::bigint,
  'o dono acha o próprio jogo manual na busca'
);

-- Adicionar à biblioteca -------------------------------------------------------------------------------

select lives_ok(
  $$ select public.add_to_library('01920000-0000-7000-8000-00000000a002', '01920000-0000-7000-8000-0000000000c1',
       'COMPLETED', null, 'STORY', array(select id from public.platforms where slug in ('steam', 'playstation')),
       null, '01920000-0000-7000-8000-00000000a0d1') $$,
  'adiciona já COMPLETED com conclusão "não lembro a data"'
);
select results_eq(
  $$ select ug.status::text, ug.visibility::text, c.date_precision::text, c.visibility::text,
            (select count(*) from public.user_game_platforms p where p.user_game_id = ug.id)::int
     from public.user_games ug join public.game_completions c on c.user_game_id = ug.id
     where ug.id = '01920000-0000-7000-8000-00000000a002' $$,
  $$ values ('COMPLETED'::text, 'FRIENDS'::text, 'UNKNOWN'::text, 'PUBLIC'::text, 2) $$,
  'status, visibilidades padrão, conclusão sem data e plataformas'
);
select throws_ok(
  $$ select public.add_to_library('01920000-0000-7000-8000-00000000a003', '01920000-0000-7000-8000-0000000000c2', 'COMPLETED') $$,
  '22023', null, 'COMPLETED sem conclusão é recusado'
);
select lives_ok(
  $$ select public.add_to_library('01920000-0000-7000-8000-00000000a002', '01920000-0000-7000-8000-0000000000c1') $$,
  'idempotência: reenviar a mesma adição não falha'
);
select is(
  (select count(*) from public.game_completions where user_game_id = '01920000-0000-7000-8000-00000000a002'),
  1::bigint, 'idempotência: nada duplicado'
);
select throws_ok(
  $$ select public.add_to_library('01920000-0000-7000-8000-00000000a004', '01920000-0000-7000-8000-0000000000c2', 'ON_HOLD') $$,
  '23514', null, 'ON_HOLD exige motivo'
);
select lives_ok(
  $$ select public.add_to_library('01920000-0000-7000-8000-00000000a004', '01920000-0000-7000-8000-0000000000c2', 'ON_HOLD', 'WAITING_GROUP') $$,
  'ON_HOLD aguardando o grupo'
);

-- Total MANUAL (set_manual_playtime) ---------------------------------------------------------------------

select lives_ok(
  $$ select public.set_manual_playtime('01920000-0000-7000-8000-00000000a002', '01920000-0000-7000-8000-00000000a0e1', 72000) $$,
  'declara 20 h'
);
select lives_ok(
  $$ select public.set_manual_playtime('01920000-0000-7000-8000-00000000a002', '01920000-0000-7000-8000-00000000a0e2', 108000) $$,
  'corrige para 30 h no mesmo dia'
);
select results_eq(
  $$ select id, total_seconds from public.playtime_snapshots where user_game_id = '01920000-0000-7000-8000-00000000a002' $$,
  $$ values ('01920000-0000-7000-8000-00000000a0e1'::uuid, 108000::bigint) $$,
  'no mesmo dia: um snapshot só, com o valor corrigido'
);
select results_eq(
  $$ select previous_total_seconds, new_total_seconds from public.playtime_snapshot_corrections $$,
  $$ values (72000::bigint, 108000::bigint) $$,
  'a correção fica auditada com o valor anterior'
);
select lives_ok(
  $$ select public.set_manual_playtime('01920000-0000-7000-8000-00000000a002', '01920000-0000-7000-8000-00000000a0e1', 999) $$,
  'idempotência: reenviar o id original não falha'
);
select is(
  (select total_seconds from public.playtime_snapshots where id = '01920000-0000-7000-8000-00000000a0e1'),
  108000::bigint, 'idempotência: o reenvio não altera o total'
);
select throws_ok(
  $$ update public.playtime_snapshots set total_seconds = 1 $$,
  '42501', null, 'cliente continua sem UPDATE direto em snapshots'
);
select throws_ok(
  $$ select public.set_manual_playtime('01920000-0000-7000-8000-00000000a002', '01920000-0000-7000-8000-00000000a0e3', -5) $$,
  '23514', null, 'total negativo é recusado'
);

reset role;
-- Em outro dia, o histórico é preservado (novo snapshot). Para simular a passagem
-- do tempo, o teste usa a mesma exceção controlada da RPC, só neste passo.
select set_config('app.manual_playtime_correction', 'on', true);
update public.playtime_snapshots set as_of = now() - interval '2 days' where id = '01920000-0000-7000-8000-00000000a0e1';
select set_config('app.manual_playtime_correction', 'off', true);
select throws_ok(
  $$ update public.playtime_snapshots set total_seconds = 1 where id = '01920000-0000-7000-8000-00000000a0e1' $$,
  'P0001', null, 'fora da RPC, o snapshot continua imutável'
);
set local role authenticated;
set local request.jwt.claims to '{"sub": "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa", "role": "authenticated"}';
select lives_ok(
  $$ select public.set_manual_playtime('01920000-0000-7000-8000-00000000a002', '01920000-0000-7000-8000-00000000a0e4', 115200) $$,
  'outro dia: novo total'
);
select is(
  (select count(*) from public.playtime_snapshots where user_game_id = '01920000-0000-7000-8000-00000000a002'),
  2::bigint, 'histórico de totais preservado entre dias'
);

-- Isolamento --------------------------------------------------------------------------------------------

set local request.jwt.claims to '{"sub": "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb", "role": "authenticated"}';
select is_empty($$ select * from public.search_games('sos ops') $$, 'B não acha o jogo manual de A');
select throws_ok(
  $$ select public.set_manual_playtime('01920000-0000-7000-8000-00000000a002', '01920000-0000-7000-8000-00000000b0e1', 1) $$,
  'P0002', null, 'B não declara tempo no jogo de A'
);

set local role anon;
set local request.jwt.claims to '{"role": "anon"}';
select throws_ok($$ select * from public.search_games('resident') $$, '42501', null, 'anônimo não usa a busca');

select * from finish();

rollback;
