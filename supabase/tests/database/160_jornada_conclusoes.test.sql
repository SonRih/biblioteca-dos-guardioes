-- Fase 5A: save_completion, participantes por nome, replay e data do fato (ADR-012/013/014, doc 06 §1–3).

begin;

select plan(37);

insert into auth.users (id, email) values
  ('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', 'a@teste.local'),
  ('bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb', 'b@teste.local');
insert into public.games (id, title) values
  ('01920000-0000-7000-8000-0000000000c1', 'Alan Wake'),
  ('01920000-0000-7000-8000-0000000000c2', 'Green Hell');

-- Permissões -------------------------------------------------------------------------------------

select ok(
  has_function_privilege('authenticated',
    'public.save_completion(uuid, uuid, public.date_precision, date, public.completion_kind, public.play_mode, uuid, integer, numeric, text, public.visibility, text[], boolean, uuid[], text)',
    'execute'),
  'authenticated pode chamar save_completion'
);
select ok(
  not has_function_privilege('anon',
    'public.save_completion(uuid, uuid, public.date_precision, date, public.completion_kind, public.play_mode, uuid, integer, numeric, text, public.visibility, text[], boolean, uuid[], text)',
    'execute'),
  'anon não chama save_completion'
);

set local role authenticated;
set local request.jwt.claims to '{"sub": "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa", "role": "authenticated"}';

insert into public.user_games (id, game_id, status)
values ('01920000-0000-7000-8000-00000000a001', '01920000-0000-7000-8000-0000000000c1', 'PLAYING');
insert into public.user_games (id, game_id)
values ('01920000-0000-7000-8000-00000000a002', '01920000-0000-7000-8000-0000000000c2');

-- Criar: conclusão com data parcial, participantes e status ------------------------------------------

select lives_ok(
  $$ select public.save_completion(
       '01920000-0000-7000-8000-00000000c001', '01920000-0000-7000-8000-00000000a001', 'YEAR', '2012-01-01',
       p_mode => 'SOLO', p_duration_seconds => 36000, p_rating => 9::smallint, p_notes => 'Primeira vez.') $$,
  'cria uma conclusão com data parcial (ano)'
);
select results_eq(
  $$ select status::text from public.user_games where id = '01920000-0000-7000-8000-00000000a001' $$,
  $$ values ('COMPLETED'::text) $$,
  'criar marca o jogo como COMPLETED'
);
select results_eq(
  $$ select to_status::text, local_date, date_precision::text from public.user_game_status_events
     where user_game_id = '01920000-0000-7000-8000-00000000a001' and to_status = 'COMPLETED' $$,
  $$ values ('COMPLETED'::text, '2012-01-01'::date, 'YEAR'::text) $$,
  'o evento de status é datado pela conclusão, com a mesma precisão'
);
select throws_ok(
  $$ select public.save_completion(
       '01920000-0000-7000-8000-00000000c009', '01920000-0000-7000-8000-00000000a001', 'MONTH', '2021-03-15') $$,
  '23514', null, 'mês precisa ser normalizado para o dia 1'
);
select throws_ok(
  $$ select public.save_completion(
       '01920000-0000-7000-8000-00000000c009', '01920000-0000-7000-8000-00000000a001', 'UNKNOWN', '2021-03-01') $$,
  '23514', null, '"não lembro" não tem data'
);
select throws_ok(
  $$ select public.save_completion(
       '01920000-0000-4000-8000-00000000c009', '01920000-0000-7000-8000-00000000a001', 'UNKNOWN') $$,
  '22023', 'p_completion_id deve ser UUID v7', 'id precisa ser UUID v7'
);

-- Replay: rejogar e concluir de novo sem tocar na anterior ----------------------------------------------

select lives_ok(
  $$ select public.set_status('01920000-0000-7000-8000-00000000a001', 'PLAYING', '01920000-0000-7000-8000-00000000e001') $$,
  'rejogar: COMPLETED → PLAYING'
);
select results_eq(
  $$ select status::text, (select count(*) from public.game_completions c
       where c.user_game_id = ug.id and c.deleted_at is null)
     from public.user_games ug where ug.id = '01920000-0000-7000-8000-00000000a001' $$,
  $$ values ('PLAYING'::text, 1::bigint) $$,
  'rejogando = PLAYING com conclusão (derivado; a conclusão continua)'
);

create temporary table _antes on commit drop as
  select id, updated_at, row_version from public.game_completions where id = '01920000-0000-7000-8000-00000000c001';
grant select on _antes to authenticated;

