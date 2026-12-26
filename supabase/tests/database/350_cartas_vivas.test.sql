-- ADR-102: envelopes e cartas no perfil.
begin;

select plan(21);

insert into auth.users (id, email) values
  ('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', 'a@teste.local'),
  ('bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb', 'b@teste.local');
insert into public.games (id, title)
select ('01920000-0000-7000-8000-0000000350c' || n)::uuid, 'Jogo ' || n from generate_series(1, 5) n;
insert into public.user_games (id, user_id, game_id, status, visibility, rating)
select ('01920000-0000-7000-8000-0000000350a' || n)::uuid, 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',
  ('01920000-0000-7000-8000-0000000350c' || n)::uuid, 'PLAYING',
  (case when n = 2 then 'PRIVATE' else 'PUBLIC' end)::public.visibility, 9
from generate_series(1, 5) n;
insert into public.user_games (id, user_id, game_id, status, visibility)
values ('01920000-0000-7000-8000-0000000350b1', 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb', '01920000-0000-7000-8000-0000000350c1', 'PLAYING', 'PUBLIC');
-- O jogo 1 tem duas conclusões, uma delas privada; o 5 não foi zerado.
insert into public.game_completions (id, user_id, user_game_id, completed_on, date_precision, mode, visibility, server_seq) values
  ('01920000-0000-7000-8000-0000000350d1', 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', '01920000-0000-7000-8000-0000000350a1', '2024-01-01', 'DAY', 'SOLO', 'PUBLIC', 0),
  ('01920000-0000-7000-8000-0000000350d2', 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', '01920000-0000-7000-8000-0000000350a1', '2025-01-01', 'DAY', 'COOP_LOCAL', 'PRIVATE', 0),
  ('01920000-0000-7000-8000-0000000350d3', 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', '01920000-0000-7000-8000-0000000350a2', '2025-01-01', 'DAY', 'SOLO', 'PUBLIC', 0),
  ('01920000-0000-7000-8000-0000000350d4', 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', '01920000-0000-7000-8000-0000000350a3', '2025-01-01', 'DAY', 'SOLO', 'PUBLIC', 0),
  ('01920000-0000-7000-8000-0000000350d5', 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', '01920000-0000-7000-8000-0000000350a4', '2025-01-01', 'DAY', 'SOLO', 'PUBLIC', 0);
update public.user_settings set library_visibility = 'PUBLIC' where user_id = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';

create function pg_temp.ug(n integer) returns uuid language sql as
  $$ select ('01920000-0000-7000-8000-0000000350a' || n)::uuid $$;
create function pg_temp.titulos(j jsonb) returns text language sql as
  $$ select coalesce(string_agg(x ->> 'title', ',' order by o), '') from jsonb_array_elements(j) with ordinality e (x, o) $$;

set local role authenticated;
set local request.jwt.claims to '{"sub": "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa", "role": "authenticated"}';

-- 1. Abrir cartas --------------------------------------------------------------------------------------------
select is(jsonb_array_length(public.my_card_state() -> 'seen'), 0, 'nenhuma carta aberta ainda');
select lives_ok($$ select public.mark_cards_seen(array[pg_temp.ug(1), '01920000-0000-7000-8000-0000000350b1']::uuid[]) $$, 'abre a carta');
select is(jsonb_array_length(public.my_card_state() -> 'seen'), 1, 'o jogo de outra pessoa é ignorado');
select lives_ok($$ select public.mark_cards_seen(array[pg_temp.ug(1)]) $$, 'abrir de novo é seguro');
select throws_ok($$ insert into public.card_views (user_id, user_game_id) values ('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', pg_temp.ug(3)) $$,
  '42501', null, 'sem escrita direta');

-- 2. Escolher as três ----------------------------------------------------------------------------------------
select lives_ok($$ select public.set_card_showcase(array[pg_temp.ug(3), pg_temp.ug(1), pg_temp.ug(2)]) $$, 'três cartas');
select throws_ok($$ select public.set_card_showcase(array[pg_temp.ug(1), pg_temp.ug(2), pg_temp.ug(3), pg_temp.ug(4)]) $$, '22023', null, 'quatro não');
select throws_ok($$ select public.set_card_showcase(array[pg_temp.ug(1), pg_temp.ug(1)]) $$, '22023', null, 'repetida não');
select throws_ok($$ select public.set_card_showcase(array[pg_temp.ug(5)]) $$, '42501', null, 'jogo não zerado não tem carta');
select throws_ok($$ select public.set_card_showcase(array['01920000-0000-7000-8000-0000000350b1'::uuid]) $$, '42501', null, 'jogo de outra pessoa não');
select is(pg_temp.titulos(public.public_card_showcase('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa')), 'Jogo 3,Jogo 1,Jogo 2', 'o dono vê as três, na ordem');
select is(pg_temp.titulos(public.public_card_showcase('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', 'FRIENDS')), 'Jogo 3,Jogo 1', 'simulando um amigo, sem o jogo privado');

-- 3. Quem olha de fora ---------------------------------------------------------------------------------------
set local request.jwt.claims to '{"sub": "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb", "role": "authenticated"}';
select is((select count(*)::int from public.card_showcase) + (select count(*)::int from public.card_views), 0, 'as tabelas são só do dono');
select is(jsonb_array_length(public.my_card_state() -> 'showcase'), 0, 'o estado também');
select throws_ok($$ select public.public_card_showcase('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', 'FRIENDS') $$, '42501', null, 'só o dono simula');
set local role anon;
set local request.jwt.claims to '{"role": "anon"}';
select is(pg_temp.titulos(public.public_card_showcase('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa')), 'Jogo 3,Jogo 1', 'visitante vê as públicas');
select is(jsonb_array_length(public.public_card_showcase('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa') #> '{1,completions}'), 1, 'a conclusão privada não conta para ele');
select throws_ok($$ select public.my_card_state() $$, '42501', null, 'visitante não tem cartas');
select throws_ok($$ select public.set_card_showcase('{}') $$, '42501', null, 'nem escolhe');

reset role;
update public.user_settings set library_visibility = 'PRIVATE' where user_id = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
set local role anon;
select is(public.public_card_showcase('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa')::text, '[]', 'biblioteca privada: nenhuma carta');
reset role;
delete from public.user_games where id = pg_temp.ug(3);
select is((select count(*)::int from public.card_showcase), 2, 'jogo apagado leva a carta do perfil junto');

select * from finish();
rollback;
