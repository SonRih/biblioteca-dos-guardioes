-- Lixeira: trash_item e restore_trash (ADR-019, doc 06 §12, ADR-012 item 4).

begin;

select plan(26);

insert into auth.users (id, email) values
  ('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', 'a@teste.local'),
  ('bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb', 'b@teste.local');
insert into public.games (id, title) values
  ('01920000-0000-7000-8000-0000000000c1', 'Hades'),
  ('01920000-0000-7000-8000-0000000000c2', 'Celeste');

set local role authenticated;
set local request.jwt.claims to '{"sub": "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa", "role": "authenticated"}';

insert into public.user_games (id, game_id) values ('01920000-0000-7000-8000-00000000a001', '01920000-0000-7000-8000-0000000000c1');
select public.complete_game('01920000-0000-7000-8000-00000000a001', '01920000-0000-7000-8000-00000000c001', 'UNKNOWN');
insert into public.completion_participants (id, completion_id, kind, display_name)
values ('01920000-0000-7000-8000-00000000d001', '01920000-0000-7000-8000-00000000c001', 'GUEST', 'Maria');
insert into public.game_sessions (id, user_game_id, duration_seconds) values
  ('01920000-0000-7000-8000-00000000f001', '01920000-0000-7000-8000-00000000a001', 600),
  ('01920000-0000-7000-8000-00000000f002', '01920000-0000-7000-8000-00000000a001', 900);
insert into public.game_moments (id, user_game_id, title, date_precision)
values ('01920000-0000-7000-8000-00000000b001', '01920000-0000-7000-8000-00000000a001', 'Primeira vitória', 'UNKNOWN');
insert into public.captures (id, user_game_id, completion_id, mime_type, size_bytes, date_precision)
values ('01920000-0000-7000-8000-00000000b002', '01920000-0000-7000-8000-00000000a001',
        '01920000-0000-7000-8000-00000000c001', 'image/png', 100, 'UNKNOWN');

create temporary table _lote (nome text primary key, id uuid);
grant all on _lote to authenticated;

-- Item avulso ------------------------------------------------------------------------------

insert into _lote select 'sessao', public.trash_item('session', '01920000-0000-7000-8000-00000000f001');
select ok((select deleted_at is not null from public.game_sessions where id = '01920000-0000-7000-8000-00000000f001'), 'sessão vai para a lixeira');
select is(
  public.trash_item('session', '01920000-0000-7000-8000-00000000f001'),
  (select id from _lote where nome = 'sessao'),
  'idempotência: apagar de novo devolve o mesmo lote'
);
select is((select count(*) from public.game_sessions where deleted_at is null), 1::bigint, 'a outra sessão continua');

-- Última conclusão de um jogo COMPLETED -------------------------------------------------------

select throws_ok(
  $$ select public.trash_item('completion', '01920000-0000-7000-8000-00000000c001') $$,
  '23514', null, 'apagar a última conclusão de jogo COMPLETED sem novo status falha'
);
select throws_ok(
  $$ select public.trash_item('completion', '01920000-0000-7000-8000-00000000c001', 'COMPLETED') $$,
  '23514', null, 'o novo status não pode ser COMPLETED'
);
select throws_ok(
  $$ select public.trash_item('session', '01920000-0000-7000-8000-00000000f002', 'PLAYING') $$,
  '22023', null, 'novo status só ao apagar conclusão'
);
insert into _lote select 'conclusao', public.trash_item('completion', '01920000-0000-7000-8000-00000000c001', 'ON_HOLD', 'TAKING_BREAK');
select results_eq(
  $$ select status::text, hold_reason::text from public.user_games where id = '01920000-0000-7000-8000-00000000a001' $$,
  $$ values ('ON_HOLD'::text, 'TAKING_BREAK'::text) $$,
  'com novo status na mesma chamada, a última conclusão vai para a lixeira'
);
select ok(
  (select deleted_batch_id = (select id from _lote where nome = 'conclusao')
   from public.completion_participants where id = '01920000-0000-7000-8000-00000000d001'),
  'participantes vão junto com a conclusão, no mesmo lote'
);
select ok(
  (select deleted_at is null and completion_id = '01920000-0000-7000-8000-00000000c001'
   from public.captures where id = '01920000-0000-7000-8000-00000000b002'),
  'captura vinculada continua existindo'
);
select is(
  public.restore_trash((select id from _lote where nome = 'conclusao')),
  2,
  'restaurar o lote traz conclusão e participante'
);
select is(public.restore_trash((select id from _lote where nome = 'conclusao')), 0, 'idempotência: restaurar de novo não faz nada');

