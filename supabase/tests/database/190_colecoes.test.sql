-- Fase 7A: listas pessoais (collections, collection_games) — ADR-047.

begin;

select plan(26);

insert into auth.users (id, email) values
  ('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', 'a@teste.local'),
  ('bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb', 'b@teste.local');

insert into public.games (id, title) values
  ('01920000-0000-7000-8000-0000000003c1', 'Jogo Público'),
  ('01920000-0000-7000-8000-0000000003c2', 'Jogo Privado'),
  ('01920000-0000-7000-8000-0000000003c3', 'Jogo de B');

set local role authenticated;
set local request.jwt.claims to '{"sub": "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa", "role": "authenticated"}';

insert into public.user_games (id, game_id, status, visibility) values
  ('01920000-0000-7000-8000-00000003a001', '01920000-0000-7000-8000-0000000003c1', 'BACKLOG', 'PUBLIC'),
  ('01920000-0000-7000-8000-00000003a002', '01920000-0000-7000-8000-0000000003c2', 'PLAYING', 'PRIVATE');

insert into public.collections (id, name) values
  ('01920000-0000-7000-8000-00000003e001', '  No radar  ');

select is(
  (select name || '|' || visibility from public.collections where id = '01920000-0000-7000-8000-00000003e001'),
  'No radar|PRIVATE',
  'nome aparado; visibilidade padrão = padrão dos jogos do usuário (PRIVATE)'
);

select is(
  public.add_to_collection('01920000-0000-7000-8000-00000003f001', '01920000-0000-7000-8000-00000003e001',
    '01920000-0000-7000-8000-00000003a001'),
  '01920000-0000-7000-8000-00000003f001'::uuid,
  'adiciona o primeiro jogo'
);
select is(
  public.add_to_collection('01920000-0000-7000-8000-00000003f009', '01920000-0000-7000-8000-00000003e001',
    '01920000-0000-7000-8000-00000003a001'),
  '01920000-0000-7000-8000-00000003f001'::uuid,
  'adicionar de novo é idempotente (devolve a entrada existente)'
);
select public.add_to_collection('01920000-0000-7000-8000-00000003f002', '01920000-0000-7000-8000-00000003e001',
  '01920000-0000-7000-8000-00000003a002');

select results_eq(
  $$ select user_game_id from public.collection_games
     where collection_id = '01920000-0000-7000-8000-00000003e001' and deleted_at is null order by position $$,
  $$ values ('01920000-0000-7000-8000-00000003a001'::uuid), ('01920000-0000-7000-8000-00000003a002'::uuid) $$,
  'novos jogos entram no fim'
);

select lives_ok(
  $$ select public.reorder_collection('01920000-0000-7000-8000-00000003e001',
       array['01920000-0000-7000-8000-00000003a002', '01920000-0000-7000-8000-00000003a001']::uuid[]) $$,
  'reordena'
);
select results_eq(
  $$ select user_game_id from public.collection_games
     where collection_id = '01920000-0000-7000-8000-00000003e001' and deleted_at is null order by position $$,
  $$ values ('01920000-0000-7000-8000-00000003a002'::uuid), ('01920000-0000-7000-8000-00000003a001'::uuid) $$,
  'a nova ordem vale'
);
select throws_ok(
  $$ select public.reorder_collection('01920000-0000-7000-8000-00000003e001',
       array['01920000-0000-7000-8000-00000003a002']::uuid[]) $$,
  '22023', null, 'ordem incompleta é recusada'
);

select is(
  (select status::text from public.user_games where id = '01920000-0000-7000-8000-00000003a001'),
  'BACKLOG',
  'listas não mudam status (ADR-012)'
);

select throws_ok(
  $$ delete from public.collections where id = '01920000-0000-7000-8000-00000003e001' $$,
  '42501', null, 'cliente não apaga direto (só pela lixeira)'
);
select throws_ok(
  $$ update public.collection_games set deleted_at = now() where collection_id = '01920000-0000-7000-8000-00000003e001' $$,
  '42501', null, 'cliente não marca a lixeira direto'
);

-- B ------------------------------------------------------------------------------------------------------

reset role;
set local role authenticated;
set local request.jwt.claims to '{"sub": "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb", "role": "authenticated"}';

insert into public.user_games (id, game_id, status) values
  ('01920000-0000-7000-8000-00000003b001', '01920000-0000-7000-8000-0000000003c3', 'BACKLOG');
insert into public.collections (id, name) values ('01920000-0000-7000-8000-00000003e101', 'Lista de B');

