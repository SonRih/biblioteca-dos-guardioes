-- Catálogo (doc 04 §4, ADR-011).
--
-- Contagens consideram só os jogos deste teste (o banco local pode ter outros).
-- G1, G2: jogos de catálogo (owner_user_id nulo), criados pelo servidor.
-- M1: jogo manual de A.

begin;

select plan(56);

insert into auth.users (id, email) values
  ('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', 'a@teste.local'),
  ('bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb', 'b@teste.local');

-- Seed ---------------------------------------------------------------------------

select set_eq(
  $$ select slug || '|' || kind from public.platforms where parent_id is null $$,
  array[
    'steam|PC_STORE', 'epic|PC_STORE', 'gog|PC_STORE', 'pc|OTHER',
    'playstation|CONSOLE', 'xbox|CONSOLE', 'nintendo|CONSOLE',
    'other|OTHER'
  ],
  'famílias de plataformas: Steam, Epic, GOG, PC, PlayStation, Xbox, Nintendo e Outra (PC: Fase 4.5)'
);
select is((select count(*) from public.genres), 23::bigint, 'seed de gêneros: 23 gêneros do IGDB');
select ok(
  (select bool_and(igdb_id is not null) from public.genres),
  'todo gênero do seed tem o id do IGDB'
);

-- Dados do servidor ----------------------------------------------------------------

insert into public.games (id, title, first_release_on, first_release_precision) values
  ('01920000-0000-7000-8000-0000000000c1', 'The Legend of Zelda: Breath of the Wild', '2017-03-03', 'DAY'),
  ('01920000-0000-7000-8000-0000000000c2', 'Hades', '2020-01-01', 'YEAR');

insert into public.game_genres (game_id, genre_id, is_primary)
select '01920000-0000-7000-8000-0000000000c1', id, true from public.genres where slug = 'adventure';

insert into public.game_external_refs (game_id, source, external_id, url)
values ('01920000-0000-7000-8000-0000000000c1', 'IGDB', '7346', 'https://www.igdb.com/games/the-legend-of-zelda-breath-of-the-wild');

select is(
  (select normalized_title from public.games where id = '01920000-0000-7000-8000-0000000000c1'),
  'the legend of zelda breath of the wild',
  'normalized_title é gerado'
);
select is(
  private.normalize_title('Pokémon™: Let''s Go, Pikachu!'),
  'pokemon lets go pikachu',
  'normalização remove acento, símbolo, apóstrofo e pontuação'
);
select has_index('public', 'games', 'games_normalized_title_trgm_idx', 'índice trigram em normalized_title');

-- Anônimo ----------------------------------------------------------------------------

set local role anon;
set local request.jwt.claims to '{"role": "anon"}';

select is((select count(*) from public.games where id in ('01920000-0000-7000-8000-0000000000c1', '01920000-0000-7000-8000-0000000000c2', '01920000-0000-7000-8000-0000000000a1')), 2::bigint, 'anônimo lê o catálogo');
select is((select count(*) from public.platforms), 38::bigint, 'anônimo lê plataformas (8 famílias e 24 do IGDB)');
select is((select count(*) from public.game_genres), 1::bigint, 'anônimo lê gêneros de jogo do catálogo');
select is((select count(*) from public.game_external_refs where game_id = '01920000-0000-7000-8000-0000000000c1'), 1::bigint, 'anônimo lê refs externas');
select throws_ok($$ insert into public.games (title) values ('x') $$, '42501', null, 'anônimo não insere jogo');
select throws_ok(
  $$ insert into public.platforms (slug, name, kind) values ('x', 'X', 'OTHER') $$,
  '42501', null,
  'anônimo não insere plataforma'
);

-- A: jogo manual ------------------------------------------------------------------------

set local role authenticated;
set local request.jwt.claims to '{"sub": "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa", "role": "authenticated"}';

