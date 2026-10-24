-- Fase 9A (ADR-055): as observações da conclusão saem de game_completions para
-- completion_notes, só do dono. Nenhum terceiro lê (nem amigo, nem com tudo
-- público); export, lixeira, expurgo e exclusão de conta cobrem a tabela nova.

begin;

select plan(16);

select hasnt_column('public', 'game_completions', 'notes', 'game_completions não tem mais observações');
select has_table('public', 'completion_notes', 'completion_notes existe');

insert into auth.users (id, email) values
  ('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', 'a@teste.local'),
  ('bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb', 'b@teste.local');

insert into public.games (id, title) values ('01920000-0000-7000-8000-0000000005c1', 'Jogo das Observações');
insert into public.user_games (id, user_id, game_id, status, visibility) values
  ('01920000-0000-7000-8000-00000005a001', 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',
   '01920000-0000-7000-8000-0000000005c1', 'PLAYING', 'PUBLIC');
update public.user_settings set library_visibility = 'PUBLIC'
where user_id = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
-- A e B amigos: nem a amizade libera as observações.
insert into public.friendships (requester_id, addressee_id, status) values
  ('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb', 'ACCEPTED');

set local role authenticated;
set local request.jwt.claims to '{"sub": "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa", "role": "authenticated"}';

select lives_ok(
  $$ select public.save_completion(
       '01920000-0000-7000-8000-00000005b001', '01920000-0000-7000-8000-00000005a001', 'DAY', '2026-05-01',
       p_notes => '  Final secreto.  ', p_visibility => 'PUBLIC') $$,
  'save_completion com observação'
);
select is(
  (select body from public.completion_notes where completion_id = '01920000-0000-7000-8000-00000005b001'),
  'Final secreto.', 'a observação vai para a tabela própria, sem espaços nas pontas'
);
select throws_ok(
  $$ select public.save_completion(
       '01920000-0000-7000-8000-00000005b001', '01920000-0000-7000-8000-00000005a001', 'DAY', '2026-05-01',
       p_notes => repeat('x', 5001)) $$,
  '22023', null, 'observação com mais de 5000 caracteres'
);
select lives_ok(
  $$ select public.complete_game(
       '01920000-0000-7000-8000-00000005a001', '01920000-0000-7000-8000-00000005b002', 'DAY', '2026-06-01',
       p_notes => 'Replay com a galera.', p_visibility => 'PUBLIC') $$,
  'complete_game com observação'
);
select is((select count(*)::integer from public.completion_notes), 2, 'A lê as duas observações');
select throws_ok(
  $$ insert into public.completion_notes (id, user_id, completion_id, body)
     values ('01920000-0000-7000-8000-00000005d001', 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',
             '01920000-0000-7000-8000-00000005b001', 'direto') $$,
  '42501', null, 'escrita só pelas RPCs'
);

-- Terceiros: o amigo vê a conclusão pública, nunca a observação.
set local request.jwt.claims to '{"sub": "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb", "role": "authenticated"}';
select is((select count(*)::integer from public.game_completions), 2, 'B (amigo) vê as conclusões públicas de A');
select is((select count(*)::integer from public.completion_notes), 0, 'mas nenhuma observação');
reset role;
set local role anon;
set local request.jwt.claims to '{"role": "anon"}';
select throws_ok($$ select * from public.completion_notes $$, '42501', null, 'anônimo não tem acesso às observações');

-- Apagar a observação: o texto vazio remove a linha.
reset role;
set local role authenticated;
set local request.jwt.claims to '{"sub": "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa", "role": "authenticated"}';
select public.save_completion(
  '01920000-0000-7000-8000-00000005b002', '01920000-0000-7000-8000-00000005a001', 'DAY', '2026-06-01',
  p_notes => '   ');
select is(
  (select count(*)::integer from public.completion_notes where completion_id = '01920000-0000-7000-8000-00000005b002'),
  0, 'observação vazia é apagada'
);

-- Exportação: a observação vai no export de A e não no de B.
reset role;
set local role service_role;
select is(
  jsonb_array_length(public.export_user_data('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa') -> 'tables' -> 'completion_notes'),
  1, 'export de A leva a observação'
);
select is(
  jsonb_array_length(public.export_user_data('bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb') -> 'tables' -> 'completion_notes'),
  0, 'export de B não leva observações de A'
);

-- Lixeira: a observação acompanha a conclusão e sai no expurgo dela (CASCADE).
reset role;
update public.game_completions set deleted_at = now() - interval '31 days', deleted_batch_id = '01920000-0000-7000-8000-00000005e001'
where id = '01920000-0000-7000-8000-00000005b001';
select is((select count(*)::integer from public.completion_notes), 1, 'na lixeira, a observação continua guardada');
set local role service_role;
select public.purge_expired_trash();
reset role;
select is((select count(*)::integer from public.completion_notes), 0, 'o expurgo da conclusão leva a observação');

select * from finish();

rollback;
