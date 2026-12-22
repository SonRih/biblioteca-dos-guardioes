-- Fase 14.4C (ADR-080, doc 18 regra 35): destaque (um por dono, só do dono), nível de parceria
-- por jogos diferentes (replay conta uma vez), primeiro zeramento juntos, tempo junto e taxa de
-- co-op com denominador, últimos zeramentos juntos. Tudo só com os dados do próprio dono.

begin;

select plan(15);

insert into auth.users (id, email) values
  ('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', 'a@teste.local'),
  ('bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb', 'b@teste.local');
insert into public.games (id, title) values
  ('01920000-0000-7000-8000-0000000332c1', 'Jogo Um'),
  ('01920000-0000-7000-8000-0000000332c2', 'Jogo Dois'),
  ('01920000-0000-7000-8000-0000000332c3', 'Jogo Solo');
insert into public.user_games (id, user_id, game_id, status, visibility) values
  ('01920000-0000-7000-8000-00000332a001', 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', '01920000-0000-7000-8000-0000000332c1', 'PLAYING', 'PRIVATE'),
  ('01920000-0000-7000-8000-00000332a002', 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', '01920000-0000-7000-8000-0000000332c2', 'PLAYING', 'PRIVATE'),
  ('01920000-0000-7000-8000-00000332a003', 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', '01920000-0000-7000-8000-0000000332c3', 'PLAYING', 'PRIVATE');

set local role authenticated;
set local request.jwt.claims to '{"sub": "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa", "role": "authenticated"}';

-- Ana: Jogo Um duas vezes (replay) + Jogo Dois. Sem data no terceiro registro com Ana.
select public.save_completion('01920000-0000-7000-8000-00000332b001', '01920000-0000-7000-8000-00000332a001',
  'DAY', (current_date - 400), p_participants => array['Ana'], p_duration_seconds => 3600);
select public.save_completion('01920000-0000-7000-8000-00000332b002', '01920000-0000-7000-8000-00000332a001',
  'DAY', (current_date - 10), p_participants => array['Ana'], p_duration_seconds => 7200);
select public.save_completion('01920000-0000-7000-8000-00000332b003', '01920000-0000-7000-8000-00000332a002',
  'UNKNOWN', null, p_participants => array['Ana', 'Beto']);
-- Solo, com data: entra só no denominador da taxa.
select public.save_completion('01920000-0000-7000-8000-00000332b004', '01920000-0000-7000-8000-00000332a003',
  'DAY', (current_date - 5));

select results_eq(
  $$ select games_count, completions_count, games_last_12m, first_completed_on, together_seconds, with_duration
     from public.list_companions() where name = 'Ana' $$,
  $$ values (2, 3, 1, (current_date - 400), 10800::bigint, 2) $$,
  'Ana: 2 jogos diferentes (replay conta 1), 3 conclusões, 1 jogo em 12 meses, primeira data, 3 h em 2 conclusões'
);
select is(
  (select games_count from public.list_companions() where name = 'Beto'), 1, 'Beto: 1 jogo'
);

select is(
  (public.companion_overview() ->> 'games_together')::int, 2, 'jogos zerados com alguém: 2'
);
select is(
  (public.companion_overview() ->> 'completions_together')::int, 3, 'conclusões juntos: 3'
);
select is(
  (public.companion_overview() ->> 'together_dated')::int, 2, 'numerador da taxa: juntos com data'
);
select is(
  (public.companion_overview() ->> 'dated_completions')::int, 3, 'denominador da taxa: todas com data'
);
select is(
  (public.companion_overview() ->> 'together_seconds')::bigint, 10800::bigint, 'tempo junto: só o informado'
);
select is(
  (public.companion_overview() -> 'recent' -> 0 ->> 'completion_id'),
  '01920000-0000-7000-8000-00000332b002', 'últimos juntos: o mais recente primeiro, sem data no fim'
);
select is(
  jsonb_array_length(public.companion_overview() -> 'recent' -> 2 -> 'heroes'), 2,
  'o zeramento com Ana e Beto traz os dois'
);

-- Destaque: um por dono ------------------------------------------------------------------------------

select public.set_companion_pinned((select id from public.list_companions() where name = 'Ana'), true);
select public.set_companion_pinned((select id from public.list_companions() where name = 'Beto'), true);
select is(
  (select array_agg(name order by name) from public.list_companions() where pinned),
  array['Beto'], 'fixar outro tira o anterior: só um em destaque'
);
select public.set_companion_pinned((select id from public.list_companions() where name = 'Beto'), false);
select is(
  (select count(*)::int from public.list_companions() where pinned), 0, 'tirar o destaque'
);

-- Outro usuário ------------------------------------------------------------------------------------

select public.set_companion_pinned((select id from public.list_companions() where name = 'Ana'), true);
select set_config('teste.ana', (select id::text from public.list_companions() where name = 'Ana'), true);

set local request.jwt.claims to '{"sub": "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb", "role": "authenticated"}';
select is((select count(*)::int from public.list_companions()), 0, 'B não vê os heróis de A');
select is((public.companion_overview() ->> 'games_together')::int, 0, 'B não vê os números de A');
select throws_ok(
  $$ select public.set_companion_pinned(current_setting('teste.ana')::uuid, false) $$,
  'P0002', null, 'B não mexe no destaque de A'
);
select ok(
  not has_function_privilege('anon', 'public.companion_overview()', 'execute'),
  'anon não chama companion_overview'
);

select * from finish();
rollback;
