-- Fase 15.2 (ADR-088): franquias do IGDB, gravadas só pelo servidor e lidas por usuário.

begin;

select plan(11);

insert into auth.users (id, email) values
  ('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', 'a@teste.local'),
  ('bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb', 'b@teste.local');
insert into public.games (id, title) values
  ('01920000-0000-7000-8000-000000338001', 'Dead Rising');
insert into public.game_external_refs (game_id, source, external_id)
values ('01920000-0000-7000-8000-000000338001', 'IGDB', '1001');

set local role authenticated;
set local request.jwt.claims to '{"sub": "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa", "role": "authenticated"}';
select public.add_to_library('01920000-0000-7000-8000-00000338a001', '01920000-0000-7000-8000-000000338001');

select is(
  (select (e ->> 'need_franchise')::boolean from jsonb_array_elements(public.prices_refresh_targets('library') -> 'items') e
    where e ->> 'game_id' = '01920000-0000-7000-8000-000000338001'),
  true, 'jogo com id do IGDB e sem franquia consultada entra na fila');
select is(public.my_franchises(), '[]'::jsonb, 'antes de consultar, nenhuma franquia');
select throws_ok(
  $$ select public.franchises_apply('[{"game_id": "01920000-0000-7000-8000-000000338001", "franchise": null}]') $$,
  '42501', null, 'o cliente não grava franquias');

reset role;

select throws_ok(
  $$ select public.franchises_apply('[{"game_id": "01920000-0000-7000-8000-000000338001", "franchise": {"igdb_id": 7, "kind": "FRANCHISE", "name": "Dead Rising", "members": [{"igdb_game_id": 1001, "title": "Dead Rising", "cover_url": "https://exemplo.com/x.jpg"}]}}]') $$,
  '22023', null, 'capa fora do IGDB é recusada');

select is(
  public.franchises_apply('[{"game_id": "01920000-0000-7000-8000-000000338001", "franchise": {"igdb_id": 7, "kind": "FRANCHISE", "name": "Dead Rising", "slug": "dead-rising", "members": [{"igdb_game_id": 1001, "title": "Dead Rising", "release_year": 2006, "cover_url": "https://images.igdb.com/igdb/image/upload/t_cover_big_2x/co1.jpg"}, {"igdb_game_id": 1002, "title": "Dead Rising 2", "release_year": 2010}]}}]'),
  1, 'servidor grava a franquia e a lista de jogos');
select is((select count(*)::int from public.franchise_members), 2, 'dois jogos na franquia');

set local role authenticated;
set local request.jwt.claims to '{"sub": "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa", "role": "authenticated"}';

select is(
  (select (e ->> 'need_franchise')::boolean from jsonb_array_elements(public.prices_refresh_targets('library') -> 'items') e
    where e ->> 'game_id' = '01920000-0000-7000-8000-000000338001'),
  false, 'consultada, a franquia não pede nova consulta');
select is(jsonb_array_length(public.my_franchises() -> 0 -> 'members'), 2, 'a franquia lista todos os jogos');
select is(
  (select e ->> 'user_game_id' from jsonb_array_elements(public.my_franchises() -> 0 -> 'members') e
    where e ->> 'title' = 'Dead Rising'),
  '01920000-0000-7000-8000-00000338a001', 'o jogo que o usuário tem vem ligado à biblioteca');

select public.save_completion('01920000-0000-7000-8000-00000338c001', '01920000-0000-7000-8000-00000338a001',
  'DAY', '2026-03-10');
select is(
  (select (e ->> 'completed')::boolean from jsonb_array_elements(public.my_franchises() -> 0 -> 'members') e
    where e ->> 'title' = 'Dead Rising'),
  true, 'zerado aparece como concluído');

set local request.jwt.claims to '{"sub": "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb", "role": "authenticated"}';
select is(public.my_franchises(), '[]'::jsonb, 'quem não tem jogo da franquia não a vê');

select * from finish();
rollback;
