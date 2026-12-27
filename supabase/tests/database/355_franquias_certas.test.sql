-- ADR-109: edição ocupa o lugar do original e franquias têm fila própria.
begin;

select plan(13);

insert into auth.users (id, email) values
  ('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', 'a@teste.local'),
  ('bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb', 'b@teste.local');
insert into public.games (id, title, cover_url, first_release_on, first_release_precision) values
  ('01920000-0000-7000-8000-000000355001', 'Batman: Arkham City', null, null, 'UNKNOWN'),
  ('01920000-0000-7000-8000-000000355002', 'Batman: Arkham City - Game of the Year Edition', null, null, 'UNKNOWN'),
  ('01920000-0000-7000-8000-000000355003', 'Batman: Arkham Fora da Lista', 'https://images.igdb.com/igdb/image/upload/t_cover_big_2x/co9.jpg', '2014-01-01', 'YEAR');
insert into public.game_external_refs (game_id, source, external_id) values
  ('01920000-0000-7000-8000-000000355001', 'IGDB', '501'),
  ('01920000-0000-7000-8000-000000355002', 'IGDB', '502'),
  ('01920000-0000-7000-8000-000000355003', 'IGDB', '503');

set local role authenticated;
set local request.jwt.claims to '{"sub": "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa", "role": "authenticated"}';
select public.add_to_library('01920000-0000-7000-8000-00000355a001', '01920000-0000-7000-8000-000000355001');
select public.add_to_library('01920000-0000-7000-8000-00000355a002', '01920000-0000-7000-8000-000000355002');
select public.add_to_library('01920000-0000-7000-8000-00000355a003', '01920000-0000-7000-8000-000000355003');

select is(public.franchise_refresh_targets() ->> 'remaining', '3', 'os três entram na fila');
select is(jsonb_array_length(public.franchise_refresh_targets(2) -> 'items'), 2, 'em lotes do tamanho pedido');
select is(
  (select bool_or(e ? 'need_franchise') from jsonb_array_elements(public.prices_refresh_targets('library') -> 'items') e),
  false, 'a fila de preços não cuida mais de franquia');
reset role;

select is(public.franchises_apply('[
  {"game_id": "01920000-0000-7000-8000-000000355001", "franchise": {"igdb_id": 9, "kind": "COLLECTION", "name": "Batman: Arkham", "members": [
    {"igdb_game_id": 500, "title": "Batman: Arkham Asylum", "release_year": 2009},
    {"igdb_game_id": 501, "title": "Batman: Arkham City", "release_year": 2011}]}},
  {"game_id": "01920000-0000-7000-8000-000000355002", "franchise": {"igdb_id": 9, "kind": "COLLECTION", "name": "Batman: Arkham", "base_igdb_id": 501}},
  {"game_id": "01920000-0000-7000-8000-000000355003", "franchise": {"igdb_id": 9, "kind": "COLLECTION", "name": "Batman: Arkham", "base_igdb_id": null}}]'),
  3, 'grava a edição com o jogo que ela representa');
select throws_ok(
  $$ select public.franchises_apply('[{"game_id": "01920000-0000-7000-8000-000000355002", "franchise": {"igdb_id": 9, "kind": "COLLECTION", "name": "X", "base_igdb_id": "abc"}}]') $$,
  '22023', null, 'jogo original inválido é recusado');

set local role authenticated;
set local request.jwt.claims to '{"sub": "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa", "role": "authenticated"}';
select public.save_completion('01920000-0000-7000-8000-00000355c001', '01920000-0000-7000-8000-00000355a002', 'DAY', '2026-03-10');

select is(public.franchise_refresh_targets() ->> 'remaining', '0', 'consultados, saem da fila');
select is(
  (select string_agg(m ->> 'title', '; ') from jsonb_array_elements(public.my_franchises() -> 0 -> 'members') m),
  'Batman: Arkham Asylum; Batman: Arkham City; Batman: Arkham Fora da Lista',
  'jogo e edição contam uma vez');
select is(
  (select m ->> 'user_game_id' from jsonb_array_elements(public.my_franchises() -> 0 -> 'members') m where m ->> 'igdb_game_id' = '501'),
  '01920000-0000-7000-8000-00000355a002', 'a edição zerada tem preferência');
select is(
  (select m ->> 'completed' from jsonb_array_elements(public.my_franchises() -> 0 -> 'members') m where m ->> 'igdb_game_id' = '501'),
  'true', 'zerar a edição é zerar o jogo');
select is(
  (select concat_ws(' ', m ->> 'release_year', (m ->> 'cover_url') is not null) from jsonb_array_elements(public.my_franchises() -> 0 -> 'members') m where m ->> 'igdb_game_id' = '503'),
  '2014 t', 'o que está fora da lista vem com ano e capa do catálogo');

set local request.jwt.claims to '{"sub": "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb", "role": "authenticated"}';
select is(public.franchise_refresh_targets() ->> 'remaining', '0', 'a fila é só da própria biblioteca');
set local role anon;
select throws_ok($$ select public.franchise_refresh_targets() $$, '42501', null, 'sem entrar, não há fila');

reset role;
select is(public.consume_catalog_quota('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', 'franchises', 30, 3600), true, 'a busca de franquias tem cota própria');

select * from finish();
rollback;
