-- Fase 9B (ADR-014, emenda): participante USER só amigo, marcação pendente, aceite
-- e recusa pelo amigo, só ACCEPTED aparece para terceiros, desfazer amizade ou
-- bloquear vira GUEST com o nome da época, limite e escrita só por RPC.

begin;

select plan(43);

insert into auth.users (id, email) values
  ('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', 'a@teste.local'),
  ('bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb', 'b@teste.local'),
  ('cccccccc-cccc-4ccc-8ccc-cccccccccccc', 'c@teste.local'),
  ('dddddddd-dddd-4ddd-8ddd-dddddddddddd', 'd@teste.local');
update public.profiles set username = 'ana_teste', display_name = 'Ana' where id = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
update public.profiles set username = 'bia_teste', display_name = 'Bia da Silva' where id = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb';
update public.profiles set username = 'caio_teste', display_name = 'Caio' where id = 'cccccccc-cccc-4ccc-8ccc-cccccccccccc';
update public.profiles set username = 'davi_teste', display_name = 'Davi' where id = 'dddddddd-dddd-4ddd-8ddd-dddddddddddd';

insert into public.games (id, title) values ('01920000-0000-7000-8000-0000000006c1', 'Jogo Cooperativo');
insert into public.user_games (id, user_id, game_id, status, visibility) values
  ('01920000-0000-7000-8000-00000006a001', 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',
   '01920000-0000-7000-8000-0000000006c1', 'PLAYING', 'PUBLIC');
update public.user_settings set library_visibility = 'PUBLIC' where user_id = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
-- A é amiga de B e de D; C é estranho.
insert into public.friendships (requester_id, addressee_id, status) values
  ('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb', 'ACCEPTED'),
  ('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', 'dddddddd-dddd-4ddd-8ddd-dddddddddddd', 'ACCEPTED');

set local role authenticated;
set local request.jwt.claims to '{"sub": "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa", "role": "authenticated"}';

-- Marcar ---------------------------------------------------------------------------------------

select throws_ok(
  $$ select public.save_completion('01920000-0000-7000-8000-00000006b001', '01920000-0000-7000-8000-00000006a001',
       'DAY', '2026-05-01', p_visibility => 'PUBLIC', p_friend_ids => array['cccccccc-cccc-4ccc-8ccc-cccccccccccc']::uuid[]) $$,
  'P0001', null, 'quem não é amigo não pode ser marcado'
);
select throws_ok(
  $$ select public.save_completion('01920000-0000-7000-8000-00000006b001', '01920000-0000-7000-8000-00000006a001',
       'DAY', '2026-05-01', p_friend_ids => array['aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa']::uuid[]) $$,
  '22023', null, 'ninguém marca a si mesmo'
);
select is(
  (select count(*)::integer from public.game_completions where id = '01920000-0000-7000-8000-00000006b001'),
  0, 'a marcação inválida desfaz a conclusão inteira (mesma transação)'
);
select lives_ok(
  $$ select public.save_completion('01920000-0000-7000-8000-00000006b001', '01920000-0000-7000-8000-00000006a001',
       'DAY', '2026-05-01', p_visibility => 'PUBLIC', p_participants => array['Zé'],
       p_friend_ids => array['bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb']::uuid[]) $$,
  'A marca B (amigo) junto com um nome solto'
);
select results_eq(
  $$ select kind::text, invite_status::text from public.completion_participants
     where completion_id = '01920000-0000-7000-8000-00000006b001' order by kind $$,
  $$ values ('GUEST'::text, null::text), ('USER'::text, 'PENDING'::text) $$,
  'B nasce PENDING; o nome solto segue como antes'
);
select lives_ok(
  $$ select public.save_completion('01920000-0000-7000-8000-00000006b001', '01920000-0000-7000-8000-00000006a001',
       'DAY', '2026-05-01', p_friend_ids => array['bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb']::uuid[]) $$,
  'repetir a marcação é idempotente'
);
select is(
  (select count(*)::integer from public.completion_participants
   where completion_id = '01920000-0000-7000-8000-00000006b001' and kind = 'USER'),
  1, 'continua uma só marcação de B'
);
select throws_ok(
  $$ insert into public.completion_participants (id, user_id, completion_id, kind, participant_user_id, invite_status)
     values ('01920000-0000-7000-8000-00000006d001', 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',
             '01920000-0000-7000-8000-00000006b001', 'USER', 'dddddddd-dddd-4ddd-8ddd-dddddddddddd', 'ACCEPTED') $$,
  '42501', null, 'o cliente não insere USER direto (só pela RPC)'
);

-- Terceiros: pendente não aparece -----------------------------------------------------------

set local request.jwt.claims to '{"sub": "cccccccc-cccc-4ccc-8ccc-cccccccccccc", "role": "authenticated"}';
select is(
  (select count(*)::integer from public.completion_confirmed_participants('01920000-0000-7000-8000-00000006b001')),
  0, 'pendente não aparece para terceiros'
);
select is(
  (select count(*)::integer from public.completion_participants), 0,
  'terceiro não lê participantes pela tabela'
);

