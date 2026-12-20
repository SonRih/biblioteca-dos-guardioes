-- Fase 14.3A (ADR-075): planilhas reais. Dificuldade da conclusão (RLS, limite, completar sem
-- sobrescrever), plataforma personalizada do dono na importação (nunca a de outra pessoa), replays em
-- lotes diferentes e "por dificuldade" nas estatísticas.

begin;

select plan(27);

insert into auth.users (id, email) values
  ('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', 'a@teste.local'),
  ('bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb', 'b@teste.local');

-- Coluna e grants ---------------------------------------------------------------------------------

select has_column('public', 'game_completions', 'difficulty', 'game_completions.difficulty existe');
select ok(
  has_function_privilege('authenticated',
    'public.save_completion(uuid, uuid, public.date_precision, date, public.completion_kind, public.play_mode, uuid, integer, numeric, text, public.visibility, text[], boolean, uuid[], text)',
    'execute'),
  'authenticated chama save_completion com p_difficulty'
);
select ok(
  not has_function_privilege('anon', 'private.difficulty_key(text)', 'execute'),
  'anon não chama difficulty_key'
);

-- B cria uma plataforma personalizada (para provar que A não a usa).
set local role authenticated;
set local request.jwt.claims to '{"sub": "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb", "role": "authenticated"}';
select public.create_custom_platform('01920000-0000-7000-8000-00000328b001', 'GBA');

set local request.jwt.claims to '{"sub": "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa", "role": "authenticated"}';
select public.create_custom_platform('01920000-0000-7000-8000-00000328a001', 'Arcade');

-- Replays em lotes diferentes ---------------------------------------------------------------------

select public.import_completions($j$[
  {"line":2,"title":"Resident Evil 5","year":"2009","date_on":"2020-05-02","precision":"DAY","platform":"xbox-360","difficulty":"Normal","create":true}
]$j$::jsonb, true, '01920000-0000-7000-8000-00000328e001');
select public.import_completions($j$[
  {"line":9,"title":"Resident Evil 5","year":"2009","date_on":"2021-04-10","precision":"DAY","platform":"pc","difficulty":"difícil","create":true}
]$j$::jsonb, true, '01920000-0000-7000-8000-00000328e001');
select public.import_completions($j$[
  {"line":18,"title":"Resident Evil 5","year":"2009","date_on":"2022-06-18","precision":"DAY","platform":"ps4","create":true}
]$j$::jsonb, true, '01920000-0000-7000-8000-00000328e001');

select is(
  (select count(*)::int from public.user_games ug join public.games g on g.id = ug.game_id
   where g.normalized_title = 'resident evil 5' and ug.deleted_at is null),
  1, '3 linhas em 3 lotes: um jogo só'
);
select is(
  (select count(*)::int from public.game_completions c join public.user_games ug on ug.id = c.user_game_id
   join public.games g on g.id = ug.game_id where g.normalized_title = 'resident evil 5' and c.deleted_at is null),
  3, '3 conclusões no mesmo jogo'
);
select is(
  (select count(*)::int from public.games where normalized_title = 'resident evil 5'),
  1, 'o jogo manual não foi duplicado'
);
select results_eq(
  $$ select p.slug from public.game_completions c join public.platforms p on p.id = c.platform_id
     where c.user_id = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa' order by c.completed_on $$,
  $$ values ('xbox-360'::text), ('pc'::text), ('ps4'::text) $$,
  'cada conclusão com o console específico'
);
select is(
  (public.stats_rankings('most_replayed') -> 'items' -> 0 ->> 'title'), 'Resident Evil 5', 'aparece em "Mais rejogados"'
);
select is(
  (public.stats_rankings('most_replayed') -> 'items' -> 0 ->> 'value')::int, 3, 'com 3 conclusões'
);

-- Mesmo jogo, mesma data e precisão: continua DUPLICATE.
create temporary table dup as select public.import_completions($j$[
  {"line":40,"title":"Resident Evil 5","date_on":"2020-05-02","precision":"DAY","difficulty":"Normal","create":true}
]$j$::jsonb, true) as r;
grant select on dup to authenticated;
select is((select r -> 0 ->> 'status' from dup), 'DUPLICATE', 'mesma data e precisão: DUPLICATE');

-- Dificuldade: completar a vazia, sem sobrescrever --------------------------------------------------

create temporary table fill as select public.import_completions($j$[
  {"line":2,"title":"Resident Evil 5","date_on":"2020-05-02","precision":"DAY","difficulty":"Profissional"},
  {"line":18,"title":"Resident Evil 5","date_on":"2022-06-18","precision":"DAY","difficulty":"Profissional"}
]$j$::jsonb, false) as r;
grant select on fill to authenticated;
select is((select r -> 0 ->> 'status' from fill), 'DUPLICATE', 'dificuldade já preenchida: nada a completar');
select is((select r -> 1 -> 'fills' from fill), '["difficulty"]'::jsonb, 'dificuldade vazia: completar');

select public.import_completions($j$[
  {"line":2,"title":"Resident Evil 5","date_on":"2020-05-02","precision":"DAY","difficulty":"Profissional"},
  {"line":18,"title":"Resident Evil 5","date_on":"2022-06-18","precision":"DAY","difficulty":"  Profissional  "}
]$j$::jsonb, true);
select results_eq(
  $$ select difficulty from public.game_completions where user_id = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa'
     order by completed_on $$,
  $$ values ('Normal'::text), ('difícil'::text), ('Profissional'::text) $$,
  'reimportar completa a vazia (sem espaços nas pontas) e não sobrescreve a preenchida'
);

