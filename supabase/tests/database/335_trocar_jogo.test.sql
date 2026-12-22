-- Fase 14.6D (ADR-084): trocar o jogo do catálogo de um registro (Tomb Raider 1996 → 2013).

begin;

select plan(14);

insert into auth.users (id, email) values
  ('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', 'a@teste.local'),
  ('bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb', 'b@teste.local');
insert into public.games (id, title, first_release_on, first_release_precision) values
  ('01920000-0000-7000-8000-000000335001', 'Tomb Raider', '1996-10-25', 'DAY'),
  ('01920000-0000-7000-8000-000000335002', 'Tomb Raider', '2013-03-05', 'DAY'),
  ('01920000-0000-7000-8000-000000335003', 'Hades', '2020-09-17', 'DAY');
insert into public.games (id, title, owner_user_id) values
  ('01920000-0000-7000-8000-000000335009', 'meu manual', 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa');

set local role authenticated;
set local request.jwt.claims to '{"sub": "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa", "role": "authenticated"}';

select public.add_to_library('01920000-0000-7000-8000-00000335a001', '01920000-0000-7000-8000-000000335001',
  p_status => 'COMPLETED', p_completion_id => '01920000-0000-7000-8000-00000335c001',
  p_completed_on => '2026-02-05', p_completed_precision => 'DAY');
select public.add_to_library('01920000-0000-7000-8000-00000335a003', '01920000-0000-7000-8000-000000335003');
select public.add_to_library('01920000-0000-7000-8000-00000335a009', '01920000-0000-7000-8000-000000335009');

-- Troca: o registro passa a ser do Tomb Raider de 2013, com a jornada junto.
select lives_ok(
  $$ select public.relink_game('01920000-0000-7000-8000-00000335e001',
       '01920000-0000-7000-8000-00000335a001', '01920000-0000-7000-8000-000000335002') $$,
  'troca o jogo do catálogo do registro'
);
select is((select game_id from public.user_games where id = '01920000-0000-7000-8000-00000335a001'),
  '01920000-0000-7000-8000-000000335002'::uuid, 'o mesmo registro aponta para o jogo de 2013');
select is((select count(*)::int from public.game_completions where user_game_id = '01920000-0000-7000-8000-00000335a001' and deleted_at is null),
  1, 'a conclusão continua no registro');
select results_eq(
  $$ select kind, from_game_id, to_game_id from public.game_merges where id = '01920000-0000-7000-8000-00000335e001' $$,
  $$ values ('RELINK'::text, '01920000-0000-7000-8000-000000335001'::uuid, '01920000-0000-7000-8000-000000335002'::uuid) $$,
  'a troca fica registrada (auditoria do dono)'
);
select lives_ok(
  $$ select public.relink_game('01920000-0000-7000-8000-00000335e001',
       '01920000-0000-7000-8000-00000335a001', '01920000-0000-7000-8000-000000335002') $$,
  'reenviar a mesma troca não falha (idempotente)'
);
select is((select count(*)::int from public.game_merges), 1, 'e não duplica');

-- Limites.
select throws_ok(
  $$ select public.relink_game('01920000-0000-7000-8000-00000335e002',
       '01920000-0000-7000-8000-00000335a001', '01920000-0000-7000-8000-000000335003') $$,
  '23505', null, 'destino que já está na biblioteca é recusado'
);
select throws_ok(
  $$ select public.relink_game('01920000-0000-7000-8000-00000335e003',
       '01920000-0000-7000-8000-00000335a009', '01920000-0000-7000-8000-000000335001') $$,
  'P0001', null, 'jogo manual usa o vínculo (merge_game), não a troca'
);

-- Isolamento.
set local request.jwt.claims to '{"sub": "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb", "role": "authenticated"}';
-- Planilha (B, sem Tomb Raider na biblioteca): sem ano, homônimos de anos diferentes não viram
-- sugestão; com o ano, sugere o certo.
select is(
  (public.import_completions('[{"line":2,"title":"Tomb Raider","date_on":"2026-02-05","precision":"DAY"}]'::jsonb, false)
    -> 0 ->> 'status'),
  'NOT_FOUND', 'sem o ano, homônimos de 1996 e 2013 ficam para o dono escolher'
);
select is(
  (public.import_completions('[{"line":2,"title":"Tomb Raider","year":2013,"date_on":"2026-02-05","precision":"DAY"}]'::jsonb, false)
    -> 0 ->> 'game_id'),
  '01920000-0000-7000-8000-000000335002', 'com o ano, a sugestão é o de 2013'
);

select throws_ok(
  $$ select public.relink_game('01920000-0000-7000-8000-00000335e004',
       '01920000-0000-7000-8000-00000335a001', '01920000-0000-7000-8000-000000335001') $$,
  'P0002', null, 'B não troca o jogo de A'
);
select throws_ok(
  $$ select public.revert_merge('01920000-0000-7000-8000-00000335e001') $$,
  'P0002', null, 'B não desfaz a troca de A'
);

-- Desfazer volta o registro para o jogo de antes.
set local request.jwt.claims to '{"sub": "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa", "role": "authenticated"}';
select public.revert_merge('01920000-0000-7000-8000-00000335e001');
select is((select game_id from public.user_games where id = '01920000-0000-7000-8000-00000335a001'),
  '01920000-0000-7000-8000-000000335001'::uuid, 'desfazer volta para o jogo de antes');
select isnt((select reverted_at from public.game_merges where id = '01920000-0000-7000-8000-00000335e001'),
  null, 'e marca a troca como desfeita');

select * from finish();
rollback;
