-- merge_game (ADR-011 item 5, doc 06 §8, doc 18 regra 9).

begin;

select plan(24);

insert into auth.users (id, email) values
  ('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', 'a@teste.local'),
  ('bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb', 'b@teste.local');
insert into public.games (id, title) values
  ('01920000-0000-7000-8000-0000000000c1', 'Hades'),
  ('01920000-0000-7000-8000-0000000000c2', 'Celeste');

set local role authenticated;
set local request.jwt.claims to '{"sub": "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa", "role": "authenticated"}';

-- Caso simples: só o manual está na biblioteca --------------------------------------------------

insert into public.games (id, owner_user_id, title)
values ('01920000-0000-7000-8000-0000000000a1', 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', 'hades (manual)');
insert into public.user_games (id, game_id) values ('01920000-0000-7000-8000-00000000a001', '01920000-0000-7000-8000-0000000000a1');
insert into public.game_sessions (id, user_game_id, duration_seconds)
values ('01920000-0000-7000-8000-00000000f001', '01920000-0000-7000-8000-00000000a001', 600);

select lives_ok(
  $$ select public.merge_game('01920000-0000-7000-8000-00000000e001',
       '01920000-0000-7000-8000-0000000000a1', '01920000-0000-7000-8000-0000000000c1') $$,
  'funde o jogo manual no catálogo'
);
select is(
  (select game_id from public.user_games where id = '01920000-0000-7000-8000-00000000a001'),
  '01920000-0000-7000-8000-0000000000c1'::uuid,
  'o user_game passa a apontar para o catálogo'
);
select is(
  (select count(*) from public.game_sessions where user_game_id = '01920000-0000-7000-8000-00000000a001'),
  1::bigint,
  'a jornada continua no mesmo user_game (não se move)'
);
select is(
  (select merged_into_game_id from public.games where id = '01920000-0000-7000-8000-0000000000a1'),
  '01920000-0000-7000-8000-0000000000c1'::uuid,
  'o jogo manual fica marcado como fundido'
);
select results_eq(
  $$ select from_game_id, to_game_id, kept_user_game_id, discarded_user_game_id
     from public.game_merges where id = '01920000-0000-7000-8000-00000000e001' $$,
  $$ values ('01920000-0000-7000-8000-0000000000a1'::uuid, '01920000-0000-7000-8000-0000000000c1'::uuid,
             '01920000-0000-7000-8000-00000000a001'::uuid, null::uuid) $$,
  'fusão registrada em game_merges'
);
select lives_ok(
  $$ select public.merge_game('01920000-0000-7000-8000-00000000e001',
       '01920000-0000-7000-8000-0000000000a1', '01920000-0000-7000-8000-0000000000c1') $$,
  'idempotência: reenviar a mesma fusão não falha'
);
select is((select count(*) from public.game_merges), 1::bigint, 'idempotência: a fusão não é duplicada');
select throws_ok(
  $$ select public.merge_game('01920000-0000-7000-8000-00000000e002',
       '01920000-0000-7000-8000-0000000000a1', '01920000-0000-7000-8000-0000000000c2') $$,
  'P0001', null, 'jogo já fundido não é fundido de novo'
);

-- Conflito: o manual e o de catálogo estão na biblioteca ------------------------------------------

insert into public.games (id, owner_user_id, title)
values ('01920000-0000-7000-8000-0000000000a2', 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', 'celeste (manual)');
insert into public.user_games (id, game_id, status) values ('01920000-0000-7000-8000-00000000a002', '01920000-0000-7000-8000-0000000000a2', 'PLAYING');
insert into public.user_games (id, game_id) values ('01920000-0000-7000-8000-00000000a003', '01920000-0000-7000-8000-0000000000c2');
select public.complete_game('01920000-0000-7000-8000-00000000a002', '01920000-0000-7000-8000-00000000c001', 'YEAR', '2019-01-01');
insert into public.game_sessions (id, user_game_id, duration_seconds)
values ('01920000-0000-7000-8000-00000000f002', '01920000-0000-7000-8000-00000000a002', 1200);
insert into public.playtime_snapshots (id, user_game_id, source, total_seconds)
values ('01920000-0000-7000-8000-00000000f003', '01920000-0000-7000-8000-00000000a002', 'MANUAL', 3600),
       ('01920000-0000-7000-8000-00000000f004', '01920000-0000-7000-8000-00000000a003', 'MANUAL', 7200);
insert into public.user_game_private_notes (id, user_game_id, body) values
  ('01920000-0000-7000-8000-00000000f005', '01920000-0000-7000-8000-00000000a002', 'nota do manual'),
  ('01920000-0000-7000-8000-00000000f006', '01920000-0000-7000-8000-00000000a003', 'nota do catálogo');

select throws_ok(
  $$ select public.merge_game('01920000-0000-7000-8000-00000000e003',
       '01920000-0000-7000-8000-0000000000a2', '01920000-0000-7000-8000-0000000000c2') $$,
  '22023', null, 'com os dois na biblioteca, é preciso escolher qual manter'
);
select lives_ok(
  $$ select public.merge_game('01920000-0000-7000-8000-00000000e003',
       '01920000-0000-7000-8000-0000000000a2', '01920000-0000-7000-8000-0000000000c2',
       '01920000-0000-7000-8000-00000000a003') $$,
  'funde mantendo o registro do catálogo'
);
select is(
  (select count(*) from public.game_completions where user_game_id = '01920000-0000-7000-8000-00000000a003'),
  1::bigint,
  'conclusões do descartado são reatribuídas ao mantido'
);
select is(
  (select count(*) from public.game_sessions where user_game_id = '01920000-0000-7000-8000-00000000a003'),
  1::bigint,
  'sessões do descartado são reatribuídas ao mantido'
);
select is(
  (select count(*) from public.user_game_status_events where user_game_id = '01920000-0000-7000-8000-00000000a003'),
  -- inicial do mantido + inicial e conclusão do descartado + Concluído do mantido ao receber a
  -- conclusão (ADR-083)
  4::bigint,
  'eventos de status do descartado (exceção auditada) vão para o mantido'
);
select is(
  (select count(*) from public.playtime_snapshots where user_game_id = '01920000-0000-7000-8000-00000000a003'),
  1::bigint,
  'snapshot do mesmo dia e fonte não duplica: fica o do mantido'
);
select is(
  (select body from public.user_game_private_notes where user_game_id = '01920000-0000-7000-8000-00000000a003'),
  'nota do catálogo' || chr(10) || chr(10) || 'nota do manual',
  'nota privada do descartado é anexada à do mantido'
);
select ok(
  (select deleted_at is not null and deleted_batch_id is not null
   from public.user_games where id = '01920000-0000-7000-8000-00000000a002'),
  'o user_game descartado vai para a lixeira'
);
select is(
  (select discarded_user_game_id from public.game_merges where id = '01920000-0000-7000-8000-00000000e003'),
  '01920000-0000-7000-8000-00000000a002'::uuid,
  'o descartado fica registrado na fusão'
);
select throws_ok(
  $$ update public.user_game_status_events set user_game_id = '01920000-0000-7000-8000-00000000a002'
     where user_game_id = '01920000-0000-7000-8000-00000000a003' $$,
  '42501', null, 'fora da fusão, eventos continuam inalteráveis'
);
reset role;
select throws_ok(
  $$ update public.user_game_status_events set note = 'x' where user_game_id = '01920000-0000-7000-8000-00000000a003' $$,
  'P0001', null, 'a exceção da fusão não vaza para depois da RPC'
);

-- Validações e isolamento ------------------------------------------------------------------------

set local role authenticated;
set local request.jwt.claims to '{"sub": "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa", "role": "authenticated"}';
insert into public.games (id, owner_user_id, title)
values ('01920000-0000-7000-8000-0000000000a3', 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', 'outro manual');

select throws_ok(
  $$ select public.merge_game('01920000-0000-7000-8000-00000000e004',
       '01920000-0000-7000-8000-0000000000a3', '01920000-0000-7000-8000-0000000000a1') $$,
  'P0002', null, 'destino precisa ser do catálogo'
);
select throws_ok(
  $$ select public.merge_game('01920000-0000-7000-8000-00000000e005',
       '01920000-0000-7000-8000-0000000000c1', '01920000-0000-7000-8000-0000000000c2') $$,
  'P0002', null, 'origem precisa ser jogo manual do próprio usuário'
);

set local request.jwt.claims to '{"sub": "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb", "role": "authenticated"}';
select throws_ok(
  $$ select public.merge_game('01920000-0000-7000-8000-00000000eb01',
       '01920000-0000-7000-8000-0000000000a3', '01920000-0000-7000-8000-0000000000c1') $$,
  'P0002', null, 'B não funde o jogo manual de A'
);
select throws_ok(
  $$ select public.merge_game('01920000-0000-7000-8000-00000000e001',
       '01920000-0000-7000-8000-0000000000a1', '01920000-0000-7000-8000-0000000000c1') $$,
  '23505', null, 'B não lê a fusão de A pela chave de idempotência'
);

set local role anon;
set local request.jwt.claims to '{"role": "anon"}';
select throws_ok(
  $$ select public.merge_game('01920000-0000-7000-8000-00000000ef01',
       '01920000-0000-7000-8000-0000000000a3', '01920000-0000-7000-8000-0000000000c1') $$,
  '42501', null, 'anônimo não executa merge_game'
);

select * from finish();

rollback;