select lives_ok(
  $$ insert into public.games (id, owner_user_id, title)
     values ('01920000-0000-7000-8000-0000000000a1', 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', 'Meu Jogo Indie') $$,
  'A cria jogo manual próprio com id v7 do cliente'
);
select throws_ok(
  $$ insert into public.games (owner_user_id, title) values ('bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb', 'Falso') $$,
  '42501', null,
  'A não cria jogo manual em nome de B'
);
select throws_ok(
  $$ insert into public.games (title) values ('Catálogo pirata') $$,
  '42501', null,
  'A não cria jogo de catálogo'
);
select throws_ok(
  $$ insert into public.games (owner_user_id, title, merged_into_game_id)
     values ('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', 'x', '01920000-0000-7000-8000-0000000000c1') $$,
  '42501', null,
  'merged_into_game_id não é gravável pelo cliente'
);
select throws_ok(
  $$ insert into public.games (owner_user_id, title, created_by)
     values ('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', 'x', 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa') $$,
  '42501', null,
  'created_by não é gravável pelo cliente'
);
select throws_ok(
  $$ insert into public.games (id, owner_user_id, title)
     values ('2c1d3c9e-7a8b-4f6a-9e0d-1b2c3d4e5f60', 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', 'v4') $$,
  '23514', null,
  'id que não é v7 é rejeitado'
);
select is_empty(
  $$ update public.games set title = 'Hackeado' where id = '01920000-0000-7000-8000-0000000000c1' returning id $$,
  'A não edita jogo do catálogo'
);
select lives_ok(
  $$ update public.games set title = 'Meu Jogo Indie (2024)' where id = '01920000-0000-7000-8000-0000000000a1' $$,
  'A edita o próprio jogo manual'
);
select throws_ok(
  $$ update public.games set owner_user_id = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb'
     where id = '01920000-0000-7000-8000-0000000000a1' $$,
  '42501', null,
  'owner_user_id não é editável pelo cliente'
);
select throws_ok(
  $$ update public.games set merged_into_game_id = '01920000-0000-7000-8000-0000000000c1'
     where id = '01920000-0000-7000-8000-0000000000a1' $$,
  '42501', null,
  'fusão não é feita por UPDATE direto'
);
select throws_ok(
  $$ delete from public.games where id = '01920000-0000-7000-8000-0000000000a1' $$,
  '42501', null,
  'cliente não apaga jogos'
);
select lives_ok(
  $$ insert into public.game_genres (game_id, genre_id, is_primary)
     select '01920000-0000-7000-8000-0000000000a1', id, true from public.genres where slug = 'indie' $$,
  'A define o gênero primário do próprio jogo manual'
);
select throws_ok(
  $$ insert into public.game_genres (game_id, genre_id, is_primary)
     select '01920000-0000-7000-8000-0000000000a1', id, true from public.genres where slug = 'puzzle' $$,
  '23505', null,
  'no máximo um gênero primário por jogo'
);
select lives_ok(
  $$ insert into public.game_platforms (game_id, platform_id)
     select '01920000-0000-7000-8000-0000000000a1', id from public.platforms where slug = 'steam' $$,
  'A define plataformas do próprio jogo manual'
);
select throws_ok(
  $$ insert into public.game_genres (game_id, genre_id)
     select '01920000-0000-7000-8000-0000000000c1', id from public.genres where slug = 'puzzle' $$,
  '42501', null,
  'A não altera gêneros de jogo do catálogo'
);
select throws_ok(
  $$ insert into public.game_external_refs (game_id, source, external_id)
     values ('01920000-0000-7000-8000-0000000000c1', 'STEAM', '1') $$,
  '42501', null,
  'cliente não grava refs externas'
);
select throws_ok(
  $$ insert into public.game_relations (from_game_id, to_game_id, relation_type)
     values ('01920000-0000-7000-8000-0000000000a1', '01920000-0000-7000-8000-0000000000c2', 'PORT_OF') $$,
  '42501', null,
  'cliente não grava relações'
);
select throws_ok(
  $$ insert into public.genres (slug, name) values ('x', 'X') $$,
  '42501', null,
  'cliente não grava gêneros'
);

-- B contra o jogo manual de A ---------------------------------------------------------

set local request.jwt.claims to '{"sub": "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb", "role": "authenticated"}';

select is(
  (select count(*) from public.games where id = '01920000-0000-7000-8000-0000000000a1'),
  0::bigint,
  'B não vê o jogo manual de A'
);
select is((select count(*) from public.games where id in ('01920000-0000-7000-8000-0000000000c1', '01920000-0000-7000-8000-0000000000c2', '01920000-0000-7000-8000-0000000000a1')), 2::bigint, 'B vê só o catálogo');
select is(
  (select count(*) from public.game_genres where game_id = '01920000-0000-7000-8000-0000000000a1'),
  0::bigint,
  'B não vê os gêneros do jogo manual de A'
);
select is(
  (select count(*) from public.game_platforms where game_id = '01920000-0000-7000-8000-0000000000a1'),
  0::bigint,
  'B não vê as plataformas do jogo manual de A'
);
select is_empty(
  $$ update public.games set title = 'Invasor' where id = '01920000-0000-7000-8000-0000000000a1' returning id $$,
  'B não edita o jogo manual de A'
);
select throws_ok(
  $$ insert into public.game_genres (game_id, genre_id)
     select '01920000-0000-7000-8000-0000000000a1', id from public.genres where slug = 'puzzle' $$,
  '42501', null,
  'B não adiciona gênero ao jogo manual de A'
);
select is_empty(
  $$ delete from public.game_platforms where game_id = '01920000-0000-7000-8000-0000000000a1' returning game_id $$,
  'B não remove plataformas do jogo manual de A'
);

set local role anon;
set local request.jwt.claims to '{"role": "anon"}';

select is(
  (select count(*) from public.games where id = '01920000-0000-7000-8000-0000000000a1'),
  0::bigint,
  'anônimo não vê jogo manual'
);

-- Invariantes (como dono do banco) -----------------------------------------------------

reset role;

select throws_ok(
  $$ insert into public.game_external_refs (game_id, source, external_id)
     values ('01920000-0000-7000-8000-0000000000a1', 'IGDB', '999') $$,
  '23514', null,
  'refs externas só para jogos de catálogo'
);
select throws_ok(
  $$ insert into public.game_external_refs (game_id, source, external_id)
     values ('01920000-0000-7000-8000-0000000000c2', 'IGDB', '7346') $$,
  '23505', null,
  'ref externa (source, external_id) é única'
);
select throws_ok(
  $$ insert into public.game_relations (from_game_id, to_game_id, relation_type)
     values ('01920000-0000-7000-8000-0000000000c1', '01920000-0000-7000-8000-0000000000c1', 'REMAKE_OF') $$,
  '23514', null,
  'jogo não se relaciona consigo mesmo'
);
select throws_ok(
  $$ update public.games set owner_user_id = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa'
     where id = '01920000-0000-7000-8000-0000000000c1' $$,
  'P0001', null,
  'escopo do jogo (catálogo/manual) é imutável'
);
select throws_ok(
  $$ update public.games set merged_into_game_id = id where id = '01920000-0000-7000-8000-0000000000c2' $$,
  '23514', null,
  'jogo não é fundido nele mesmo'
);
select throws_ok(
  $$ update public.games set first_release_on = '2020-05-15', first_release_precision = 'MONTH'
     where id = '01920000-0000-7000-8000-0000000000c2' $$,
  '23514', null,
  'data parcial MONTH exige dia 1'
);
select throws_ok(
  $$ update public.games set first_release_on = '2020-05-01', first_release_precision = 'YEAR'
     where id = '01920000-0000-7000-8000-0000000000c2' $$,
  '23514', null,
  'data parcial YEAR exige 1º de janeiro'
);
select throws_ok(
  $$ update public.games set first_release_on = '2020-01-01', first_release_precision = 'UNKNOWN'
     where id = '01920000-0000-7000-8000-0000000000c2' $$,
  '23514', null,
  'UNKNOWN exige data nula'
);
select throws_ok(
  $$ update public.games set first_release_on = null, first_release_precision = 'DAY'
     where id = '01920000-0000-7000-8000-0000000000c2' $$,
  '23514', null,
  'data nula exige UNKNOWN'
);
select lives_ok(
  $$ update public.games set first_release_on = '2020-09-01', first_release_precision = 'MONTH'
     where id = '01920000-0000-7000-8000-0000000000c2' $$,
  'data parcial MONTH normalizada é aceita'
);
select throws_ok(
  $$ update public.games set cover_url = 'http://exemplo.com/capa.jpg' where id = '01920000-0000-7000-8000-0000000000c2' $$,
  '23514', null,
  'cover_url só https'
);
select throws_ok(
  $$ update public.games set title = '   ' where id = '01920000-0000-7000-8000-0000000000c2' $$,
  '23514', null,
  'título não pode ser vazio'
);
select throws_ok(
  $$ update public.games set title = repeat('x', 301) where id = '01920000-0000-7000-8000-0000000000c2' $$,
  '23514', null,
  'título tem no máximo 300 caracteres'
);
select throws_ok(
  $$ delete from public.genres where slug = 'adventure' $$,
  '23503', null,
  'gênero em uso não é apagado (RESTRICT)'
);
select throws_ok(
  $$ delete from public.platforms where slug = 'steam' $$,
  '23503', null,
  'plataforma em uso não é apagada (RESTRICT)'
);

-- Exclusão de conta ------------------------------------------------------------------------

delete from auth.users where id = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';

select is(
  (select count(*) from public.games where id = '01920000-0000-7000-8000-0000000000a1'),
  0::bigint,
  'exclusão de conta remove os jogos manuais do usuário'
);
select is(
  (select count(*) from public.game_genres where game_id = '01920000-0000-7000-8000-0000000000a1')
  + (select count(*) from public.game_platforms where game_id = '01920000-0000-7000-8000-0000000000a1'),
  0::bigint,
  'gêneros e plataformas do jogo manual saem em cascata'
);
select is((select count(*) from public.games where id in ('01920000-0000-7000-8000-0000000000c1', '01920000-0000-7000-8000-0000000000c2', '01920000-0000-7000-8000-0000000000a1')), 2::bigint, 'catálogo não é afetado');

select * from finish();

rollback;
