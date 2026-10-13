-- Fase 4C: reversão de fusão (ADR-011 item 5, doc 06 §3).

begin;

select plan(25);

insert into auth.users (id, email) values
  ('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', 'a@teste.local'),
  ('bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb', 'b@teste.local');
insert into public.games (id, title) values
  ('01920000-0000-7000-8000-0000000000c1', 'Celeste'),
  ('01920000-0000-7000-8000-0000000000c2', 'Hades'),
  ('01920000-0000-7000-8000-0000000000c3', 'Inside');

-- Permissões ----------------------------------------------------------------------------------------

select ok(
  has_function_privilege('authenticated', 'public.revert_merge(uuid)', 'execute'),
  'authenticated pode chamar revert_merge'
);
select ok(
  not has_function_privilege('anon', 'public.revert_merge(uuid)', 'execute'),
  'anon não chama revert_merge'
);
select ok(
  not has_table_privilege('authenticated', 'private.game_merge_moves', 'select'),
  'movimentos da fusão são internos'
);

set local role authenticated;
set local request.jwt.claims to '{"sub": "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa", "role": "authenticated"}';

-- Caso simples: só o manual na biblioteca -------------------------------------------------------------

insert into public.games (id, owner_user_id, title)
values ('01920000-0000-7000-8000-0000000000a1', 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', 'celeste (manual)');
insert into public.user_games (id, game_id) values ('01920000-0000-7000-8000-00000000a001', '01920000-0000-7000-8000-0000000000a1');
insert into public.game_sessions (id, user_game_id, duration_seconds)
values ('01920000-0000-7000-8000-00000000f001', '01920000-0000-7000-8000-00000000a001', 600);

select public.merge_game('01920000-0000-7000-8000-00000000e001',
  '01920000-0000-7000-8000-0000000000a1', '01920000-0000-7000-8000-0000000000c1');
select is(
  (select kept_previous_game_id from public.game_merges where id = '01920000-0000-7000-8000-00000000e001'),
  '01920000-0000-7000-8000-0000000000a1'::uuid,
  'a fusão guarda o jogo anterior do mantido'
);

reset role;
set local role authenticated;
set local request.jwt.claims to '{"sub": "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb", "role": "authenticated"}';
select throws_ok(
  $$ select public.revert_merge('01920000-0000-7000-8000-00000000e001') $$,
  'P0002', 'fusão não encontrada', 'B não desfaz a fusão de A'
);

reset role;
set local role authenticated;
set local request.jwt.claims to '{"sub": "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa", "role": "authenticated"}';
select lives_ok(
  $$ select public.revert_merge('01920000-0000-7000-8000-00000000e001') $$,
  'A desfaz a própria fusão'
);
select is(
  (select game_id from public.user_games where id = '01920000-0000-7000-8000-00000000a001'),
  '01920000-0000-7000-8000-0000000000a1'::uuid,
  'o user_game volta ao jogo manual'
);
select is(
  (select merged_into_game_id from public.games where id = '01920000-0000-7000-8000-0000000000a1'),
  null::uuid,
  'o jogo manual deixa de estar fundido'
);
select is(
  (select count(*) from public.game_sessions where user_game_id = '01920000-0000-7000-8000-00000000a001'),
  1::bigint,
  'a jornada continua no mesmo user_game'
);
select ok(
  (select reverted_at is not null from public.game_merges where id = '01920000-0000-7000-8000-00000000e001'),
  'reverted_at registrado (auditoria preservada)'
);
select lives_ok(
  $$ select public.revert_merge('01920000-0000-7000-8000-00000000e001') $$,
  'idempotência: desfazer de novo não falha'
);
select lives_ok(
  $$ select public.merge_game('01920000-0000-7000-8000-00000000e002',
       '01920000-0000-7000-8000-0000000000a1', '01920000-0000-7000-8000-0000000000c1') $$,
  'depois de desfeita, a fusão pode ser refeita'
);

-- Os dois na biblioteca: o descartado volta com o que era dele -----------------------------------------

insert into public.games (id, owner_user_id, title)
values ('01920000-0000-7000-8000-0000000000a2', 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', 'hades (manual)');
insert into public.user_games (id, game_id, status) values
  ('01920000-0000-7000-8000-00000000a002', '01920000-0000-7000-8000-0000000000a2', 'PLAYING'),
  ('01920000-0000-7000-8000-00000000a003', '01920000-0000-7000-8000-0000000000c2', 'BACKLOG');
insert into public.game_sessions (id, user_game_id, duration_seconds)
values ('01920000-0000-7000-8000-00000000f002', '01920000-0000-7000-8000-00000000a002', 1200);
insert into public.user_game_private_notes (id, user_game_id, body) values
  ('01920000-0000-7000-8000-00000000d002', '01920000-0000-7000-8000-00000000a002', 'nota do manual'),
  ('01920000-0000-7000-8000-00000000d003', '01920000-0000-7000-8000-00000000a003', 'nota do catálogo');
insert into public.user_game_platforms (id, user_game_id, platform_id)
select '01920000-0000-7000-8000-00000000b002', '01920000-0000-7000-8000-00000000a002', id from public.platforms where slug = 'epic';

select public.merge_game('01920000-0000-7000-8000-00000000e003',
  '01920000-0000-7000-8000-0000000000a2', '01920000-0000-7000-8000-0000000000c2',
  '01920000-0000-7000-8000-00000000a003');
select is(
  (select user_game_id from public.game_sessions where id = '01920000-0000-7000-8000-00000000f002'),
  '01920000-0000-7000-8000-00000000a003'::uuid,
  'fusão: a sessão do descartado foi para o mantido'
);

select lives_ok(
  $$ select public.revert_merge('01920000-0000-7000-8000-00000000e003') $$,
  'desfaz a fusão com descartado'
);
select is(
  (select deleted_at from public.user_games where id = '01920000-0000-7000-8000-00000000a002'),
  null::timestamptz,
  'o descartado sai da lixeira'
);
select is(
  (select game_id from public.user_games where id = '01920000-0000-7000-8000-00000000a002'),
  '01920000-0000-7000-8000-0000000000a2'::uuid,
  'o descartado continua apontando para o jogo manual'
);
select is(
  (select user_game_id from public.game_sessions where id = '01920000-0000-7000-8000-00000000f002'),
  '01920000-0000-7000-8000-00000000a002'::uuid,
  'a sessão volta para o descartado'
);
select is(
  (select user_game_id from public.user_game_platforms where id = '01920000-0000-7000-8000-00000000b002'),
  '01920000-0000-7000-8000-00000000a002'::uuid,
  'a plataforma movida volta'
);
select results_eq(
  $$ select to_status::text from public.user_game_status_events
     where user_game_id = '01920000-0000-7000-8000-00000000a002' $$,
  $$ values ('PLAYING'::text) $$,
  'o histórico de status volta (exceção auditada)'
);
select results_eq(
  $$ select body, deleted_at is null from public.user_game_private_notes
     where id = '01920000-0000-7000-8000-00000000d002' $$,
  $$ values ('nota do manual'::text, true) $$,
  'a nota do descartado volta ativa'
);
select is(
  (select game_id from public.user_games where id = '01920000-0000-7000-8000-00000000a003'),
  '01920000-0000-7000-8000-0000000000c2'::uuid,
  'o mantido continua no catálogo'
);
select is(
  (select count(*) from public.game_sessions where user_game_id = '01920000-0000-7000-8000-00000000a003'),
  0::bigint,
  'nada do descartado fica no mantido'
);

-- Lixeira expirada: recusa sem mexer em nada --------------------------------------------------------

insert into public.games (id, owner_user_id, title)
values ('01920000-0000-7000-8000-0000000000a3', 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', 'inside (manual)');
insert into public.user_games (id, game_id) values
  ('01920000-0000-7000-8000-00000000a004', '01920000-0000-7000-8000-0000000000a3'),
  ('01920000-0000-7000-8000-00000000a005', '01920000-0000-7000-8000-0000000000c3');
select public.merge_game('01920000-0000-7000-8000-00000000e004',
  '01920000-0000-7000-8000-0000000000a3', '01920000-0000-7000-8000-0000000000c3',
  '01920000-0000-7000-8000-00000000a005');

reset role;
update public.user_games set deleted_at = now() - interval '31 days'
where id = '01920000-0000-7000-8000-00000000a004';
set local role authenticated;
set local request.jwt.claims to '{"sub": "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa", "role": "authenticated"}';

select throws_ok(
  $$ select public.revert_merge('01920000-0000-7000-8000-00000000e004') $$,
  'P0001', 'prazo de 30 dias da lixeira expirou', 'depois de 30 dias o descartado não volta'
);
select is(
  (select merged_into_game_id from public.games where id = '01920000-0000-7000-8000-0000000000a3'),
  '01920000-0000-7000-8000-0000000000c3'::uuid,
  'recusa sem efeito parcial'
);
select is(
  (select reverted_at from public.game_merges where id = '01920000-0000-7000-8000-00000000e004'),
  null::timestamptz,
  'a fusão segue ativa'
);

select * from finish();
rollback;