select lives_ok(
  $$ select public.save_completion(
       '01920000-0000-7000-8000-00000000c002', '01920000-0000-7000-8000-00000000a001', 'DAY', '2026-10-10',
       p_mode => 'COOP_ONLINE', p_participants => array['Leo', '  Bia ', 'leo', '', null]) $$,
  'conclui de novo em co-op, com participantes por nome'
);
select results_eq(
  $$ select status::text from public.user_games where id = '01920000-0000-7000-8000-00000000a001' $$,
  $$ values ('COMPLETED'::text) $$,
  'concluir o replay volta para COMPLETED'
);
select results_eq(
  $$ select c.row_version, c.updated_at = a.updated_at
     from public.game_completions c join _antes a on a.id = c.id $$,
  $$ values (1, true) $$,
  'a conclusão anterior não é tocada'
);
select results_eq(
  $$ select display_name, kind::text from public.completion_participants
     where completion_id = '01920000-0000-7000-8000-00000000c002' and deleted_at is null order by display_name $$,
  $$ values ('Bia'::text, 'GUEST'::text), ('Leo'::text, 'GUEST'::text) $$,
  'nomes aparados, sem vazios e sem repetir (ignorando maiúsculas)'
);

-- Idempotência e edição ------------------------------------------------------------------------------------

select lives_ok(
  $$ select public.save_completion(
       '01920000-0000-7000-8000-00000000c002', '01920000-0000-7000-8000-00000000a001', 'DAY', '2026-10-10',
       p_mode => 'COOP_ONLINE', p_participants => array['Leo', 'Bia']) $$,
  'reenviar a mesma conclusão não falha'
);
select is(
  (select count(*) from public.completion_participants where completion_id = '01920000-0000-7000-8000-00000000c002'),
  2::bigint,
  'reenvio não duplica participantes'
);
select is(
  (select count(*) from public.game_completions where user_game_id = '01920000-0000-7000-8000-00000000a001'),
  2::bigint,
  'reenvio não duplica a conclusão'
);
select lives_ok(
  $$ select public.save_completion(
       '01920000-0000-7000-8000-00000000c002', '01920000-0000-7000-8000-00000000a001', 'MONTH', '2026-10-01',
       p_kind => 'MAIN_PLUS_EXTRAS', p_mode => 'COOP_LOCAL', p_duration_seconds => 7200, p_rating => 10::smallint,
       p_notes => 'Com a galera.', p_participants => array['LEO', 'Rafa']) $$,
  'edita campos e troca participantes'
);
select results_eq(
  $$ select c.date_precision::text, c.completed_on, c.kind::text, c.mode::text, c.duration_seconds, c.rating, n.body
     from public.game_completions c left join public.completion_notes n on n.completion_id = c.id
     where c.id = '01920000-0000-7000-8000-00000000c002' $$,
  $$ values ('MONTH'::text, '2026-10-01'::date, 'MAIN_PLUS_EXTRAS'::text, 'COOP_LOCAL'::text, 7200, 10::numeric,
             'Com a galera.'::text) $$,
  'a edição grava os campos (observação na tabela própria, ADR-055)'
);
select results_eq(
  $$ select display_name from public.completion_participants
     where completion_id = '01920000-0000-7000-8000-00000000c002' and deleted_at is null order by display_name $$,
  $$ values ('LEO'::text), ('Rafa'::text) $$,
  'quem continua tem a grafia atualizada; quem entrou é criado'
);
select results_eq(
  $$ select display_name, deleted_batch_id is not null from public.completion_participants
     where completion_id = '01920000-0000-7000-8000-00000000c002' and deleted_at is not null $$,
  $$ values ('Bia'::text, true) $$,
  'quem saiu vai para a lixeira, desfazível pelo lote'
);
select lives_ok(
  $$ select public.save_completion(
       '01920000-0000-7000-8000-00000000c002', '01920000-0000-7000-8000-00000000a001', 'MONTH', '2026-10-01',
       p_kind => 'MAIN_PLUS_EXTRAS', p_mode => 'COOP_LOCAL') $$,
  'sem p_participants os participantes ficam como estão'
);
select is(
  (select count(*) from public.completion_participants
   where completion_id = '01920000-0000-7000-8000-00000000c002' and deleted_at is null),
  2::bigint,
  'participantes mantidos'
);
select throws_ok(
  $$ select public.save_completion(
       '01920000-0000-7000-8000-00000000c002', '01920000-0000-7000-8000-00000000a001', 'MONTH', '2026-10-01',
       p_participants => array(select 'Pessoa ' || g from generate_series(1, 21) g)) $$,
  '22023', 'no máximo 20 participantes por conclusão', 'limite de 20 participantes'
);
select throws_ok(
  $$ select public.save_completion(
       '01920000-0000-7000-8000-00000000c002', '01920000-0000-7000-8000-00000000a001', 'MONTH', '2026-10-01',
       p_participants => array['Nome' || chr(10) || 'quebrado']) $$,
  '23514', null, 'nome com caractere de controle é rejeitado'
);
select throws_ok(
  $$ select public.save_completion(
       '01920000-0000-7000-8000-00000000c002', '01920000-0000-7000-8000-00000000a001', 'MONTH', '2026-10-01',
       p_participants => array[repeat('x', 81)]) $$,
  '23514', null, 'nome com mais de 80 caracteres é rejeitado'
);