select is_empty(
  $$ select 1 from public.collections where user_id = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa' $$,
  'B não vê a lista privada de A'
);
select throws_ok(
  $$ insert into public.collection_games (id, user_id, collection_id, user_game_id)
     values ('01920000-0000-7000-8000-00000003f101', 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb',
             '01920000-0000-7000-8000-00000003e001', '01920000-0000-7000-8000-00000003b001') $$,
  '23503', null, 'B não pendura jogo na lista de A (IDOR)'
);
select throws_ok(
  $$ select public.add_to_collection('01920000-0000-7000-8000-00000003f102',
       '01920000-0000-7000-8000-00000003e101', '01920000-0000-7000-8000-00000003a001') $$,
  '23503', null, 'B não põe o jogo de A na própria lista (IDOR)'
);
select throws_ok(
  $$ select public.trash_collection('01920000-0000-7000-8000-00000003e001') $$,
  'P0002', null, 'B não manda a lista de A para a lixeira'
);
select is(
  public.remove_from_collection('01920000-0000-7000-8000-00000003e001', '01920000-0000-7000-8000-00000003a001'),
  null, 'B não tira jogo da lista de A (nada acontece)'
);
select throws_ok(
  $$ update public.collections set cover_user_game_id = '01920000-0000-7000-8000-00000003a001'
     where id = '01920000-0000-7000-8000-00000003e101' $$,
  '23503', null, 'capa precisa ser um jogo do próprio usuário'
);

-- Visibilidade para anônimos ----------------------------------------------------------------------------

reset role;
update public.collections set visibility = 'PUBLIC' where id = '01920000-0000-7000-8000-00000003e001';
set local role anon;
set local request.jwt.claims to '{"role": "anon"}';
select is_empty(
  $$ select 1 from public.collections where id = '01920000-0000-7000-8000-00000003e001' $$,
  'lista pública com biblioteca privada: anônimo não vê (a mais restritiva)'
);

reset role;
update public.user_settings set library_visibility = 'PUBLIC' where user_id = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
set local role anon;
set local request.jwt.claims to '{"role": "anon"}';
select is(
  (select count(*)::int from public.collections where id = '01920000-0000-7000-8000-00000003e001'), 1,
  'lista e biblioteca públicas: anônimo vê a lista'
);
select results_eq(
  $$ select user_game_id from public.collection_games where collection_id = '01920000-0000-7000-8000-00000003e001' $$,
  $$ values ('01920000-0000-7000-8000-00000003a001'::uuid) $$,
  'e só os jogos públicos dela'
);
select throws_ok(
  $$ select public.add_to_collection('01920000-0000-7000-8000-00000003f201',
       '01920000-0000-7000-8000-00000003e001', '01920000-0000-7000-8000-00000003a001') $$,
  '42501', null, 'anônimo não escreve'
);

-- Lixeira ------------------------------------------------------------------------------------------------

reset role;
set local role authenticated;
set local request.jwt.claims to '{"sub": "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa", "role": "authenticated"}';

select public.restore_trash(
  public.remove_from_collection('01920000-0000-7000-8000-00000003e001', '01920000-0000-7000-8000-00000003a002')
);
select is(
  (select count(*)::int from public.collection_games
   where collection_id = '01920000-0000-7000-8000-00000003e001' and deleted_at is null), 2,
  'tirar da lista se desfaz pelo lote'
);

-- O jogo vai para a lixeira: a entrada de lista vai junto, no mesmo lote, e volta com ele.
select public.trash_item('user_game', '01920000-0000-7000-8000-00000003a002');
select is(
  (select count(*)::int from public.collection_games
   where user_game_id = '01920000-0000-7000-8000-00000003a002' and deleted_at is null), 0,
  'jogo na lixeira leva junto a presença nas listas'
);
select public.restore_trash(
  (select deleted_batch_id from public.user_games where id = '01920000-0000-7000-8000-00000003a002')
);
select is(
  (select count(*)::int from public.collection_games
   where user_game_id = '01920000-0000-7000-8000-00000003a002' and deleted_at is null), 1,
  'e volta com ele'
);

select ok(
  public.trash_collection('01920000-0000-7000-8000-00000003e001')
    = public.trash_collection('01920000-0000-7000-8000-00000003e001'),
  'lista para a lixeira (idempotente)'
);
select is(
  (select entity || '|' || game_title || '|' || item_count from public.list_trash() where entity = 'collection'),
  'collection|No radar|3',
  'a lixeira mostra a lista pelo nome, com os itens do lote'
);
select throws_ok(
  $$ select public.add_to_collection('01920000-0000-7000-8000-00000003f301',
       '01920000-0000-7000-8000-00000003e001', '01920000-0000-7000-8000-00000003a001') $$,
  'P0001', null, 'lista na lixeira não recebe jogos'
);

select * from finish();
rollback;
