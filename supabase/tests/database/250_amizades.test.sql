-- Fase 9A (ADR-056): pedido, aceite, recusa silenciosa, prazo, limite diário,
-- bloqueio nos dois sentidos sem revelar ao bloqueado, are_friends, Anfitrião
-- (emenda à ADR-051) e social sem XP (ADR-028).

begin;

select plan(51);

insert into auth.users (id, email) values
  ('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', 'a@teste.local'),
  ('bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb', 'b@teste.local'),
  ('cccccccc-cccc-4ccc-8ccc-cccccccccccc', 'c@teste.local'),
  ('dddddddd-dddd-4ddd-8ddd-dddddddddddd', 'd@teste.local');

update public.profiles set username = 'ana_teste' where id = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
update public.profiles set username = 'bia_teste' where id = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb';
update public.profiles set username = 'caio_teste' where id = 'cccccccc-cccc-4ccc-8ccc-cccccccccccc';
update public.profiles set username = 'davi_teste' where id = 'dddddddd-dddd-4ddd-8ddd-dddddddddddd';

-- Pedido -------------------------------------------------------------------------------------

set local role authenticated;
set local request.jwt.claims to '{"sub": "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa", "role": "authenticated"}';

select throws_ok($$ select public.request_friendship('ana_teste') $$, '22023', null, 'autoamizade é recusada');
select throws_ok($$ select public.request_friendship('ninguem_aqui') $$, 'P0002', null, 'usuário inexistente');
select is(public.request_friendship('BIA_teste'), 'OUTGOING', 'A pede amizade a B (sem diferenciar maiúsculas)');
select is(public.request_friendship('bia_teste'), 'OUTGOING', 'pedido duplicado é idempotente');
select throws_ok($$ select * from public.friendships $$, '42501', null, 'friendships não é lida direto pelo cliente');
select throws_ok(
  $$ select public.respond_friendship((select friendship_id from public.my_friend_requests()), true) $$,
  'P0002', null, 'quem pediu não aceita o próprio pedido'
);

reset role;
select is((select count(*)::integer from public.friendships), 1, 'um único registro para o par');
set local role authenticated;

set local request.jwt.claims to '{"sub": "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb", "role": "authenticated"}';
select is(public.relationship_with('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa') ->> 'state', 'INCOMING', 'B vê o pedido recebido');
select is((public.social_counters() ->> 'pending_requests')::integer, 1, 'contador de pendentes de B');

-- Recusa silenciosa ------------------------------------------------------------------------

select is(
  public.respond_friendship((select friendship_id from public.my_friend_requests()), false),
  'NONE', 'B recusa'
);
select is((public.social_counters() ->> 'pending_requests')::integer, 0, 'recusado sai dos pendentes de B');

set local request.jwt.claims to '{"sub": "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa", "role": "authenticated"}';
select is(
  public.relationship_with('bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb') ->> 'state', 'OUTGOING',
  'para A, o pedido recusado continua "enviado"'
);
select is(
  (select direction from public.my_friend_requests()), 'OUTGOING', 'A lista o pedido como enviado'
);
select is(public.request_friendship('bia_teste'), 'OUTGOING', 'A pedir de novo não revela a recusa');
select ok(not private.are_friends('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb'), 'recusa não é amizade');