-- Conclusão antiga também leva a Concluído (ADR-083) ------------------------------------------------------------------------

select lives_ok(
  $$ select public.save_completion(
       '01920000-0000-7000-8000-00000000c003', '01920000-0000-7000-8000-00000000a002', 'UNKNOWN',
       p_mark_completed => false) $$,
  'registra conclusão "não lembro" (p_mark_completed é ignorado desde a 14.6)'
);
select results_eq(
  $$ select status::text from public.user_games where id = '01920000-0000-7000-8000-00000000a002' $$,
  $$ values ('COMPLETED'::text) $$,
  'ADR-083: toda conclusão leva o jogo a Concluído'
);

-- Lixeira: com duas conclusões, apagar uma não exige novo status ------------------------------------------------

select lives_ok(
  $$ select public.trash_item('completion', '01920000-0000-7000-8000-00000000c001') $$,
  'com outra conclusão ativa, apagar uma não pede novo status'
);
select throws_ok(
  $$ select public.save_completion(
       '01920000-0000-7000-8000-00000000c001', '01920000-0000-7000-8000-00000000a001', 'UNKNOWN') $$,
  'P0002', 'conclusão não encontrada', 'conclusão na lixeira não é editada'
);
select throws_ok(
  $$ select public.trash_item('completion', '01920000-0000-7000-8000-00000000c002') $$,
  '23514', null, 'a última conclusão de um jogo COMPLETED exige novo status'
);

-- Isolamento A × B -----------------------------------------------------------------------------------------------

reset role;
set local role authenticated;
set local request.jwt.claims to '{"sub": "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb", "role": "authenticated"}';

select throws_ok(
  $$ select public.save_completion(
       '01920000-0000-7000-8000-00000000c002', '01920000-0000-7000-8000-00000000a001', 'UNKNOWN',
       p_participants => array['Intruso']) $$,
  '23505', null, 'B não edita a conclusão de A'
);
select throws_ok(
  $$ select public.save_completion(
       '01920000-0000-7000-8000-00000000c010', '01920000-0000-7000-8000-00000000a001', 'UNKNOWN') $$,
  'P0002', null, 'B não cria conclusão no jogo de A'
);
select is_empty(
  $$ select 1 from public.completion_participants where completion_id = '01920000-0000-7000-8000-00000000c002' $$,
  'B não lê os participantes por nome de A'
);

reset role;
set local role anon;
set local request.jwt.claims to '{"role": "anon"}';
select throws_ok(
  $$ select public.save_completion(
       '01920000-0000-7000-8000-00000000c011', '01920000-0000-7000-8000-00000000a001', 'UNKNOWN') $$,
  '42501', null, 'anônimo não chama save_completion'
);

-- Data do fato nas mudanças de status (pendência da Fase 4) ------------------------------------------------------

reset role;
set local role authenticated;
set local request.jwt.claims to '{"sub": "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa", "role": "authenticated"}';

select public.set_status('01920000-0000-7000-8000-00000000a002', 'PLAYING', '01920000-0000-7000-8000-00000000e002',
  p_local_date => '2015-01-01', p_date_precision => 'YEAR');
select results_eq(
  $$ select local_date, date_precision::text from public.user_game_status_events
     where id = '01920000-0000-7000-8000-00000000e002' $$,
  $$ values ('2015-01-01'::date, 'YEAR'::text) $$,
  '"comecei em 2015": o evento guarda a data do fato e a precisão'
);
select public.set_status('01920000-0000-7000-8000-00000000a002', 'ON_HOLD', '01920000-0000-7000-8000-00000000e003',
  p_hold_reason => 'WAITING_GROUP', p_date_precision => 'UNKNOWN');
select results_eq(
  $$ select local_date is null, date_precision::text from public.user_game_status_events
     where id = '01920000-0000-7000-8000-00000000e003' $$,
  $$ values (true, 'UNKNOWN'::text) $$,
  '"não lembro": o evento fica sem data'
);

select * from finish();

rollback;