select throws_ok(
  $$ select public.import_completions(jsonb_build_array(jsonb_build_object('line', 2, 'title', 'Hades', 'difficulty', repeat('x', 41))), false) $$,
  '22023', 'linha inválida: dificuldade', 'mais de 40 caracteres na importação: recusado'
);

-- Plataforma personalizada: só a do próprio dono ---------------------------------------------------

select throws_ok(
  $$ select public.import_completions('[{"line":2,"title":"Pokemon Emerald","platform_id":"01920000-0000-7000-8000-00000328b001","create":true}]'::jsonb, true) $$,
  'P0002', 'plataforma não encontrada', 'a plataforma personalizada de outra pessoa não entra'
);
select public.import_completions($j$[
  {"line":6,"title":"Metal Slug X","date_on":"2020-09-19","precision":"DAY","platform_id":"01920000-0000-7000-8000-00000328a001","create":true},
  {"line":5,"title":"Pokemon Emerald","date_on":"2020-08-11","precision":"DAY","platform":"custom-0192000000007000800000000328b001","create":true}
]$j$::jsonb, true);
select is(
  (select c.platform_id from public.game_completions c join public.user_games ug on ug.id = c.user_game_id
   join public.games g on g.id = ug.game_id where g.title = 'Metal Slug X'),
  '01920000-0000-7000-8000-00000328a001'::uuid, 'a personalizada do dono entra pelo id'
);
select is(
  (select c.platform_id from public.game_completions c join public.user_games ug on ug.id = c.user_game_id
   join public.games g on g.id = ug.game_id where g.title = 'Pokemon Emerald'),
  null, 'o slug de uma personalizada de outra pessoa não casa nada'
);

-- save_completion: nulo mantém, vazio apaga, limite --------------------------------------------------

select public.save_completion(
  (select c.id from public.game_completions c join public.user_games ug on ug.id = c.user_game_id
   join public.games g on g.id = ug.game_id where g.title = 'Metal Slug X'),
  (select ug.id from public.user_games ug join public.games g on g.id = ug.game_id where g.title = 'Metal Slug X'),
  'DAY', '2020-09-19', p_difficulty => '  Muito   difícil ');
select is(
  (select c.difficulty from public.game_completions c join public.user_games ug on ug.id = c.user_game_id
   join public.games g on g.id = ug.game_id where g.title = 'Metal Slug X'),
  'Muito difícil', 'save_completion grava a dificuldade limpa'
);
select public.save_completion(
  (select c.id from public.game_completions c join public.user_games ug on ug.id = c.user_game_id
   join public.games g on g.id = ug.game_id where g.title = 'Metal Slug X'),
  (select ug.id from public.user_games ug join public.games g on g.id = ug.game_id where g.title = 'Metal Slug X'),
  'DAY', '2020-09-19', p_rating => 7);
select is(
  (select c.difficulty from public.game_completions c join public.user_games ug on ug.id = c.user_game_id
   join public.games g on g.id = ug.game_id where g.title = 'Metal Slug X'),
  'Muito difícil', 'editar sem p_difficulty (cliente antigo) mantém a dificuldade'
);
select public.save_completion(
  (select c.id from public.game_completions c join public.user_games ug on ug.id = c.user_game_id
   join public.games g on g.id = ug.game_id where g.title = 'Metal Slug X'),
  (select ug.id from public.user_games ug join public.games g on g.id = ug.game_id where g.title = 'Metal Slug X'),
  'DAY', '2020-09-19', p_difficulty => '');
select is(
  (select c.difficulty from public.game_completions c join public.user_games ug on ug.id = c.user_game_id
   join public.games g on g.id = ug.game_id where g.title = 'Metal Slug X'),
  null, 'vazio apaga a dificuldade'
);
select throws_ok(
  $$ select public.save_completion(
       (select c.id from public.game_completions c join public.user_games ug on ug.id = c.user_game_id
        join public.games g on g.id = ug.game_id where g.title = 'Metal Slug X'),
       (select ug.id from public.user_games ug join public.games g on g.id = ug.game_id where g.title = 'Metal Slug X'),
       'DAY', '2020-09-19', p_difficulty => repeat('x', 41)) $$,
  '22023', 'dificuldade com mais de 40 caracteres', 'save_completion recusa mais de 40 caracteres'
);
select throws_ok(
  $$ update public.game_completions set difficulty = ' Normal' where user_id = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa' $$,
  '23514', null, 'escrita direta: a constraint exige o texto limpo'
);

-- Estatísticas: por dificuldade, sem diferenciar maiúsculas e acentos -------------------------------

update public.game_completions set difficulty = 'Difícil'
where user_id = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa'
  and user_game_id = (select ug.id from public.user_games ug join public.games g on g.id = ug.game_id where g.title = 'Metal Slug X');

select is(
  (select x ->> 'count' from jsonb_array_elements(public.stats_completions('year') -> 'by_difficulty') x
   where x ->> 'key' = 'dificil')::int,
  2, '"difícil" e "Difícil" contam juntas'
);
select is(
  (public.stats_completions('year') ->> 'without_difficulty')::int, 1, 'sem dificuldade: 1'
);
select is(
  (public.stats_completion_games('difficulty', 'dificil') ->> 'completions')::int, 2,
  'o número abre a lista: 2 conclusões'
);
select is(
  (public.stats_completion_games('difficulty', '') ->> 'completions')::int, 1,
  'a chave vazia lista as sem dificuldade'
);

-- RLS: a dificuldade segue a conclusão --------------------------------------------------------------

set local request.jwt.claims to '{"sub": "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb", "role": "authenticated"}';
select is(
  (select count(*)::int from public.game_completions where user_id = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa'),
  0, 'B não lê as conclusões privadas de A (nem a dificuldade)'
);

select * from finish();
rollback;