-- O amigo responde -----------------------------------------------------------------------------

set local request.jwt.claims to '{"sub": "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb", "role": "authenticated"}';
select is(
  (select count(*)::integer from public.completion_participants), 0, 'o marcado também não lê a tabela'
);
select is((public.social_counters() ->> 'pending_invites')::integer, 1, 'contador de convites de B');
select results_eq(
  $$ select invite_status::text, owner_username, game_title, completed_on from public.my_participation_invites() $$,
  $$ values ('PENDING'::text, 'ana_teste'::text, 'Jogo Cooperativo'::text, '2026-05-01'::date) $$,
  'B vê o convite com o que A marcou, sem observações'
);
select is((select count(*)::integer from public.game_completions), 1, 'B lê a conclusão pública, como qualquer um');
select is((select count(*)::integer from public.user_games), 1, 'o aceite não copia nada: B segue sem jogos próprios além do público de A');

set local request.jwt.claims to '{"sub": "cccccccc-cccc-4ccc-8ccc-cccccccccccc", "role": "authenticated"}';
select throws_ok(
  $$ select public.respond_participation((select id from public.completion_participants), true) $$,
  'P0002', null, 'só o marcado responde'
);
select throws_ok(
  $$ select public.respond_participation('01920000-0000-7000-8000-00000006dddd', true) $$,
  'P0002', null, 'convite inexistente'
);

