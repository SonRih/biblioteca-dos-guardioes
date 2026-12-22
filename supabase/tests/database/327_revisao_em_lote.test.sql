-- Fase 14.2D (ADR-074): "Revisar o que entrou". Só os jogos do dono, limites, idempotência e desfazer.

begin;

select plan(22);

insert into auth.users (id, email) values
  ('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', 'a@teste.local'),
  ('bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb', 'b@teste.local');
insert into public.games (id, title) values
  ('01920000-0000-7000-8000-000000327001', 'Alan Wake'),
  ('01920000-0000-7000-8000-000000327002', 'Just Cause 3'),
  ('01920000-0000-7000-8000-000000327003', 'Jogo do B');

set local role authenticated;
set local request.jwt.claims to '{"sub": "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa", "role": "authenticated"}';
select public.add_to_library('01920000-0000-7000-8000-00000000a001', '01920000-0000-7000-8000-000000327001');
select public.add_to_library('01920000-0000-7000-8000-00000000a002', '01920000-0000-7000-8000-000000327002');
set local request.jwt.claims to '{"sub": "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb", "role": "authenticated"}';
select public.add_to_library('01920000-0000-7000-8000-00000000b001', '01920000-0000-7000-8000-000000327003');

-- Como a importação grava: origin IMPORT, conclusão e companheiro, status ainda Na fila.
reset role;
update public.user_games set origin = 'IMPORT' where id in
  ('01920000-0000-7000-8000-00000000a001', '01920000-0000-7000-8000-00000000a002', '01920000-0000-7000-8000-00000000b001');
insert into public.game_completions (id, user_id, user_game_id, completed_on, date_precision, origin, mode, duration_seconds)
values
  ('01920000-0000-7000-8000-00000000c001', 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', '01920000-0000-7000-8000-00000000a001', '2026-01-31', 'DAY', 'IMPORT', 'SOLO', null),
  ('01920000-0000-7000-8000-00000000c002', 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', '01920000-0000-7000-8000-00000000a002', '2026-01-26', 'DAY', 'IMPORT', 'COOP_ONLINE', 18000),
  ('01920000-0000-7000-8000-00000000c003', 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', '01920000-0000-7000-8000-00000000a002', '2026-02-10', 'DAY', 'IMPORT', 'COOP_ONLINE', 3600);
insert into public.completion_participants (id, user_id, completion_id, kind, display_name, origin)
values ('01920000-0000-7000-8000-00000000d001', 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', '01920000-0000-7000-8000-00000000c001', 'GUEST', 'Gih', 'IMPORT');
-- Biblioteca de antes da 14.6 (ADR-083): hoje a conclusão já leva a Concluído; aqui os jogos voltam a
-- "Na fila" para exercitar a revisão dos dados antigos.
update public.user_games set status = 'BACKLOG' where id in
  ('01920000-0000-7000-8000-00000000a001', '01920000-0000-7000-8000-00000000a002');
set local role authenticated;
set local request.jwt.claims to '{"sub": "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa", "role": "authenticated"}';

-- Tabela e filtros.
select is((public.review_items() ->> 'total')::int, 2, 'só os jogos importados do dono (o do B nunca aparece)');
select is((public.review_items() -> 'counts' ->> 'backlog_with_completion')::int, 2, 'filtro "Na fila com conclusão"');
select is((public.review_items('solo_with_companions') ->> 'total')::int, 1, 'solo com companheiros: o Alan Wake');
select is((public.review_items('coop_no_companions') ->> 'total')::int, 1, 'co-op sem companheiros: o Just Cause 3');
select is((public.review_items('no_rating') ->> 'total')::int, 2, 'sem nota');
select is((public.review_items('no_time') ->> 'total')::int, 1, 'sem tempo: o Alan Wake');
select is((public.review_items('manual_no_cover') ->> 'total')::int, 0, 'nenhum manual sem capa');
select throws_ok($$ select public.review_items('nada') $$, '22023', null, 'filtro inválido');

-- Aplicar em lote: status, nota, visibilidade.
create temp table r1 as
select public.review_apply(
  array['01920000-0000-7000-8000-00000000a001', '01920000-0000-7000-8000-00000000a002', '01920000-0000-7000-8000-00000000b001']::uuid[],
  '{"status": "COMPLETED", "rating": 8.5, "visibility": "FRIENDS"}'::jsonb
) as r;
select is((select (r ->> 'changed')::int from r1), 2, 'muda os 2 do dono');
select is((select (r ->> 'skipped')::int from r1), 1, 'o jogo do B é descartado e contado');
select is((select status::text from public.user_games where id = '01920000-0000-7000-8000-00000000a001'), 'COMPLETED', 'Na fila com conclusão vira Concluído');
select is((select rating from public.user_games where id = '01920000-0000-7000-8000-00000000a002'), 8.5, 'nota aplicada');
reset role;
select is((select status::text from public.user_games where id = '01920000-0000-7000-8000-00000000b001'), 'BACKLOG', 'jogo de outro usuário não muda (RLS e checagem do dono)');
set local role authenticated;

-- Idempotência: repetir não muda nada.
select is(
  (public.review_apply(array['01920000-0000-7000-8000-00000000a001']::uuid[], '{"status": "COMPLETED", "rating": 8.5}'::jsonb) ->> 'changed')::int,
  0, 'repetir a mesma mudança não altera nada'
);

-- Modo, companheiros e tempo.
select is(
  (public.review_apply(array['01920000-0000-7000-8000-00000000a001']::uuid[], '{"mode": "COOP_ONLINE", "duration_seconds": 22800}'::jsonb) ->> 'changed')::int,
  1, 'modo e tempo do Alan Wake'
);
select is((select duration_seconds from public.game_completions where id = '01920000-0000-7000-8000-00000000c001'), 22800, 'tempo gravado na conclusão');
select is(
  (public.review_apply(array['01920000-0000-7000-8000-00000000a002']::uuid[], '{"duration_seconds": 7200}'::jsonb) ->> 'ambiguous')::int,
  1, 'tempo em jogo com duas conclusões não é adivinhado'
);
create temp table r2 as
select public.review_apply(array['01920000-0000-7000-8000-00000000a002']::uuid[], '{"companions": ["Sônia", "sonia"]}'::jsonb) as r;
select is((select jsonb_array_length(r -> 'added_participants') from r2), 2, 'um companheiro (sem repetir por grafia) em cada uma das 2 conclusões');

-- Limites e validações.
select throws_ok($$ select public.review_apply(array[]::uuid[], '{"status": "BACKLOG"}'::jsonb) $$, '22023', null, 'lista vazia');
select throws_ok($$ select public.review_apply(array['01920000-0000-7000-8000-00000000a001']::uuid[], '{"rating": 8.3}'::jsonb) $$, '22023', null, 'nota só em meio ponto');

-- Desfazer.
select is(
  public.review_undo((select r -> 'previous' from r1), null), 2, 'desfazer devolve os 2 jogos'
);
select is((select status::text from public.user_games where id = '01920000-0000-7000-8000-00000000a001'), 'BACKLOG', 'desfazer devolve o status');

select * from finish();
rollback;
