-- Fase 4.5B: importação sob demanda (catalog_import_game) e ordem da busca.

begin;

select plan(19);

insert into auth.users (id, email) values
  ('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', 'a@teste.local');

-- Original já no catálogo (para a relação do remake).
insert into public.games (id, title) values ('01920000-0000-7000-8000-0000000000c1', 'Resident Evil 4');
insert into public.game_external_refs (game_id, source, external_id)
values ('01920000-0000-7000-8000-0000000000c1', 'IGDB', '974');
-- Jogo manual de A com o mesmo título: nunca vira relação nem é reaproveitado.
insert into public.games (id, owner_user_id, title)
values ('01920000-0000-7000-8000-0000000000d1', 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', 'Resident Evil 4');

-- Importa o remake --------------------------------------------------------------------------

create temporary table importado on commit drop as
select * from public.catalog_import_game(
  p_source => 'IGDB',
  p_external_id => '132181',
  p_title => 'Resident Evil 4',
  p_first_release_precision => 'DAY',
  p_genre_ids => array(select id from public.genres where slug in ('shooter', 'adventure') order by slug desc),
  p_platform_ids => array(select id from public.platforms where slug in ('windows', 'ps5', 'ps5')),
  p_relations => '[{"relation": "REMAKE_OF", "direction": "to", "external_id": "974"},
                   {"relation": "REMASTER_OF", "direction": "from", "external_id": "999999"}]',
  p_url => 'https://www.igdb.com/games/resident-evil-4--1',
  p_first_release_on => '2023-03-24',
  p_cover_url => 'https://images.igdb.com/igdb/image/upload/t_cover_big_2x/co6bo0.jpg',
  p_banner_url => 'https://images.igdb.com/igdb/image/upload/t_1080p/ar1xhu.jpg'
);

select is((select created from importado), true, 'cria o jogo');
select ok(
  (select g.owner_user_id is null and g.created_by is null and g.first_release_precision = 'DAY'
     and g.cover_url like 'https://images.igdb.com/%'
   from public.games g where g.id = (select game_id from importado)),
  'jogo de catálogo (owner e autor nulos), com data e capa'
);
select is(
  (select external_id from public.game_external_refs where game_id = (select game_id from importado)),
  '132181', 'referência externa gravada'
);
select results_eq(
  $$ select g.slug, gg.is_primary from public.game_genres gg join public.genres g on g.id = gg.genre_id
     where gg.game_id = (select game_id from importado) order by g.slug $$,
  $$ values ('adventure'::text, false), ('shooter'::text, true) $$,
  'gêneros, com o primeiro informado como principal'
);
select is(
  (select count(*) from public.game_platforms where game_id = (select game_id from importado)),
  2::bigint, 'plataformas sem repetição'
);
select is(
  (select relation_type::text from public.game_relations
   where from_game_id = (select game_id from importado) and to_game_id = '01920000-0000-7000-8000-0000000000c1'),
  'REMAKE_OF', 'remake ligado ao original que já estava no catálogo'
);
select is(
  (select count(*) from public.game_relations
   where from_game_id = (select game_id from importado) or to_game_id = (select game_id from importado)),
  1::bigint, 'relação com jogo fora do catálogo é ignorada'
);

-- Idempotência ------------------------------------------------------------------------------

select results_eq(
  $$ select game_id, created from public.catalog_import_game('IGDB', '132181', 'Outro título', 'UNKNOWN', '{}', '{}', '[]') $$,
  $$ select game_id, false from importado $$,
  'importar de novo devolve o mesmo jogo, sem criar'
);
select is(
  (select count(*) from public.game_external_refs where source = 'IGDB' and external_id = '132181'),
  1::bigint, 'sem duplicar a referência'
);
select is(
  (select title from public.games where id = (select game_id from importado)),
  'Resident Evil 4', 'nem sobrescrever o jogo'
);

-- Importar o original depois liga a relação de volta.
select is(
  (select created from public.catalog_import_game('IGDB', '974', 'Resident Evil 4', 'DAY', '{}', '{}',
     '[{"relation": "REMAKE_OF", "direction": "from", "external_id": "132181"}]')),
  false, 'original já existente é reaproveitado'
);

-- Validação ----------------------------------------------------------------------------------

select throws_ok(
  $$ select * from public.catalog_import_game('IGDB', '1 or 1=1', 'X', 'UNKNOWN', '{}', '{}', '[]') $$,
  '22023', null, 'id externo fora do formato é recusado'
);
select throws_ok(
  $$ select * from public.catalog_import_game('IGDB', '123', 'X', 'UNKNOWN', '{}', '{}',
       '[{"relation": "SEQUEL_OF", "direction": "to", "external_id": "974"}]') $$,
  '22023', null, 'relação fora da lista é recusada'
);
select throws_ok(
  $$ select * from public.catalog_import_game('IGDB', '124', 'X', 'UNKNOWN', '{}', '{}', '{"a": 1}') $$,
  '22023', null, 'relações precisam ser uma lista'
);
select throws_ok(
  $$ select * from public.catalog_import_game('IGDB', '125', 'X', 'UNKNOWN', '{}', '{}', '[]',
       p_cover_url => 'http://inseguro/capa.jpg') $$,
  '23514', null, 'capa só https (CHECK do catálogo)'
);
select is(
  (select count(*) from public.games where title = 'X'),
  0::bigint, 'falha não deixa jogo pela metade'
);

-- Grants ------------------------------------------------------------------------------------

select ok(
  not has_function_privilege('authenticated',
    'public.catalog_import_game(public.external_source, text, text, public.date_precision, uuid[], uuid[], jsonb, text, date, text, text, public.tracking_mode)',
    'EXECUTE')
  and has_function_privilege('service_role',
    'public.catalog_import_game(public.external_source, text, text, public.date_precision, uuid[], uuid[], jsonb, text, date, text, text, public.tracking_mode)',
    'EXECUTE'),
  'só a service role importa'
);

-- Busca: mais relevante primeiro ------------------------------------------------------------

insert into public.games (title) values ('Resident Evil 4: Separate Ways'), ('Resident Evil Village');

set local role authenticated;
set local request.jwt.claims to '{"sub": "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa", "role": "authenticated"}';

select is(
  (select title from public.search_games('resident evil 4') limit 1),
  'Resident Evil 4', 'título exato antes dos parecidos'
);
select ok(
  (select bool_and(s.score >= coalesce(n.score, 0))
   from (select score, row_number() over () as pos from public.search_games('resident evil')) s
   left join (select score, row_number() over () as pos from public.search_games('resident evil')) n
     on n.pos = s.pos + 1),
  'resultados em ordem decrescente de relevância'
);

select * from finish();

rollback;
