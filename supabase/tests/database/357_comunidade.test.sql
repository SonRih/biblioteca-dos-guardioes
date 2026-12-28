-- ADR-111: publicações (círculo do feed, privacidade do jogo e da captura, limite, dono) e galerias.
begin;
select plan(27);

insert into auth.users (id, email) values
  ('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', 'a@teste.local'),
  ('bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb', 'b@teste.local'),
  ('cccccccc-cccc-4ccc-8ccc-cccccccccccc', 'c@teste.local');
insert into public.games (id, title) values
  ('01920000-0000-7000-8000-0000000007c1', 'Jogo Aberto'),
  ('01920000-0000-7000-8000-0000000007c2', 'Jogo Secreto');
insert into public.user_games (id, user_id, game_id, status, visibility, review, rating) values
  ('01920000-0000-7000-8000-00000007a001', 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',
   '01920000-0000-7000-8000-0000000007c1', 'PLAYING', 'FRIENDS', 'Muito bom.', 9),
  ('01920000-0000-7000-8000-00000007a002', 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',
   '01920000-0000-7000-8000-0000000007c2', 'PLAYING', 'PRIVATE', 'Só para mim.', 5);
update public.user_settings set library_visibility = 'FRIENDS'
where user_id = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
insert into public.friendships (requester_id, addressee_id, status) values
  ('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb', 'ACCEPTED');
insert into public.captures (id, user_id, user_game_id, storage_path, mime_type, size_bytes, date_precision, visibility)
select ('01920000-0000-7000-8000-00000007e00' || n)::uuid, 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',
       ('01920000-0000-7000-8000-00000007a00' || case when n = 3 then 2 else 1 end)::uuid,
       'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa/captures/01920000-0000-7000-8000-00000007e00' || n || '.png',
       'image/png', 10, 'UNKNOWN', case when n = 3 then 'PUBLIC' else 'PRIVATE' end::public.visibility
from generate_series(1, 3) n;
delete from public.activities;
create temp table xp_antes as select count(*) as n from public.xp_events;
grant select on xp_antes to authenticated;

set local role authenticated;
set local request.jwt.claims to '{"sub": "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa", "role": "authenticated"}';

select throws_ok($$ insert into public.posts (id, user_id, body) values ('01920000-0000-7000-8000-00000007f009',
  'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', 'direto') $$, '42501', null, 'publicar é só por RPC');
select throws_ok($$ select public.create_post('01920000-0000-7000-8000-00000007f009', '   ') $$, '22023', null, 'texto vazio é recusado');
select lives_ok($$ select public.create_post('01920000-0000-7000-8000-00000007f001', 'Só texto') $$, 'publica só texto');
select lives_ok($$ select public.create_post('01920000-0000-7000-8000-00000007f001', 'Só texto') $$, 'reenviar não falha');
select is((select count(*)::integer from public.feed('ME') where type = 'POST'), 1, 'nem duplica');
select lives_ok($$ select public.create_post('01920000-0000-7000-8000-00000007f002', 'Olha a foto', null,
  '01920000-0000-7000-8000-00000007e001') $$, 'publica com captura');
select is((select visibility::text from public.captures where id = '01920000-0000-7000-8000-00000007e001'), 'FRIENDS',
  'publicar a captura mostra ela aos amigos');
select is((select visibility::text from public.captures where id = '01920000-0000-7000-8000-00000007e002'), 'PRIVATE',
  'as outras continuam como estavam');
select lives_ok($$ select public.create_post('01920000-0000-7000-8000-00000007f003', 'Jogo secreto',
  '01920000-0000-7000-8000-00000007a002', '01920000-0000-7000-8000-00000007e003') $$, 'publica com jogo privado');
select is((select friends_see from public.feed('ME') where body = 'Jogo secreto'), false, 'o dono é avisado que o jogo não aparece');
select is((select friends_see from public.feed('ME') where body = 'Olha a foto'), true, 'e que a foto aparece');
select throws_ok($$ select public.create_post('01920000-0000-7000-8000-00000007f004', 'x', null,
  '01920000-0000-7000-8000-00000007e009') $$, 'P0002', null, 'captura que não existe');
select ok(not (public.my_feed_preferences() -> 'types') ? 'POST', 'publicação não é uma preferência');
select is((select count(*) from public.xp_events), (select n from xp_antes), 'publicar não gera XP');
select is((select count(*)::integer from public.community_reviews('ME')), 2, 'o dono vê as próprias análises');

set local request.jwt.claims to '{"sub": "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb", "role": "authenticated"}';
select results_eq(
  $$ select body, game_title, image_path is not null from public.feed('FRIENDS') where type = 'POST' order by body $$,
  $$ values ('Jogo secreto'::text, null::text, false), ('Olha a foto', 'Jogo Aberto', true), ('Só texto', null, false) $$,
  'o amigo vê as três; do jogo privado, só o texto'
);
select lives_ok($$ select public.add_comment((select activity_id from public.feed('FRIENDS') where body = 'Só texto'), 'Boa!') $$,
  'o amigo comenta');
select is((select last_comment ->> 'body' from public.feed('FRIENDS') where body = 'Só texto'), 'Boa!', 'o último comentário vem no cartão');
select results_eq($$ select game_title, review from public.community_reviews('ALL') $$,
  $$ values ('Jogo Aberto'::text, 'Muito bom.'::text) $$, 'análise de jogo privado não aparece');
select is((select count(*)::integer from public.community_captures('ALL')), 1, 'na galeria, só a captura liberada');
select results_eq($$ select game_title from public.friends_playing() $$, $$ values ('Jogo Aberto'::text) $$, 'jogando agora: só o visível');
select throws_ok($$ select public.delete_post('01920000-0000-7000-8000-00000007f001') $$, 'P0002', null, 'o amigo não apaga');

set local request.jwt.claims to '{"sub": "cccccccc-cccc-4ccc-8ccc-cccccccccccc", "role": "authenticated"}';
select is((select count(*)::integer from public.posts) + (select count(*)::integer from public.feed('ALL'))
  + (select count(*)::integer from public.community_captures('ALL')) + (select count(*)::integer from public.friends_playing()),
  0, 'o estranho não vê nada');
select throws_ok($$ select public.create_post('01920000-0000-7000-8000-00000007f005', 'x',
  '01920000-0000-7000-8000-00000007a001') $$, 'P0002', null, 'não publica com o jogo de outra pessoa');

set local request.jwt.claims to '{"sub": "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa", "role": "authenticated"}';
select lives_ok($$ select public.delete_post('01920000-0000-7000-8000-00000007f001') $$, 'o autor apaga');
select is((select count(*)::integer from public.activities where source_id = '01920000-0000-7000-8000-00000007f001'), 0,
  'a atividade e os comentários saem junto');

reset role;
set local role anon;
set local request.jwt.claims to '{"role": "anon"}';
select throws_ok($$ select * from public.feed('ALL') $$, '42501', null, 'sem conta não há feed');

select * from finish();
rollback;
