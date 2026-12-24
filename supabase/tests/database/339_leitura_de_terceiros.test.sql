-- ADR-089: com tudo público, o que um visitante consegue pedir direto à API?
-- Preço pago, faixa aceita e anotações nunca saem, nem para anônimo nem para outra conta.

begin;

select plan(17);

insert into auth.users (id, email) values
  ('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', 'a@teste.local'),
  ('bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb', 'b@teste.local');
update public.user_settings set profile_visibility = 'PUBLIC', library_visibility = 'PUBLIC',
  wishlist_visibility = 'PUBLIC', stats_visibility = 'PUBLIC'
where user_id = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
insert into public.games (id, title, owner_user_id) values
  ('01920000-0000-7000-8000-0000000089c1', 'Jogo desejado', null),
  ('01920000-0000-7000-8000-0000000089c2', 'Jogo jogado', null),
  ('01920000-0000-7000-8000-0000000089c3', 'Jogo manual de A', 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa');
insert into public.wishlist_items (id, user_id, game_id, visibility, note, accept_price_min, accept_price_max, paid_amount) values
  ('01920000-0000-7000-8000-0000000089d1', 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',
   '01920000-0000-7000-8000-0000000089c1', 'PUBLIC', 'segredo', 50, 90, 77.70),
  ('01920000-0000-7000-8000-0000000089d2', 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',
   '01920000-0000-7000-8000-0000000089c3', 'PUBLIC', null, null, null, null);
insert into public.user_games (id, user_id, game_id, status, visibility) values
  ('01920000-0000-7000-8000-0000000089a1', 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',
   '01920000-0000-7000-8000-0000000089c2', 'PLAYING', 'PUBLIC');

-- Dono: escreve pela porta de sempre (game_sessions.note) ------------------------------------------
set local role authenticated;
set local request.jwt.claims to '{"sub": "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa", "role": "authenticated"}';
select lives_ok(
  $$ insert into public.game_sessions (id, user_game_id, local_date, tz, duration_seconds, note) values
     ('01920000-0000-7000-8000-0000000089b1', '01920000-0000-7000-8000-0000000089a1', '2026-12-20', 'America/Sao_Paulo', 3600, '  anotação minha  ') $$,
  'o dono registra a sessão com anotação'
);
select is((select note from public.game_sessions where id = '01920000-0000-7000-8000-0000000089b1'), null,
  'o texto não fica em game_sessions');
select is((select body from public.game_session_notes where session_id = '01920000-0000-7000-8000-0000000089b1'),
  'anotação minha', 'fica na tabela só do dono, sem espaços nas pontas');
update public.game_sessions set duration_seconds = 1800 where id = '01920000-0000-7000-8000-0000000089b1';
select is((select count(*)::int from public.game_session_notes), 1, 'mudar só a duração não apaga a anotação');
update public.game_sessions set note = 'outra' where id = '01920000-0000-7000-8000-0000000089b1';
select is((select body from public.game_session_notes), 'outra', 'editar troca o texto');
select throws_ok(
  $$ update public.game_sessions set note = repeat('x', 1001) where id = '01920000-0000-7000-8000-0000000089b1' $$,
  '23514', null, 'limite de 1000 caracteres'
);
select throws_ok(
  $$ update public.game_session_notes set body = 'direto' $$, '42501', null, 'sem escrita direta na tabela'
);

-- Outra conta --------------------------------------------------------------------------------------
set local request.jwt.claims to '{"sub": "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb", "role": "authenticated"}';
select is((select count(*)::int from public.game_sessions), 1, 'B vê a sessão (jogo público)');
select is((select count(*)::int from public.game_session_notes), 0, 'mas não a anotação');
select is((select count(*)::int from public.wishlist_items), 0, 'B não lê a tabela da wishlist de A');
select results_eq(
  $$ select title from public.public_wishlist('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa') $$,
  $$ values ('Jogo desejado'::text) $$, 'B vê só o título do catálogo; o jogo manual de A não sai'
);
insert into public.user_games (id, game_id, status) values
  ('01920000-0000-7000-8000-0000000089a2', '01920000-0000-7000-8000-0000000089c2', 'PLAYING');
insert into public.game_sessions (id, user_game_id, local_date, tz, duration_seconds, note) values
  ('01920000-0000-7000-8000-0000000089b1', '01920000-0000-7000-8000-0000000089a2', '2026-12-20', 'UTC', 60, 'invasão')
on conflict do nothing;

-- Anônimo ------------------------------------------------------------------------------------------
reset role;
select is((select body from public.game_session_notes), 'outra',
  'id repetido por B não toca na anotação de A');
set local role anon;
set local request.jwt.claims to '{"role": "anon"}';
select throws_ok($$ select paid_amount from public.wishlist_items $$, '42501', null, 'anônimo não lê a tabela da wishlist');
select throws_ok($$ select body from public.game_session_notes $$, '42501', null, 'anônimo não lê anotações');
select is((select count(*)::int from public.public_wishlist('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa')), 1, 'anônimo vê a wishlist pública');

-- Vazio apaga; expurgo leva junto ------------------------------------------------------------------
reset role;
set local role authenticated;
set local request.jwt.claims to '{"sub": "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa", "role": "authenticated"}';
update public.game_sessions set note = null where id = '01920000-0000-7000-8000-0000000089b1';
select is((select count(*)::int from public.game_session_notes), 0, 'anotação vazia apaga a linha');
update public.game_sessions set note = 'fim' where id = '01920000-0000-7000-8000-0000000089b1';
reset role;
delete from public.game_sessions where id = '01920000-0000-7000-8000-0000000089b1';
select is((select count(*)::int from public.game_session_notes), 0, 'a anotação sai com a sessão');

select * from finish();

rollback;
