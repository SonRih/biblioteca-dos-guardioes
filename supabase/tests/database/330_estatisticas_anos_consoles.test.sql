-- Fase 14.3D (ADR-078, doc 18 regras 33 e 34): anos lado a lado e consoles nas Estatísticas.

begin;

select plan(14);

insert into auth.users (id, email) values
  ('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', 'a@teste.local'),
  ('bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb', 'b@teste.local');
insert into public.games (id, title) values
  ('01920000-0000-7000-8000-000000330001', 'God of War'),
  ('01920000-0000-7000-8000-000000330002', 'Metal Slug X'),
  ('01920000-0000-7000-8000-000000330003', 'Celeste');

set local role authenticated;
set local request.jwt.claims to '{"sub": "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa", "role": "authenticated"}';

select public.create_custom_platform('01920000-0000-7000-8000-00000330a001', 'Arcade');
select public.import_completions($j$[
  {"line":2,"title":"God of War","date_on":"2024-06-20","precision":"DAY","platform":"ps2","kind":"FULL","mode":"COOP_LOCAL","duration_seconds":34200,"game_id":"01920000-0000-7000-8000-000000330001"},
  {"line":3,"title":"God of War","date_on":"2024-01-01","precision":"YEAR","platform":"ps2","duration_seconds":3600,"game_id":"01920000-0000-7000-8000-000000330001"},
  {"line":4,"title":"Metal Slug X","date_on":"2025-09-01","precision":"MONTH","platform_id":"01920000-0000-7000-8000-00000330a001","duration_seconds":2400,"game_id":"01920000-0000-7000-8000-000000330002"},
  {"line":5,"title":"Celeste","precision":"UNKNOWN","platform":"switch","game_id":"01920000-0000-7000-8000-000000330003"}
]$j$::jsonb, true);

-- Anos lado a lado -----------------------------------------------------------------------------------

select results_eq(
  $$ select (y ->> 'year')::int from jsonb_array_elements(public.stats_completion_years() -> 'years') y $$,
  $$ values (2025), (2024) $$,
  'um cartão por ano, do mais recente ao mais antigo'
);
select is(
  (select (y ->> 'completions')::int from jsonb_array_elements(public.stats_completion_years() -> 'years') y where (y ->> 'year')::int = 2024),
  2, 'precisão só de ano entra no ano'
);
select is(
  (select y - 'year' from jsonb_array_elements(public.stats_completion_years() -> 'years') y where (y ->> 'year')::int = 2024),
  '{"completions": 2, "games": 1, "duration_seconds": 37800, "with_duration": 2, "coop": 1, "full": 1}'::jsonb,
  '2024: zerados, jogos, tempo para zerar somado, co-op e 100%'
);
select is(
  (public.stats_completion_years() -> 'undated' ->> 'completions')::int, 1, 'as sem data ficam à parte'
);
select is(
  (public.stats_completion_years(p_platform_id => (select id from public.platforms where slug = 'playstation')) -> 'years' -> 0 ->> 'year')::int,
  2024, 'os filtros valem (família PlayStation: só 2024)'
);

-- Cada número abre a lista -----------------------------------------------------------------------------

select is((public.stats_completion_games('year', '2024') ->> 'completions')::int, 2, 'o cartão de 2024 lista 2 conclusões');
select is((public.stats_completion_games('year', '') ->> 'completions')::int, 1, 'o cartão "Sem data" lista 1');
select throws_ok(
  $$ select public.stats_completion_games('year', 'abc') $$, '22023', 'ano inválido', 'ano inválido é recusado'
);

-- Consoles ---------------------------------------------------------------------------------------------

select is(
  (select x ->> 'family' from jsonb_array_elements(public.stats_completions_platforms('specific')) x where x ->> 'name' = 'PS2'),
  'playstation', 'PS2: família PlayStation (ícone genérico de console)'
);
select is(
  (select (x ->> 'duration_seconds')::int from jsonb_array_elements(public.stats_completions_platforms('specific')) x where x ->> 'name' = 'PS2'),
  37800, 'PS2: tempo para zerar somado'
);
select is(
  (select x ->> 'slug' from jsonb_array_elements(public.stats_completions_platforms('specific')) x where x ->> 'name' = 'Switch'),
  'switch', 'Switch: o slug escolhe o ícone portátil'
);
select is(
  (select array[x ->> 'family', coalesce(x ->> 'slug', 'nulo')] from jsonb_array_elements(public.stats_completions_platforms('specific')) x where x ->> 'name' = 'Arcade'),
  array['other', 'nulo'], 'personalizada: família "other", sem slug'
);

-- Visibilidade -----------------------------------------------------------------------------------------

set local request.jwt.claims to '{"sub": "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb", "role": "authenticated"}';
select throws_ok(
  $$ select public.stats_completion_years('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa') $$,
  '42501', null, 'estatísticas privadas de A não abrem para B'
);
select is(
  (public.stats_completion_years() -> 'years'), '[]'::jsonb, 'B não tem conclusões'
);

select * from finish();
rollback;
