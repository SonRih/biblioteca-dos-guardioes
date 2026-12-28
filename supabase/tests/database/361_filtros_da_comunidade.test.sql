-- ADR-115: filtros da Comunidade, sem abrir nada que já não fosse visível.
begin;
select plan(8);

insert into auth.users (id, email) values
  ('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', 'a@teste.local'),
  ('bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb', 'b@teste.local');
insert into public.games (id, title) values
  ('01920000-0000-7000-8000-000000361001', 'Farol Azul'), ('01920000-0000-7000-8000-000000361002', 'Maré');
insert into public.user_games (id, user_id, game_id, status, visibility, review, rating) values
  ('01920000-0000-7000-8000-00000361a001', 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', '01920000-0000-7000-8000-000000361001', 'PLAYING', 'PRIVATE', 'Ótimo', 9),
  ('01920000-0000-7000-8000-00000361a002', 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', '01920000-0000-7000-8000-000000361002', 'PLAYING', 'PRIVATE', 'Fraco', 4);
insert into public.captures (id, user_id, user_game_id, storage_path, mime_type, size_bytes, date_precision, visibility)
select ('01920000-0000-7000-8000-00000361e00' || n)::uuid, 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', ('01920000-0000-7000-8000-00000361a00' || n)::uuid,
       'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa/captures/01920000-0000-7000-8000-00000361e00' || n || '.png', 'image/png', 10, 'UNKNOWN', 'PRIVATE'
from generate_series(1, 2) n;
insert into public.friendships (requester_id, addressee_id, status) values
  ('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb', 'ACCEPTED');

set local role authenticated;
set local request.jwt.claims to '{"sub": "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa", "role": "authenticated"}';
select public.create_post('01920000-0000-7000-8000-00000361f001', 'Oi');
select is((select count(*)::int from public.feed('ME', p_types => array['POST'])), 1, 'só publicações');
select is((select count(*)::int from public.feed('ME', p_types => array['MOMENT'])), 0, 'o tipo que não há vem vazio');
select results_eq($$ select game_title from public.community_captures('ME', p_query => 'farol') $$, $$ values ('Farol Azul'::text) $$, 'capturas por jogo');
select is((select count(*)::int from public.community_captures('ALL', p_user => 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb')), 0, 'capturas por pessoa');
select results_eq($$ select game_title from public.community_reviews('ME', p_min_rating => 8) $$, $$ values ('Farol Azul'::text) $$, 'análises por nota');
select results_eq($$ select game_title from public.community_reviews('ME', p_query => 'MARÉ') $$, $$ values ('Maré'::text) $$, 'análises por jogo');

set local request.jwt.claims to '{"sub": "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb", "role": "authenticated"}';
select is(
  (select count(*)::int from public.community_captures('ALL', p_user => 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa'))
  + (select count(*)::int from public.community_reviews('ALL', p_user => 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa')), 0,
  'pedir a pessoa pelo nome não mostra o que é "Só eu"');
set local role anon;
set local request.jwt.claims to '{"role": "anon"}';
select throws_ok($$ select * from public.feed('ALL', p_types => array['POST']) $$, '42501', null, 'sem conta, não');
select * from finish();
rollback;
