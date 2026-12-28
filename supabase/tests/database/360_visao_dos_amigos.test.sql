-- ADR-114: jogo de agora e última atividade, só o que o amigo deixa ver.
begin;
select plan(6);

insert into auth.users (id, email) values
  ('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', 'a@teste.local'),
  ('bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb', 'b@teste.local'),
  ('cccccccc-cccc-4ccc-8ccc-cccccccccccc', 'c@teste.local');
insert into public.games (id, title) values
  ('01920000-0000-7000-8000-000000360001', 'Aberto'), ('01920000-0000-7000-8000-000000360002', 'Secreto');
insert into public.user_games (id, user_id, game_id, status, visibility, featured_slot) values
  ('01920000-0000-7000-8000-00000360a001', 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', '01920000-0000-7000-8000-000000360001', 'PLAYING', 'FRIENDS', null),
  ('01920000-0000-7000-8000-00000360a002', 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', '01920000-0000-7000-8000-000000360002', 'PLAYING', 'PRIVATE', 1);
update public.user_settings set library_visibility = 'FRIENDS' where user_id = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
insert into public.friendships (requester_id, addressee_id, status) values
  ('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb', 'ACCEPTED');

set local role authenticated;
set local request.jwt.claims to '{"sub": "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa", "role": "authenticated"}';
select public.create_post('01920000-0000-7000-8000-00000360f001', 'Oi');
set local request.jwt.claims to '{"sub": "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb", "role": "authenticated"}';
select is((select game_title from public.friends_overview()), 'Aberto', 'o jogo privado não aparece, nem em destaque');
select isnt((select last_activity_at from public.friends_overview()), null, 'a última atividade visível');
select is((select count(*)::int from public.friends_overview()), 1, 'uma linha por amigo');
set local request.jwt.claims to '{"sub": "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa", "role": "authenticated"}';
select is((select game_title || last_activity_at::text from public.friends_overview()), null, 'quem não mostra nada fica em branco');
set local request.jwt.claims to '{"sub": "cccccccc-cccc-4ccc-8ccc-cccccccccccc", "role": "authenticated"}';
select is((select count(*)::int from public.friends_overview()), 0, 'sem amigos, nada');
set local role anon;
set local request.jwt.claims to '{"role": "anon"}';
select throws_ok($$ select * from public.friends_overview() $$, '42501', null, 'sem conta, não');
select * from finish();
rollback;
