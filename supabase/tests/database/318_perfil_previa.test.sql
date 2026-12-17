-- Fase 13.1B: estado por seção do perfil e pré-visualização por leitor simulado (ADR-068).
-- A simulação do dono tem de bater com a leitura real de um amigo e de um anônimo, só o dono
-- simula e nunca se vê mais do que a leitura real.

begin;

select plan(26);

insert into auth.users (id, email) values
  ('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', 'a@teste.local'),
  ('bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb', 'b@teste.local'),
  ('cccccccc-cccc-4ccc-8ccc-cccccccccccc', 'c@teste.local'),
  ('dddddddd-dddd-4ddd-8ddd-dddddddddddd', 'd@teste.local'),
  ('eeeeeeee-eeee-4eee-8eee-eeeeeeeeeeee', 'e@teste.local');

insert into public.friendships (requester_id, addressee_id, status) values
  ('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb', 'ACCEPTED');

-- A: biblioteca PÚBLICA, estatísticas só para amigos, wishlist pública, medalhas privadas.
update public.user_settings set library_visibility = 'PUBLIC', wishlist_visibility = 'PUBLIC',
  stats_visibility = 'FRIENDS', achievements_visibility = 'PRIVATE', profile_visibility = 'FRIENDS'
  where user_id = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
-- D: biblioteca fechada. E: aberta aos amigos, mas todos os jogos privados.
update public.user_settings set library_visibility = 'PRIVATE'
  where user_id = 'dddddddd-dddd-4ddd-8ddd-dddddddddddd';
update public.user_settings set library_visibility = 'FRIENDS'
  where user_id = 'eeeeeeee-eeee-4eee-8eee-eeeeeeeeeeee';