-- B muda de ideia e pede; A aceita pelo próprio pedido (aceite automático).
set local request.jwt.claims to '{"sub": "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb", "role": "authenticated"}';
select is(public.request_friendship('ana_teste'), 'OUTGOING', 'B, que recusou, pode pedir');
set local request.jwt.claims to '{"sub": "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa", "role": "authenticated"}';
select is(public.request_friendship('bia_teste'), 'FRIENDS', 'pedido cruzado vira amizade');
select ok(private.are_friends('bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb', 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa'), 'are_friends nos dois sentidos');
select is((select count(*)::integer from public.my_friends()), 1, 'A tem B como amigo');

-- Anfitrião e XP ---------------------------------------------------------------------------

reset role;
select is(
  (select array_agg(u.user_id::text) from public.user_platform_achievements u
   join public.platform_achievements a on a.id = u.achievement_id where a.key = 'ANFITRIAO'),
  array['bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb'],
  'Anfitrião Bronze vai para quem iniciou a amizade aceita'
);
select is((select count(*)::integer from public.xp_events), 0, 'pedido e aceite não geram XP');

-- Prazo ------------------------------------------------------------------------------------

set local role authenticated;
set local request.jwt.claims to '{"sub": "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa", "role": "authenticated"}';
select is(public.request_friendship('caio_teste'), 'OUTGOING', 'A pede a C');
reset role;
update public.friendships set requested_at = now() - interval '31 days'
where requester_id = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa' and addressee_id = 'cccccccc-cccc-4ccc-8ccc-cccccccccccc';
set local role authenticated;
set local request.jwt.claims to '{"sub": "cccccccc-cccc-4ccc-8ccc-cccccccccccc", "role": "authenticated"}';
select is(public.relationship_with('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa') ->> 'state', 'NONE', 'pedido vencido some para C');
select is((public.social_counters() ->> 'pending_requests')::integer, 0, 'vencido não conta como pendente');
set local request.jwt.claims to '{"sub": "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa", "role": "authenticated"}';
select is(public.relationship_with('cccccccc-cccc-4ccc-8ccc-cccccccccccc') ->> 'state', 'NONE', 'e também para A');
select is(public.request_friendship('caio_teste'), 'OUTGOING', 'A pode pedir de novo depois do prazo');
select lives_ok(
  $$ select public.cancel_request((select friendship_id from public.my_friend_requests()
                                   where username = 'caio_teste')) $$,
  'A cancela o pedido a C'
);
select is(public.relationship_with('cccccccc-cccc-4ccc-8ccc-cccccccccccc') ->> 'state', 'NONE', 'cancelado some');

-- Bloqueio ---------------------------------------------------------------------------------

select lives_ok($$ select public.block_user('bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb') $$, 'A bloqueia B (amigos)');
select ok(not private.are_friends('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb'), 'bloquear desfaz a amizade');
select is(public.relationship_with('bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb') ->> 'state', 'BLOCKED', 'A vê B como bloqueado');
select is((select count(*)::integer from public.my_blocked_users()), 1, 'B na lista de bloqueados de A');
select throws_ok(
  $$ select public.request_friendship('bia_teste') $$, 'P0001', null, 'quem bloqueou desbloqueia antes de pedir'
);

set local request.jwt.claims to '{"sub": "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb", "role": "authenticated"}';
select is(
  public.relationship_with('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa') ->> 'state', 'NONE',
  'para B, A é só um não amigo (o bloqueio não é revelado)'
);
select is((select count(*)::integer from public.my_blocked_users()), 0, 'B não vê bloqueio nenhum');
select is(public.request_friendship('ana_teste'), 'OUTGOING', 'B pede a A: silencioso, parece enviado');
set local request.jwt.claims to '{"sub": "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa", "role": "authenticated"}';
select is((public.social_counters() ->> 'pending_requests')::integer, 0, 'o pedido silenciado não chega a A');

-- Bloqueio mútuo: desbloquear o próprio não desfaz o do outro.
set local request.jwt.claims to '{"sub": "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb", "role": "authenticated"}';
select lives_ok($$ select public.block_user('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa') $$, 'B também bloqueia A');
set local request.jwt.claims to '{"sub": "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa", "role": "authenticated"}';
select lives_ok($$ select public.unblock_user('bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb') $$, 'A desbloqueia B');
select ok(private.is_blocked('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb'), 'o bloqueio de B continua');
select is(public.relationship_with('bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb') ->> 'state', 'NONE', 'e A não sabe dele');
set local request.jwt.claims to '{"sub": "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb", "role": "authenticated"}';
select lives_ok($$ select public.unblock_user('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa') $$, 'B desbloqueia A');
select ok(not private.is_blocked('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb'), 'sem bloqueio entre A e B');

-- Pedido silenciado vira pedido de verdade quando quem bloqueou desbloqueia.
set local request.jwt.claims to '{"sub": "cccccccc-cccc-4ccc-8ccc-cccccccccccc", "role": "authenticated"}';
select lives_ok($$ select public.block_user('dddddddd-dddd-4ddd-8ddd-dddddddddddd') $$, 'C bloqueia D');
set local request.jwt.claims to '{"sub": "dddddddd-dddd-4ddd-8ddd-dddddddddddd", "role": "authenticated"}';
select is(public.request_friendship('caio_teste'), 'OUTGOING', 'D pede a C (silenciado)');
set local request.jwt.claims to '{"sub": "cccccccc-cccc-4ccc-8ccc-cccccccccccc", "role": "authenticated"}';
select lives_ok($$ select public.unblock_user('dddddddd-dddd-4ddd-8ddd-dddddddddddd') $$, 'C desbloqueia D');
select is(public.relationship_with('dddddddd-dddd-4ddd-8ddd-dddddddddddd') ->> 'state', 'INCOMING', 'o pedido de D chega a C');

-- Remover amigo.
select is(public.request_friendship('davi_teste'), 'FRIENDS', 'C aceita pedindo de volta');
select lives_ok($$ select public.remove_friend('dddddddd-dddd-4ddd-8ddd-dddddddddddd') $$, 'C desfaz a amizade');
select ok(not private.are_friends('cccccccc-cccc-4ccc-8ccc-cccccccccccc', 'dddddddd-dddd-4ddd-8ddd-dddddddddddd'), 'não são mais amigos');

-- Limite diário ----------------------------------------------------------------------------

reset role;
insert into private.social_rate_events (user_id, action)
select 'dddddddd-dddd-4ddd-8ddd-dddddddddddd', 'friend_request' from generate_series(1, 20);
set local role authenticated;
set local request.jwt.claims to '{"sub": "dddddddd-dddd-4ddd-8ddd-dddddddddddd", "role": "authenticated"}';
select throws_ok(
  $$ select public.request_friendship('ana_teste') $$, 'P0001', 'limite de ações atingido; tente mais tarde',
  '21º pedido do dia é recusado'
);

select * from finish();

rollback;
