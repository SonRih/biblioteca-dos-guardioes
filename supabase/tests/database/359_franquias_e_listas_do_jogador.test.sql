-- ADR-113: ajustes de franquia de cada pessoa e jogos que ela não tem numa lista.
begin;
select plan(27);

insert into auth.users (id, email) values
  ('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', 'a@teste.local'),
  ('bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb', 'b@teste.local');
insert into public.games (id, title) values
  ('01920000-0000-7000-8000-000000359001', 'Farol'),
  ('01920000-0000-7000-8000-000000359002', 'Farol 2'),
  ('01920000-0000-7000-8000-000000359003', 'Farol VR'),
  ('01920000-0000-7000-8000-000000359004', 'Maré'),
  ('01920000-0000-7000-8000-000000359005', 'Outro');
insert into public.games (id, title, owner_user_id) values
  ('01920000-0000-7000-8000-000000359006', 'Manual de B', 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb');
insert into public.game_external_refs (game_id, source, external_id)
select ('01920000-0000-7000-8000-00000035900' || n)::uuid, 'IGDB', (900 + n)::text from generate_series(1, 5) n;
create function pg_temp.fr(p_id bigint default 9) returns uuid language sql security definer as $$ select id from public.franchises where igdb_id = p_id $$;
create function pg_temp.lista() returns text language sql as $$
  select string_agg(m ->> 'title', ',' order by m ->> 'title') from jsonb_array_elements(public.my_franchises()) f, jsonb_array_elements(f -> 'members') m
  where f ->> 'id' = pg_temp.fr()::text $$;
create function pg_temp.jogo(p_title text) returns jsonb language sql as $$
  select g from jsonb_array_elements(public.franchise_games(pg_temp.fr())) g where g ->> 'title' = p_title $$;

-- A busca pôs "Farol 2" em outra franquia, mas ele está na lista de Farol.
select public.franchises_apply('[
  {"game_id": "01920000-0000-7000-8000-000000359001", "franchise": {"igdb_id": 9, "kind": "FRANCHISE", "name": "Farol", "members": [
    {"igdb_game_id": 901, "title": "Farol", "release_year": 2001}, {"igdb_game_id": 902, "title": "Farol 2", "release_year": 2003},
    {"igdb_game_id": 903, "title": "Farol VR", "release_year": 2005}]}},
  {"game_id": "01920000-0000-7000-8000-000000359002", "franchise": {"igdb_id": 10, "kind": "COLLECTION", "name": "Farol Origens", "members": [
    {"igdb_game_id": 902, "title": "Farol 2", "release_year": 2003}]}}]');

set local role authenticated;
set local request.jwt.claims to '{"sub": "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa", "role": "authenticated"}';
select public.add_to_library('01920000-0000-7000-8000-00000359a001', '01920000-0000-7000-8000-000000359001');
select public.add_to_library('01920000-0000-7000-8000-00000359a002', '01920000-0000-7000-8000-000000359002');

select is(pg_temp.jogo('Farol 2') ->> 'user_game_id', '01920000-0000-7000-8000-00000359a002',
  'jogo que tenho nunca aparece como "não tenho", mesmo posto em outra franquia');
select is(pg_temp.lista(), 'Farol,Farol 2,Farol VR', 'automático: a lista do IGDB');

select lives_ok($$ select public.set_franchise_game(pg_temp.fr(), false, 903) $$, 'tira o VR');
select is(pg_temp.lista(), 'Farol,Farol 2', 'e ele deixa de contar');
select is(pg_temp.jogo('Farol VR') ->> 'hidden', 'true', 'mas continua à mão para voltar');
select is((select f ->> 'edited' from jsonb_array_elements(public.my_franchises()) f where f ->> 'id' = pg_temp.fr()::text), 'true', 'a franquia diz que foi ajustada');
select lives_ok($$ select public.set_franchise_game(pg_temp.fr(), false, 903) $$, 'tirar de novo não falha');
select lives_ok($$ select public.set_franchise_game(pg_temp.fr(), true, 903) $$, 'devolve o VR');
select is(pg_temp.lista(), 'Farol,Farol 2,Farol VR', 'como antes');

select lives_ok($$ select public.set_franchise_game(pg_temp.fr(), true, null, '01920000-0000-7000-8000-000000359004') $$, 'põe um jogo que não tem');
select is(pg_temp.jogo('Maré') ->> 'added', 'true', 'marcado como posto pela pessoa');
select is(pg_temp.jogo('Maré') ->> 'user_game_id', null, 'sem fingir que ela tem');
select public.add_to_library('01920000-0000-7000-8000-00000359a004', '01920000-0000-7000-8000-000000359004');
select is(pg_temp.jogo('Maré') ->> 'user_game_id', '01920000-0000-7000-8000-00000359a004', 'depois de adicionar, conta como dela');
select throws_ok($$ select public.set_franchise_game(pg_temp.fr(), true, null, '01920000-0000-7000-8000-000000359006') $$,
  'P0002', null, 'jogo manual de outra pessoa não entra');

select public.set_franchise_game(pg_temp.fr(), false, 901);
select public.set_franchise_game(pg_temp.fr(), false, 902);
select public.set_franchise_game(pg_temp.fr(), false, 903);
select public.set_franchise_game(pg_temp.fr(), false, 904, '01920000-0000-7000-8000-000000359004');
select is(pg_temp.lista(), null, 'dá para tirar tudo');
select is((select count(*)::int from jsonb_array_elements(public.my_franchises()) f where f ->> 'id' = pg_temp.fr()::text), 1, 'e a franquia continua lá para voltar atrás');
select lives_ok($$ select public.reset_franchise(pg_temp.fr()) $$, 'volta ao automático');
select is(pg_temp.lista(), 'Farol,Farol 2,Farol VR', 'sem nenhum ajuste');

-- Listas.
insert into public.collections (id, user_id, name) values ('01920000-0000-7000-8000-00000359c001', 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', 'Universo');
select lives_ok($$ insert into public.collection_wanted (collection_id, game_id) values
  ('01920000-0000-7000-8000-00000359c001', '01920000-0000-7000-8000-000000359005') $$, 'lista aceita jogo que não tenho');
select throws_ok($$ insert into public.collection_wanted (collection_id, game_id) values
  ('01920000-0000-7000-8000-00000359c001', '01920000-0000-7000-8000-000000359001') $$, '42501', null, 'o que já tenho entra pelo caminho normal');
select public.add_to_library('01920000-0000-7000-8000-00000359a005', '01920000-0000-7000-8000-000000359005');
select is((select count(*)::int from public.collection_wanted), 0, 'ao adicionar, deixa de ser "não tenho"');
select is((select count(*)::int from public.collection_games where user_game_id = '01920000-0000-7000-8000-00000359a005' and deleted_at is null), 1, 'e entra na lista sozinho');

set local request.jwt.claims to '{"sub": "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb", "role": "authenticated"}';
select throws_ok($$ insert into public.collection_wanted (collection_id, game_id) values
  ('01920000-0000-7000-8000-00000359c001', '01920000-0000-7000-8000-000000359003') $$, '42501', null, 'lista de outra pessoa, não');
select is((select count(*)::int from public.franchise_edits) + (select count(*)::int from public.collection_wanted), 0, 'nem vê os ajustes dela');
select throws_ok($$ insert into public.franchise_edits (user_id, franchise_id, action, igdb_game_id)
  values ('bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb', pg_temp.fr(), 'HIDDEN', 901) $$, '42501', null, 'ajuste é só por RPC');
reset role;
set local role anon;
set local request.jwt.claims to '{"role": "anon"}';
select throws_ok($$ select public.set_franchise_game(gen_random_uuid(), false, 1) $$, '42501', null, 'sem conta, não');
select throws_ok($$ select public.my_franchises() $$, '42501', null, 'nem lê');

select * from finish();
rollback;