set local request.jwt.claims to '{"sub": "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb", "role": "authenticated"}';
select is(
  public.respond_participation((select participant_id from public.my_participation_invites()), true),
  'ACCEPTED'::public.participant_status, 'B aceita'
);
select throws_ok(
  $$ select public.respond_participation((select participant_id from public.my_participation_invites()), true) $$,
  'P0001', null, 'aceitar duas vezes é recusado'
);
select is((public.social_counters() ->> 'pending_invites')::integer, 0, 'aceito sai do contador');
select is(
  (select count(*)::integer from public.user_games where user_id = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb'), 0,
  'o aceite não cria jogo na biblioteca de B (ADR-014)'
);
select is(
  (select count(*)::integer from public.game_completions where user_id = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb'), 0,
  'o aceite não cria conclusão para B'
);

-- Terceiros veem só quem aceitou ----------------------------------------------------------------

set local request.jwt.claims to '{"sub": "cccccccc-cccc-4ccc-8ccc-cccccccccccc", "role": "authenticated"}';
select results_eq(
  $$ select username from public.completion_confirmed_participants('01920000-0000-7000-8000-00000006b001') $$,
  $$ values ('bia_teste'::text) $$, 'terceiro vê B depois do aceite'
);
set local role anon;
select throws_ok(
  $$ select * from public.completion_confirmed_participants('01920000-0000-7000-8000-00000006b001') $$,
  '42501', null, 'anônimo não chama a RPC'
);
set local role authenticated;

-- Visibilidade da conclusão vale: PRIVATE esconde de terceiros ------------------------------------------

set local request.jwt.claims to '{"sub": "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa", "role": "authenticated"}';
select results_eq(
  $$ select invite_status::text from public.completion_participants where kind = 'USER' $$,
  $$ values ('ACCEPTED'::text) $$, 'A (dono) vê o status da marcação'
);
select lives_ok(
  $$ select public.save_completion('01920000-0000-7000-8000-00000006b001', '01920000-0000-7000-8000-00000006a001',
       'DAY', '2026-05-01', p_visibility => 'PRIVATE') $$,
  'A rebaixa a conclusão para PRIVATE'
);
set local request.jwt.claims to '{"sub": "cccccccc-cccc-4ccc-8ccc-cccccccccccc", "role": "authenticated"}';
select is(
  (select count(*)::integer from public.completion_confirmed_participants('01920000-0000-7000-8000-00000006b001')),
  0, 'conclusão PRIVATE não expõe participantes'
);
set local request.jwt.claims to '{"sub": "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa", "role": "authenticated"}';
select lives_ok(
  $$ select public.save_completion('01920000-0000-7000-8000-00000006b001', '01920000-0000-7000-8000-00000006a001',
       'DAY', '2026-05-01', p_visibility => 'PUBLIC') $$,
  'A volta a conclusão para PUBLIC'
);

-- Bloqueio de quem olha esconde a pessoa ---------------------------------------------------------------

reset role;
insert into public.friendships (requester_id, addressee_id, status, blocked_by, responded_at) values
  ('cccccccc-cccc-4ccc-8ccc-cccccccccccc', 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb', 'BLOCKED', 'cccccccc-cccc-4ccc-8ccc-cccccccccccc', now());
set local role authenticated;
set local request.jwt.claims to '{"sub": "cccccccc-cccc-4ccc-8ccc-cccccccccccc", "role": "authenticated"}';
select is(
  (select count(*)::integer from public.completion_confirmed_participants('01920000-0000-7000-8000-00000006b001')),
  0, 'quem bloqueou B não o vê entre os participantes'
);

-- Recusa e voltar atrás ------------------------------------------------------------------------------

set local request.jwt.claims to '{"sub": "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb", "role": "authenticated"}';
select is(
  public.respond_participation((select participant_id from public.my_participation_invites()), false),
  'DECLINED'::public.participant_status, 'B desfaz a participação (de ACCEPTED para DECLINED)'
);
select is((select count(*)::integer from public.my_participation_invites()), 0, 'recusado sai dos convites de B');
set local request.jwt.claims to '{"sub": "dddddddd-dddd-4ddd-8ddd-dddddddddddd", "role": "authenticated"}';
select is(
  (select count(*)::integer from public.completion_confirmed_participants('01920000-0000-7000-8000-00000006b001')),
  0, 'recusado não aparece para terceiros'
);

-- A retira B e marca de novo: volta pendente -----------------------------------------------------------

set local request.jwt.claims to '{"sub": "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa", "role": "authenticated"}';
select lives_ok(
  $$ select public.save_completion('01920000-0000-7000-8000-00000006b001', '01920000-0000-7000-8000-00000006a001',
       'DAY', '2026-05-01', p_friend_ids => '{}'::uuid[]) $$,
  'A retira todos os amigos marcados'
);
select is(
  (select count(*)::integer from public.completion_participants where kind = 'USER' and deleted_at is null),
  0, 'a marcação vai para a lixeira'
);
select lives_ok(
  $$ select public.save_completion('01920000-0000-7000-8000-00000006b001', '01920000-0000-7000-8000-00000006a001',
       'DAY', '2026-05-01', p_friend_ids => array['bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb']::uuid[]) $$,
  'A marca B de novo'
);
select results_eq(
  $$ select invite_status::text from public.completion_participants where kind = 'USER' and deleted_at is null $$,
  $$ values ('PENDING'::text) $$, 'a nova marcação volta pendente'
);

-- Desfazer amizade: vira nome solto --------------------------------------------------------------------

select lives_ok($$ select public.remove_friend('bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb') $$, 'A desfaz a amizade com B');
select results_eq(
  $$ select kind::text, display_name, participant_user_id, invite_status::text
     from public.completion_participants where completion_id = '01920000-0000-7000-8000-00000006b001'
       and display_name = 'Bia da Silva' $$,
  $$ values ('GUEST'::text, 'Bia da Silva'::text, null::uuid, null::text) $$,
  'a marcação vira GUEST com o nome de exibição da época; o histórico do dono não perde a pessoa'
);
select throws_ok(
  $$ select public.save_completion('01920000-0000-7000-8000-00000006b001', '01920000-0000-7000-8000-00000006a001',
       'DAY', '2026-05-01', p_friend_ids => array['bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb']::uuid[]) $$,
  'P0001', null, 'ex-amigo não pode ser marcado'
);

-- Bloquear: vira nome solto e vale nos dois sentidos -----------------------------------------------

select lives_ok(
  $$ select public.save_completion('01920000-0000-7000-8000-00000006b001', '01920000-0000-7000-8000-00000006a001',
       'DAY', '2026-05-01', p_friend_ids => array['dddddddd-dddd-4ddd-8ddd-dddddddddddd']::uuid[]) $$,
  'A marca D'
);
select lives_ok($$ select public.block_user('dddddddd-dddd-4ddd-8ddd-dddddddddddd') $$, 'A bloqueia D');
select is(
  (select count(*)::integer from public.completion_participants
   where completion_id = '01920000-0000-7000-8000-00000006b001' and kind = 'GUEST' and display_name = 'Davi'),
  1, 'bloquear vira GUEST com o nome da época'
);

-- Limite diário de marcações -----------------------------------------------------------------------------

reset role;
insert into public.friendships (requester_id, addressee_id, status) values
  ('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', 'cccccccc-cccc-4ccc-8ccc-cccccccccccc', 'ACCEPTED')
on conflict do nothing;
delete from public.friendships where status = 'BLOCKED' and requester_id = 'cccccccc-cccc-4ccc-8ccc-cccccccccccc';
insert into private.social_rate_events (user_id, action)
select 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', 'participant_invite' from generate_series(1, 30);
set local role authenticated;
set local request.jwt.claims to '{"sub": "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa", "role": "authenticated"}';
select throws_ok(
  $$ select public.save_completion('01920000-0000-7000-8000-00000006b001', '01920000-0000-7000-8000-00000006a001',
       'DAY', '2026-05-01', p_friend_ids => array['cccccccc-cccc-4ccc-8ccc-cccccccccccc']::uuid[]) $$,
  'P0001', null, 'limite diário de marcações'
);

select * from finish();
rollback;
