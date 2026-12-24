-- Fase 7B: wishlist com preços manuais (ADR-034, ADR-048).

begin;

select plan(22);

insert into auth.users (id, email) values
  ('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', 'a@teste.local'),
  ('bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb', 'b@teste.local');

insert into public.games (id, title, tracking_hint) values
  ('01920000-0000-7000-8000-0000000004c1', 'Hollow Knight: Silksong', 'STORY'),
  ('01920000-0000-7000-8000-0000000004c2', 'Hades II', 'STORY'),
  ('01920000-0000-7000-8000-0000000004c3', 'Já Tenho', 'STORY');
insert into public.games (id, owner_user_id, title) values
  ('01920000-0000-7000-8000-0000000004c9', 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb', 'Manual de B');

set local role authenticated;
set local request.jwt.claims to '{"sub": "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa", "role": "authenticated"}';

insert into public.wishlist_items (id, game_id, priority, accept_price_min, accept_price_max, current_price_amount)
values ('01920000-0000-7000-8000-00000004d001', '01920000-0000-7000-8000-0000000004c1', 1, 15, 20, 18.9);

select is(
  (select currency || '|' || visibility from public.wishlist_items where id = '01920000-0000-7000-8000-00000004d001'),
  'BRL|PRIVATE',
  'moeda BRL e visibilidade padrão da seção Wishlist (PRIVATE)'
);

select throws_ok(
  $$ insert into public.wishlist_items (id, game_id) values
     ('01920000-0000-7000-8000-00000004d002', '01920000-0000-7000-8000-0000000004c1') $$,
  '23505', null, 'o mesmo jogo não entra duas vezes na wishlist ativa'
);
select throws_ok(
  $$ insert into public.wishlist_items (id, game_id, accept_price_min, accept_price_max) values
     ('01920000-0000-7000-8000-00000004d003', '01920000-0000-7000-8000-0000000004c2', 30, 20) $$,
  '23514', null, 'faixa aceita com máximo < mínimo é recusada'
);
select throws_ok(
  $$ insert into public.wishlist_items (id, game_id, current_price_amount) values
     ('01920000-0000-7000-8000-00000004d004', '01920000-0000-7000-8000-0000000004c2', -1) $$,
  '23514', null, 'preço negativo é recusado'
);
select throws_ok(
  $$ insert into public.wishlist_items (id, game_id) values
     ('01920000-0000-7000-8000-00000004d005', '01920000-0000-7000-8000-0000000004c9') $$,
  '23503', null, 'não aponta para o jogo manual de outra pessoa (IDOR)'
);
select throws_ok(
  $$ update public.wishlist_items set converted_at = now() where id = '01920000-0000-7000-8000-00000004d001' $$,
  '42501', null, 'cliente não marca "Comprei" direto'
);
select throws_ok(
  $$ delete from public.wishlist_items where id = '01920000-0000-7000-8000-00000004d001' $$,
  '42501', null, 'cliente não apaga direto'
);

-- B e anônimo ------------------------------------------------------------------------------------------

reset role;
set local role authenticated;
set local request.jwt.claims to '{"sub": "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb", "role": "authenticated"}';
select is_empty(
  $$ select 1 from public.wishlist_items where user_id = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa' $$,
  'B não vê a wishlist privada de A'
);
select throws_ok(
  $$ select public.convert_wishlist_item('01920000-0000-7000-8000-00000004d001', '01920000-0000-7000-8000-00000004e001') $$,
  'P0002', null, 'B não converte o item de A'
);
select throws_ok(
  $$ select public.trash_wishlist_item('01920000-0000-7000-8000-00000004d001') $$,
  'P0002', null, 'B não manda o item de A para a lixeira'
);

reset role;
update public.wishlist_items set visibility = 'PUBLIC' where id = '01920000-0000-7000-8000-00000004d001';
set local role anon;
set local request.jwt.claims to '{"role": "anon"}';
select is_empty(
  $$ select 1 from public.public_wishlist('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa') where id = '01920000-0000-7000-8000-00000004d001' $$,
  'item público com a seção Wishlist "Só eu": anônimo não vê (a mais restritiva)'
);
reset role;
update public.user_settings set wishlist_visibility = 'PUBLIC' where user_id = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
set local role anon;
set local request.jwt.claims to '{"role": "anon"}';
select is(
  (select count(*)::int from public.public_wishlist('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa') where id = '01920000-0000-7000-8000-00000004d001'), 1,
  'item e seção públicos: anônimo vê'
);
select throws_ok(
  $$ select public.convert_wishlist_item('01920000-0000-7000-8000-00000004d001', '01920000-0000-7000-8000-00000004e001') $$,
  '42501', null, 'anônimo não converte'
);

-- "Comprei" --------------------------------------------------------------------------------------------

reset role;
set local role authenticated;
set local request.jwt.claims to '{"sub": "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa", "role": "authenticated"}';

select throws_ok(
  $$ select public.convert_wishlist_item('01920000-0000-7000-8000-00000004d001',
       '01920000-0000-7000-8000-00000004e001', 'COMPLETED') $$,
  '22023', null, 'status inicial só BACKLOG ou PLAYING'
);
select is(
  public.convert_wishlist_item('01920000-0000-7000-8000-00000004d001', '01920000-0000-7000-8000-00000004e001',
    'PLAYING', (select id from public.platforms where slug = 'steam'), 17.5),
  '01920000-0000-7000-8000-00000004e001'::uuid,
  'Comprei cria o user_game'
);
select is(
  public.convert_wishlist_item('01920000-0000-7000-8000-00000004d001', '01920000-0000-7000-8000-00000004e999'),
  '01920000-0000-7000-8000-00000004e001'::uuid,
  'Comprei de novo é idempotente (mesmo user_game)'
);
select is(
  (select status::text || '|' || (select count(*) from public.user_game_platforms p where p.user_game_id = ug.id)
   from public.user_games ug where ug.id = '01920000-0000-7000-8000-00000004e001'),
  'PLAYING|1',
  'com o status e a plataforma escolhidos'
);
select is(
  (select paid_amount::text || '|' || (converted_at is not null)::text from public.wishlist_items
   where id = '01920000-0000-7000-8000-00000004d001'),
  '17.50|true',
  'o item fica, com converted_at e quanto pagou'
);
select lives_ok(
  $$ insert into public.wishlist_items (id, game_id) values
     ('01920000-0000-7000-8000-00000004d006', '01920000-0000-7000-8000-0000000004c1') $$,
  'depois de comprado, o jogo pode voltar à wishlist (ex.: outra plataforma)'
);

-- Já na biblioteca: só liga, sem duplicar.
insert into public.user_games (id, game_id, status) values
  ('01920000-0000-7000-8000-00000004e003', '01920000-0000-7000-8000-0000000004c3', 'BACKLOG');
insert into public.wishlist_items (id, game_id) values
  ('01920000-0000-7000-8000-00000004d007', '01920000-0000-7000-8000-0000000004c3');
select is(
  public.convert_wishlist_item('01920000-0000-7000-8000-00000004d007', '01920000-0000-7000-8000-00000004e004'),
  '01920000-0000-7000-8000-00000004e003'::uuid,
  'jogo já na biblioteca: liga ao existente, sem duplicar'
);

-- Lixeira.
select public.restore_trash(public.trash_wishlist_item('01920000-0000-7000-8000-00000004d006'));
select is(
  (select deleted_at is null from public.wishlist_items where id = '01920000-0000-7000-8000-00000004d006'),
  true,
  'item volta da lixeira pelo lote'
);
select public.trash_wishlist_item('01920000-0000-7000-8000-00000004d006');
select is(
  (select game_title from public.list_trash() where entity = 'wishlist_item'),
  'Hollow Knight: Silksong',
  'a lixeira mostra o item pelo nome do jogo'
);

select * from finish();
rollback;
