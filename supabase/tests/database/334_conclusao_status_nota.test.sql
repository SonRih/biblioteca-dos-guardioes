-- Fase 14.6 (ADR-083): conclusão leva o jogo a Concluído; a nota da única conclusão vira a nota do
-- jogo; my_library traz a data da conclusão mais recente.

begin;

select plan(12);

insert into auth.users (id, email) values
  ('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', 'a@teste.local'),
  ('bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb', 'b@teste.local');
insert into public.games (id, title) values
  ('01920000-0000-7000-8000-000000334001', 'Alan Wake'),
  ('01920000-0000-7000-8000-000000334002', 'Green Hell'),
  ('01920000-0000-7000-8000-000000334003', 'Hollow Knight');

set local role authenticated;
set local request.jwt.claims to '{"sub": "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa", "role": "authenticated"}';

select public.add_to_library('01920000-0000-7000-8000-00000334a001', '01920000-0000-7000-8000-000000334001', p_status => 'BACKLOG');
select public.add_to_library('01920000-0000-7000-8000-00000334a002', '01920000-0000-7000-8000-000000334002', p_status => 'BACKLOG');
create temporary table xp0 as select count(*)::int as n from public.xp_events;
grant select on xp0 to authenticated;

-- 1. Conclusão (mesmo com p_mark_completed => false, que deixou de existir na tela) → Concluído.
select public.save_completion('01920000-0000-7000-8000-00000334c001', '01920000-0000-7000-8000-00000334a001',
  'DAY', '2026-01-31', p_rating => 10, p_mark_completed => false);
select is((select status::text from public.user_games where id = '01920000-0000-7000-8000-00000334a001'), 'COMPLETED',
  'Na fila + conclusão vira Concluído');
select results_eq(
  $$ select count(*)::int, min(local_date) from public.user_game_status_events
     where user_game_id = '01920000-0000-7000-8000-00000334a001' and to_status = 'COMPLETED' $$,
  $$ values (1, '2026-01-31'::date) $$,
  'um evento de status só, com a data do zeramento'
);
select is((select rating from public.user_games where id = '01920000-0000-7000-8000-00000334a001'), 10.0,
  'a nota da única conclusão vira a nota do jogo');

-- 2. Editar a nota da única conclusão acompanha; nota própria diferente fica.
select public.save_completion('01920000-0000-7000-8000-00000334c001', '01920000-0000-7000-8000-00000334a001',
  'DAY', '2026-01-31', p_rating => 9);
select is((select rating from public.user_games where id = '01920000-0000-7000-8000-00000334a001'), 9.0,
  'a nota do jogo acompanha a edição da conclusão de onde veio');
update public.user_games set rating = 6 where id = '01920000-0000-7000-8000-00000334a001';
select public.save_completion('01920000-0000-7000-8000-00000334c001', '01920000-0000-7000-8000-00000334a001',
  'DAY', '2026-01-31', p_rating => 8);
select is((select rating from public.user_games where id = '01920000-0000-7000-8000-00000334a001'), 6.0,
  'nota dada pelo dono não é trocada');

-- 3. Replay: a nota do jogo fica; a média aparece derivada.
select public.save_completion('01920000-0000-7000-8000-00000334c002', '01920000-0000-7000-8000-00000334a001',
  'DAY', '2026-06-01', p_rating => 10);
select results_eq(
  $$ select rating, completion_rating_avg, last_completed_on from public.my_library() where title = 'Alan Wake' $$,
  $$ values (6.0::numeric, 9.0::numeric, '2026-06-01'::date) $$,
  'replay: nota do jogo mantida, média derivada e última conclusão em my_library'
);

-- 4. Conclusão sem data não vira "última conclusão".
select public.save_completion('01920000-0000-7000-8000-00000334c003', '01920000-0000-7000-8000-00000334a002', 'UNKNOWN');
select is((select last_completed_on from public.my_library() where title = 'Green Hell'), null,
  'conclusão "não lembro" não tem data para ordenar');
select is((select status::text from public.user_games where id = '01920000-0000-7000-8000-00000334a002'), 'COMPLETED',
  'mas leva o jogo a Concluído');

-- 5. Mudar para Concluído não gera XP de status nem atividade.
select is(
  (select count(*)::int from public.xp_events where source_type = 'status_event'), 0,
  'mudança automática para Concluído não gera XP de status'
);

-- 6. Junção (merge) que mantém o registro "Na fila": a conclusão chega e o jogo vira Concluído.
reset role;
insert into public.games (id, title, owner_user_id) values
  ('01920000-0000-7000-8000-00000334f001', 'hollow knight', 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa');
set local role authenticated;
set local request.jwt.claims to '{"sub": "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa", "role": "authenticated"}';
select public.add_to_library('01920000-0000-7000-8000-00000334a003', '01920000-0000-7000-8000-00000334f001', p_status => 'BACKLOG');
select public.save_completion('01920000-0000-7000-8000-00000334c004', '01920000-0000-7000-8000-00000334a003', 'YEAR', '2025-01-01');
select public.add_to_library('01920000-0000-7000-8000-00000334a004', '01920000-0000-7000-8000-000000334003', p_status => 'BACKLOG');
select public.merge_game('01920000-0000-7000-8000-00000334e001', '01920000-0000-7000-8000-00000334f001',
  '01920000-0000-7000-8000-000000334003', '01920000-0000-7000-8000-00000334a004');
select is((select status::text from public.user_games where id = '01920000-0000-7000-8000-00000334a004'), 'COMPLETED',
  'o registro mantido recebe a conclusão e vira Concluído');

-- 7. Isolamento: B não vê nem mexe.
set local request.jwt.claims to '{"sub": "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb", "role": "authenticated"}';
select is((select count(*)::int from public.my_library()), 0, 'B não vê a biblioteca de A');
select throws_ok(
  $$ select public.save_completion('01920000-0000-7000-8000-00000334c009', '01920000-0000-7000-8000-00000334a002', 'UNKNOWN') $$,
  'P0002', null, 'B não cria conclusão no jogo de A'
);

select * from finish();
rollback;