-- user_game inteiro ---------------------------------------------------------------------------

insert into _lote select 'jogo', public.trash_item('user_game', '01920000-0000-7000-8000-00000000a001');
select is(
  (select count(*) from public.game_sessions where deleted_batch_id = (select id from _lote where nome = 'jogo'))
  + (select count(*) from public.game_completions where deleted_batch_id = (select id from _lote where nome = 'jogo'))
  + (select count(*) from public.completion_participants where deleted_batch_id = (select id from _lote where nome = 'jogo'))
  + (select count(*) from public.game_moments where deleted_batch_id = (select id from _lote where nome = 'jogo'))
  + (select count(*) from public.captures where deleted_batch_id = (select id from _lote where nome = 'jogo')),
  5::bigint,
  'apagar o jogo leva os filhos ativos no mesmo lote'
);
select is(
  (select deleted_batch_id from public.game_sessions where id = '01920000-0000-7000-8000-00000000f001'),
  (select id from _lote where nome = 'sessao'),
  'filho que já estava na lixeira mantém o próprio lote'
);
select throws_ok(
  $$ select public.set_status('01920000-0000-7000-8000-00000000a001', 'PLAYING', '01920000-0000-7000-8000-00000000e001') $$,
  'P0002', null, 'jogo na lixeira não muda de status'
);
select throws_ok(
  format('select public.restore_trash(%L)', (select id from _lote where nome = 'sessao')),
  'P0001', null, 'filho não volta com o pai na lixeira'
);
select lives_ok(
  $$ insert into public.user_games (id, game_id) values ('01920000-0000-7000-8000-00000000a002', '01920000-0000-7000-8000-0000000000c1') $$,
  'o mesmo jogo pode ser adicionado de novo enquanto o antigo está na lixeira'
);
select throws_ok(
  format('select public.restore_trash(%L)', (select id from _lote where nome = 'jogo')),
  '23505', null, 'restaurar conflita com o jogo readicionado'
);
reset role;
delete from public.user_games where id = '01920000-0000-7000-8000-00000000a002';
set local role authenticated;
set local request.jwt.claims to '{"sub": "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa", "role": "authenticated"}';

select is(public.restore_trash((select id from _lote where nome = 'jogo')), 6, 'desfazer restaura o jogo e todos os filhos do lote');
select results_eq(
  $$ select status::text from public.user_games where id = '01920000-0000-7000-8000-00000000a001' and deleted_at is null $$,
  $$ values ('ON_HOLD'::text) $$,
  'jogo restaurado com o estado de antes'
);
select is(public.restore_trash((select id from _lote where nome = 'sessao')), 1, 'com o pai de volta, o filho pode ser restaurado');

-- Prazo de 30 dias ----------------------------------------------------------------------------

insert into _lote select 'momento', public.trash_item('moment', '01920000-0000-7000-8000-00000000b001');
reset role;
update public.game_moments set deleted_at = now() - interval '31 days' where id = '01920000-0000-7000-8000-00000000b001';
set local role authenticated;
set local request.jwt.claims to '{"sub": "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa", "role": "authenticated"}';
select throws_ok(
  format('select public.restore_trash(%L)', (select id from _lote where nome = 'momento')),
  'P0001', null, 'após 30 dias o lote não é restaurado'
);

-- Isolamento e entradas inválidas --------------------------------------------------------------

select throws_ok($$ select public.trash_item('profiles', '01920000-0000-7000-8000-00000000a001') $$, '22023', null, 'entidade fora da lista é rejeitada');

set local request.jwt.claims to '{"sub": "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb", "role": "authenticated"}';
select throws_ok(
  $$ select public.trash_item('user_game', '01920000-0000-7000-8000-00000000a001') $$,
  'P0002', null, 'B não apaga o jogo de A'
);
select is(
  public.restore_trash((select id from _lote where nome = 'momento')),
  0,
  'B não restaura lote de A (nada acontece)'
);

reset role;
select ok(
  (select deleted_at is not null from public.game_moments where id = '01920000-0000-7000-8000-00000000b001'),
  'o momento de A continua na lixeira'
);
select ok(
  (select deleted_at is null from public.user_games where id = '01920000-0000-7000-8000-00000000a001'),
  'o jogo de A continua ativo'
);

select * from finish();

rollback;