insert into public.friendships (requester_id, addressee_id, status) values
  ('eeeeeeee-eeee-4eee-8eee-eeeeeeeeeeee', 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb', 'ACCEPTED');

insert into public.games (id, title) values
  ('01920000-0000-7000-8000-000000006001', 'Publico'),
  ('01920000-0000-7000-8000-000000006002', 'Amigos'),
  ('01920000-0000-7000-8000-000000006003', 'Privado'),
  ('01920000-0000-7000-8000-000000006004', 'DeD'),
  ('01920000-0000-7000-8000-000000006005', 'DeE');

insert into public.user_games (id, user_id, game_id, status, visibility) values
  ('01920000-0000-7000-8000-00000000b001', 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', '01920000-0000-7000-8000-000000006001', 'PLAYING', 'PUBLIC'),
  ('01920000-0000-7000-8000-00000000b002', 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', '01920000-0000-7000-8000-000000006002', 'BACKLOG', 'FRIENDS'),
  ('01920000-0000-7000-8000-00000000b003', 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', '01920000-0000-7000-8000-000000006003', 'BACKLOG', 'PRIVATE'),
  ('01920000-0000-7000-8000-00000000b004', 'dddddddd-dddd-4ddd-8ddd-dddddddddddd', '01920000-0000-7000-8000-000000006004', 'BACKLOG', 'PUBLIC'),
  ('01920000-0000-7000-8000-00000000b005', 'eeeeeeee-eeee-4eee-8eee-eeeeeeeeeeee', '01920000-0000-7000-8000-000000006005', 'BACKLOG', 'PRIVATE');

insert into public.game_completions (id, user_id, user_game_id, completed_on, date_precision, visibility) values
  ('01920000-0000-7000-8000-00000000c001', 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', '01920000-0000-7000-8000-00000000b001', '2025-01-01', 'DAY', 'PUBLIC'),
  ('01920000-0000-7000-8000-00000000c002', 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', '01920000-0000-7000-8000-00000000b002', '2025-02-01', 'DAY', 'PUBLIC'),
  ('01920000-0000-7000-8000-00000000c003', 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', '01920000-0000-7000-8000-00000000b001', '2025-03-01', 'DAY', 'FRIENDS');

insert into public.wishlist_items (id, user_id, game_id, visibility) values
  ('01920000-0000-7000-8000-00000000d001', 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', '01920000-0000-7000-8000-000000006004', 'PUBLIC'),
  ('01920000-0000-7000-8000-00000000d002', 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', '01920000-0000-7000-8000-000000006005', 'PRIVATE');

create temporary table ctx (k text primary key, v jsonb);
grant all on ctx to authenticated, anon;

-- ---------------------------------------------------------------------------
-- A simula "Amigo" e "Visitante"
-- ---------------------------------------------------------------------------
set local role authenticated;
set local request.jwt.claims to '{"sub": "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa", "role": "authenticated"}';
insert into ctx select 'sim_friend', public.public_profile_state('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', 'FRIENDS');
insert into ctx select 'sim_public', public.public_profile_state('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', 'PUBLIC');
insert into ctx select 'sim_friend_data', public.profile_preview_data('FRIENDS');
insert into ctx select 'sim_public_data', public.profile_preview_data('PUBLIC');
insert into ctx select 'own', public.public_profile_state('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa');

select is((select v ->> 'level' from ctx where k = 'own'), '3', 'sem simulação, o dono é nível 3');
select is((select v #>> '{library,visible}' from ctx where k = 'own'), '3', 'o dono vê os 3 jogos');
select is((select v #>> '{library,visible}' from ctx where k = 'sim_friend'), '2', 'simulado como amigo: 2 de 3 (o privado fica de fora)');
select is((select v #>> '{library,has_hidden}' from ctx where k = 'sim_friend'), 'true', 'e a prévia sabe que há jogos restritos');
select is((select v #>> '{library,visible}' from ctx where k = 'sim_public'), '1', 'simulado como visitante: só o público');

-- ---------------------------------------------------------------------------
-- A leitura real de B (amigo) e do anônimo bate com a simulação
-- ---------------------------------------------------------------------------
set local request.jwt.claims to '{"sub": "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb", "role": "authenticated"}';
insert into ctx select 'real_friend', public.public_profile_state('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa');
select is(
  (select v from ctx where k = 'real_friend'), (select v from ctx where k = 'sim_friend'),
  'o estado simulado como amigo é idêntico ao estado real de um amigo'
);
select is(
  (select count(*)::int from public.user_games where user_id = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa'),
  jsonb_array_length((select v -> 'library' from ctx where k = 'sim_friend_data')),
  'a lista simulada tem os mesmos jogos que a RLS entrega ao amigo'
);
select is(
  (select count(*)::int from public.game_completions where user_id = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa'),
  jsonb_array_length((select v -> 'hall' from ctx where k = 'sim_friend_data')),
  'o Zerados simulado bate com a RLS do amigo'
);
select is(
  (select count(*)::int from public.wishlist_items where user_id = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa'),
  jsonb_array_length((select v -> 'wishlist' from ctx where k = 'sim_friend_data')),
  'a wishlist simulada bate com a RLS do amigo'
);

reset role;
set local role anon;
set local request.jwt.claims to '{"role": "anon"}';
insert into ctx select 'real_anon', public.public_profile_state('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa');
select is(
  (select v from ctx where k = 'real_anon'), (select v from ctx where k = 'sim_public'),
  'o estado simulado como visitante é idêntico ao estado real de um anônimo'
);
select is(
  (select count(*)::int from public.user_games where user_id = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa'),
  jsonb_array_length((select v -> 'library' from ctx where k = 'sim_public_data')),
  'a lista simulada como visitante bate com a RLS anônima'
);
select is(
  (select count(*)::int from public.game_completions where user_id = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa'),
  jsonb_array_length((select v -> 'hall' from ctx where k = 'sim_public_data')),
  'o Zerados simulado como visitante bate com a RLS anônima'
);
select is(
  (select count(*)::int from public.wishlist_items where user_id = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa'),
  jsonb_array_length((select v -> 'wishlist' from ctx where k = 'sim_public_data')),
  'a wishlist simulada como visitante bate com a RLS anônima'
);

-- ---------------------------------------------------------------------------
-- Só o dono simula; nunca se vê mais do que a leitura real
-- ---------------------------------------------------------------------------
select throws_ok(
  $q$select public.public_profile_state('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', 'FRIENDS')$q$, '42501', null,
  'um anônimo não simula leitor'
);
select throws_ok($q$select public.profile_preview_data('FRIENDS')$q$, '42501', null, 'anônimo não executa a prévia');

reset role;
set local role authenticated;
set local request.jwt.claims to '{"sub": "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb", "role": "authenticated"}';
select throws_ok(
  $q$select public.public_profile_state('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', 'FRIENDS')$q$, '42501', null,
  'um amigo não simula leitor no perfil de outra pessoa'
);
select is(
  jsonb_array_length(public.profile_preview_data('FRIENDS') -> 'library'), 0,
  'a prévia de B só enxerga os dados do próprio B (nunca os de A)'
);
set local request.jwt.claims to '{"sub": "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa", "role": "authenticated"}';
select throws_ok(
  $q$select public.public_profile_state('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', 'PRIVATE')$q$, '22023', null,
  'não existe simular um nível maior que o de um amigo'
);
select ok(
  not (select v -> 'library' @> '[{"title":"Privado"}]'::jsonb from ctx where k = 'sim_friend_data'),
  'o jogo privado não aparece nem na prévia de amigo'
);

-- ---------------------------------------------------------------------------
-- Estados das seções
-- ---------------------------------------------------------------------------
set local request.jwt.claims to '{"sub": "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb", "role": "authenticated"}';
select is(
  (select public.public_profile_state('dddddddd-dddd-4ddd-8ddd-dddddddddddd') #>> '{library,open}'), 'false',
  'biblioteca fechada: a seção não está aberta'
);
select is(
  (select public.public_profile_state('dddddddd-dddd-4ddd-8ddd-dddddddddddd') #>> '{library,has_hidden}'), 'false',
  'biblioteca fechada: nada é revelado sobre os jogos'
);
select is(
  (select public.public_profile_state('eeeeeeee-eeee-4eee-8eee-eeeeeeeeeeee') #>> '{library,open}'), 'true',
  'aberta aos amigos'
);
select is(
  (select public.public_profile_state('eeeeeeee-eeee-4eee-8eee-eeeeeeeeeeee') #>> '{library,visible}'), '0',
  'mas todos os jogos são restritos: 0 visíveis'
);
select is(
  (select public.public_profile_state('eeeeeeee-eeee-4eee-8eee-eeeeeeeeeeee') #>> '{library,has_hidden}'), 'true',
  '"ainda não compartilhou jogos com amigos" (existem jogos restritos)'
);
select is(
  (select public.public_profile_state('cccccccc-cccc-4ccc-8ccc-cccccccccccc') #>> '{library,has_hidden}'), 'false',
  'sem jogos: vazio de verdade'
);
select is(public.public_profile_state(gen_random_uuid()), null, 'perfil inexistente devolve nulo');

select * from finish();
rollback;
