-- Fase 15.7 (ADR-098): conta de testes. O papel vale só para a própria conta.

begin;

select plan(24);

insert into auth.users (id, email, raw_user_meta_data) values
  ('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', 'a@teste.local', '{"username": "conta_teste"}'),
  ('bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb', 'b@teste.local', '{"username": "conta_real"}');
insert into public.games (id, title) values ('01920000-0000-7000-8000-000003460001', 'Do catálogo');

set local role authenticated;
set local request.jwt.claims to '{"sub": "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb", "role": "authenticated"}';
select public.add_to_library('01920000-0000-7000-8000-00000346b001', '01920000-0000-7000-8000-000003460001');
select is(public.my_lab(), null, 'conta comum: o app nem fica sabendo da área');
select throws_ok($$ select public.lab_seed(1) $$, '42501', null, 'não gera dados');
select throws_ok($$ select public.lab_unlock_all() $$, '42501', null, 'não libera prêmio');
select throws_ok($$ select public.lab_set_level(50) $$, '42501', null, 'não escolhe nível');
select throws_ok($$ select public.lab_set_today('2027-02-10') $$, '42501', null, 'não muda a data');
select throws_ok($$ select public.lab_reset('conta_real') $$, '42501', null, 'não apaga tudo');
select throws_ok($$ select private.set_tester('conta_real') $$, '42501', null, 'e não se dá o papel');
select throws_ok(
  $$ insert into public.user_roles (user_id, role) values ('bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb', 'TESTER') $$,
  '42501', null, 'nem escrevendo direto');

reset role;
select throws_ok($$ select private.set_tester('ninguem') $$, 'P0002', null, 'nome que não existe é recusado');
select is(private.set_tester(' Conta_Teste '), 'conta de testes ligada', 'o dono liga pelo nome de usuário');

set local role authenticated;
set local request.jwt.claims to '{"sub": "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa", "role": "authenticated"}';
select isnt(public.my_lab(), null, 'a conta de testes vê a área');
select is(public.lab_seed(30), 30, 'gera jogos de exemplo');
select is((public.my_lab() ->> 'games')::int, 30, 'todos na própria biblioteca');
select throws_ok($$ select public.lab_seed(51) $$, '22023', null, 'até 50 por vez');
select lives_ok($$ select public.lab_set_level(30) $$, 'escolhe o nível');
select is((public.my_lab() ->> 'level')::int, 30, 'e fica nele');
select ok(public.lab_unlock_all() > 20, 'libera os prêmios');
select lives_ok($$ select public.lab_set_today('2027-02-10') $$, 'simula uma data');
select is(
  (select e ->> 'open' from jsonb_array_elements(public.my_wardrobe() -> 'events') e where e ->> 'key' = 'CABRA_2027'),
  'true', 'o evento daquela data aparece aberto');
select throws_ok($$ select public.lab_reset('conta_real') $$, '22023', null, 'apagar exige o próprio nome de usuário');
select lives_ok($$ select public.lab_reset('conta_teste') $$, 'apaga tudo');
select is(
  public.my_lab(), '{"today": null, "games": 0, "level": 1, "rewards": 0}'::jsonb, 'volta a ser uma conta nova, ainda de testes');

reset role;
select is((select count(*)::int from public.user_games), 1, 'a conta real não perde nada');
select is((select count(*)::int from public.games where owner_user_id is not null), 0, 'os jogos inventados somem junto');

select * from finish();
rollback;
