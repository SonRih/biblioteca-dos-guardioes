-- ADR-110: os jogos da franquia, com detalhes e a situação de quem pede.
begin;

select plan(9);

insert into auth.users (id, email) values
  ('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', 'a@teste.local'),
  ('bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb', 'b@teste.local');
insert into public.games (id, title) values
  ('01920000-0000-7000-8000-000000356001', 'Farol'),
  ('01920000-0000-7000-8000-000000356002', 'Farol 2');
insert into public.game_external_refs (game_id, source, external_id) values
  ('01920000-0000-7000-8000-000000356001', 'IGDB', '601'),
  ('01920000-0000-7000-8000-000000356002', 'IGDB', '602');
create function pg_temp.fr() returns uuid language sql security definer as $$ select id from public.franchises where igdb_id = 9 $$;

select throws_ok(
  $$ select public.franchises_apply('[{"game_id": "01920000-0000-7000-8000-000000356001", "franchise": {"igdb_id": 9, "kind": "FRANCHISE", "name": "Farol", "members": [{"igdb_game_id": 601, "title": "Farol", "banner_url": "https://exemplo.com/x.jpg"}]}}]') $$,
  '22023', null, 'banner fora do IGDB é recusado');
select is(public.franchises_apply('[{"game_id": "01920000-0000-7000-8000-000000356001", "franchise": {"igdb_id": 9, "kind": "FRANCHISE", "name": "Farol", "members": [
  {"igdb_game_id": 601, "title": "Farol", "release_year": 2001, "released_on": "2001-05-04"},
  {"igdb_game_id": 602, "title": "Farol 2", "release_year": 2003, "released_on": "2003-02-01", "genre_ids": [31, 12, 9999], "platforms": ["PC", "Xbox"], "developers": ["Estúdio"], "publishers": ["Editora"], "summary": "Uma luz.", "banner_url": "https://images.igdb.com/igdb/image/upload/t_1080p/ar1.jpg"}]}}]'),
  1, 'grava os detalhes');

set local role authenticated;
set local request.jwt.claims to '{"sub": "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa", "role": "authenticated"}';
select public.add_to_library('01920000-0000-7000-8000-00000356a001', '01920000-0000-7000-8000-000000356001');
insert into public.wishlist_items (id, user_id, game_id)
values ('01920000-0000-7000-8000-00000356b001', 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', '01920000-0000-7000-8000-000000356002');

select is(public.franchise_games(pg_temp.fr()) -> 0 ->> 'user_game_id', '01920000-0000-7000-8000-00000356a001', 'o que tenho vem ligado à biblioteca');
select is(public.franchise_games(pg_temp.fr()) -> 1 ->> 'user_game_id', null, 'o que não tenho vem sem ligação');
select is(public.franchise_games(pg_temp.fr()) -> 1 -> 'genres', '["Aventura", "RPG"]'::jsonb, 'gêneros em português; o desconhecido fica de fora');
select is(
  (public.franchise_games(pg_temp.fr()) -> 1) - 'genres' - 'status' - 'user_game_id' - 'own_title' - 'cover_url' - 'completed'
    - 'game_id' - 'hidden' - 'added',
  '{"igdb_game_id": "602", "title": "Farol 2", "release_year": 2003, "released_on": "2003-02-01", "platforms": ["PC", "Xbox"], "developers": ["Estúdio"], "publishers": ["Editora"], "summary": "Uma luz.", "banner_url": "https://images.igdb.com/igdb/image/upload/t_1080p/ar1.jpg", "wished": true}'::jsonb,
  'com os detalhes e o aviso da lista de desejos');

set local request.jwt.claims to '{"sub": "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb", "role": "authenticated"}';
select is(public.franchise_games(pg_temp.fr()) -> 0 ->> 'user_game_id', null, 'outra pessoa não vê a biblioteca de A');
select is(public.franchise_games(pg_temp.fr()) -> 1 ->> 'wished', 'false', 'nem a lista de desejos');
set local role anon;
select throws_ok($$ select public.franchise_games(gen_random_uuid()) $$, '42501', null, 'sem entrar, não lê');

select * from finish();
rollback;
