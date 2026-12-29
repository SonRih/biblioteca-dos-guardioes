-- Fase 15.2 (ADR-092): personagem do jogador e dos companheiros.

begin;

select plan(14);

insert into auth.users (id, email) values
  ('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', 'a@teste.local'),
  ('bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb', 'b@teste.local');

set local role authenticated;
set local request.jwt.claims to '{"sub": "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa", "role": "authenticated"}';
select public.save_companion('01920000-0000-7000-8000-0000003410a1', 'Diego');

select lives_ok(
  $$ select public.set_character(null, '{"skin": "#e0a077", "face": "feliz", "hair": "curto", "beard": null, "outfit": "moletom", "outfitColor": "#f0932b"}') $$,
  'o jogador salva o próprio personagem');
select is((select character_look ->> 'hair' from public.user_settings), 'curto', 'e lê de volta');

select lives_ok(
  $$ select public.set_character('01920000-0000-7000-8000-0000003410a1', '{"outfit": "arqueiro", "hat": "capuz"}') $$,
  'salva o personagem do companheiro');
select is((select character_look ->> 'outfit' from public.list_companions()), 'arqueiro', 'a lista do Salão traz a aparência');

select throws_ok(
  $$ select public.set_character(null, '{"nome": "x"}') $$, '22023', null, 'chave desconhecida é recusada');
select throws_ok(
  $$ select public.set_character(null, '{"skin": "red"}') $$, '22023', null, 'cor fora do formato é recusada');
select throws_ok(
  $$ select public.set_character(null, '{"hair": "<script>"}') $$, '22023', null, 'peça fora do formato é recusada');
select throws_ok(
  $$ update public.user_settings set character_look = '{}' $$, '42501', null, 'escrita direta não é concedida');

set local request.jwt.claims to '{"sub": "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb", "role": "authenticated"}';
select throws_ok(
  $$ select public.set_character('01920000-0000-7000-8000-0000003410a1', '{}') $$,
  'P0002', null, 'ninguém muda o companheiro de outra pessoa');
select is((select count(*)::int from public.user_settings where character_look is not null), 0,
  'ninguém lê o personagem de outra pessoa');

set local request.jwt.claims to '{"sub": "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa", "role": "authenticated"}';
select public.set_character('01920000-0000-7000-8000-0000003410a1');
select is((select character_look from public.list_companions()), null, 'sem aparência, volta ao padrão');

reset role;
reset role;
select ok(private.character_look_ok('{"body": "f"}'), 'aceita o corpo feminino');
select ok(not private.character_look_ok('{"body": "x"}'), 'recusa outro corpo');
set local role anon;
select throws_ok($$ select public.set_character() $$, '42501', null, 'visitante não chama');

select * from finish();
rollback;
