-- Fase 6A: testes dourados das estatísticas (doc 18 §8) — pré-requisito das telas.
-- Os mesmos casos estão espelhados em src/domain/stats/golden.test.ts.

begin;

select plan(48);

insert into auth.users (id, email) values
  ('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', 'a@teste.local'),
  ('bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb', 'b@teste.local');

insert into public.genres (id, slug, name) values
  ('01920000-0000-7000-8000-00000000a0e1', 'teste-acao', 'Ação (teste)')
on conflict do nothing;

insert into public.games (id, title) values
  ('01920000-0000-7000-8000-0000000000c1', 'Alan Wake'),
  ('01920000-0000-7000-8000-0000000000c2', 'Green Hell'),
  ('01920000-0000-7000-8000-0000000000c3', 'Just Cause 3'),
  ('01920000-0000-7000-8000-0000000000c4', 'Sem Metadados'),
  ('01920000-0000-7000-8000-0000000000c5', 'Catálogo Alvo');
insert into public.game_genres (game_id, genre_id, is_primary) values
  ('01920000-0000-7000-8000-0000000000c1', '01920000-0000-7000-8000-00000000a0e1', true),
  ('01920000-0000-7000-8000-0000000000c2', '01920000-0000-7000-8000-00000000a0e1', true);
-- Jogo manual de A (vai ser fundido no catálogo: caso 5).
insert into public.games (id, owner_user_id, title) values
  ('01920000-0000-7000-8000-0000000000c6', 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', 'Manual de A');

set local role authenticated;
set local request.jwt.claims to '{"sub": "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa", "role": "authenticated"}';

insert into public.user_games (id, game_id, status) values
  ('01920000-0000-7000-8000-00000000a001', '01920000-0000-7000-8000-0000000000c1', 'PLAYING'),
  ('01920000-0000-7000-8000-00000000a002', '01920000-0000-7000-8000-0000000000c2', 'PLAYING'),
  ('01920000-0000-7000-8000-00000000a003', '01920000-0000-7000-8000-0000000000c3', 'PLAYING'),
  ('01920000-0000-7000-8000-00000000a004', '01920000-0000-7000-8000-0000000000c4', 'BACKLOG'),
  ('01920000-0000-7000-8000-00000000a006', '01920000-0000-7000-8000-0000000000c6', 'PLAYING');
insert into public.user_game_platforms (id, user_game_id, platform_id) values
  ('01920000-0000-7000-8000-00000000b001', '01920000-0000-7000-8000-00000000a001',
   (select id from public.platforms where slug = 'steam')),
  ('01920000-0000-7000-8000-00000000b003', '01920000-0000-7000-8000-00000000a003',
   (select id from public.platforms where slug = 'steam')),
  ('01920000-0000-7000-8000-00000000b004', '01920000-0000-7000-8000-00000000a003',
   (select id from public.platforms where slug = 'epic'));

-- 1. Conclusão retroativa: fato em 2024, registrada agora --------------------------------------------------

select public.save_completion('01920000-0000-7000-8000-00000000c101', '01920000-0000-7000-8000-00000000a002',
  'DAY', '2024-06-12', p_duration_seconds => 115200);
select is(
  (public.stats_completions('year', null, '2024-01-01', '2024-12-31') ->> 'total')::int, 1,
  '1. conclusão de 2024 cadastrada depois conta em 2024'
);
select is(
  (public.stats_completions('year', null, make_date(extract(year from current_date)::int, 1, 1),
    make_date(extract(year from current_date)::int, 12, 31)) ->> 'total')::int, 0,
  '1. e não conta no ano do registro'
);

-- 2. Precisões MONTH, YEAR e UNKNOWN ------------------------------------------------------------------------

select public.save_completion('01920000-0000-7000-8000-00000000c102', '01920000-0000-7000-8000-00000000a003',
  'MONTH', '2024-03-01', p_mark_completed => false);
select public.save_completion('01920000-0000-7000-8000-00000000c103', '01920000-0000-7000-8000-00000000a003',
  'YEAR', '2024-01-01', p_mark_completed => false);
select public.save_completion('01920000-0000-7000-8000-00000000c104', '01920000-0000-7000-8000-00000000a003',
  'UNKNOWN', p_mark_completed => false);

select is(
  (public.stats_completions('year', null, '2024-01-01', '2024-12-31') ->> 'total')::int, 3,
  '2. no total do ano entram DAY, MONTH e YEAR'
);
select is(
  (select jsonb_agg(e - 'duration_seconds' - 'with_duration') from jsonb_array_elements(public.stats_completions('month', null, '2024-01-01', '2024-12-31') -> 'series') e),
  '[{"start": "2024-03-01", "first": 0, "total": 1, "replays": 1, "coop": 0},
    {"start": "2024-06-01", "first": 1, "total": 1, "replays": 0, "coop": 0}]'::jsonb,
  '2. na série mensal só DAY e MONTH'
);
select is(
  (public.stats_completions('month', null, '2024-01-01', '2024-12-31') -> 'outside' ->> 'not_in_series')::int, 1,
  '2. a de precisão YEAR é contada como fora da série mensal'
);
select is(
  (public.stats_completions('month', null, '2024-01-01', '2024-12-31') -> 'outside' ->> 'unknown')::int, 1,
  '2. "+1 conclusão sem data" num período'
);
select is(
  (public.stats_completions('month', null, '2024-03-01', '2024-03-31') -> 'outside' ->> 'partial')::int, 1,
  '2. em março, a de "2024" (só o ano) fica de fora e é contada'
);
select is(
  (public.stats_completions('year') ->> 'total')::int, 4,
  '2. na vida toda, a sem data entra'
);

-- 3. Replay e, depois, conclusão mais antiga (muda a "primeira") -------------------------------------------

select public.save_completion('01920000-0000-7000-8000-00000000c105', '01920000-0000-7000-8000-00000000a001',
  'MONTH', '2024-03-01', p_mode => 'COOP_ONLINE', p_participants => array['Bruno']);
select is(
  (public.stats_completions('year', null, '2024-01-01', '2024-12-31') ->> 'first')::int, 3,
  '3. antes: em 2024, três primeiras (Green Hell, Alan Wake e a "2024" de Just Cause 3)'
);
select public.save_completion('01920000-0000-7000-8000-00000000c106', '01920000-0000-7000-8000-00000000a001',
  'YEAR', '2012-01-01', p_mark_completed => false);
select is(
  (public.stats_completions('year', null, '2024-01-01', '2024-12-31') ->> 'replays')::int, 2,
  '3. cadastrar 2012 depois transforma a de 2024 em replay'
);
select is(
  (public.stats_completions('year', null, '2012-01-01', '2012-12-31') ->> 'first')::int, 1,
  '3. e a de 2012 passa a ser a primeira'
);
select is(
  (select jsonb_agg(e - 'companion_id') from jsonb_array_elements(
    public.stats_completions('year', null, '2024-01-01', '2024-12-31') -> 'companions') e),
  '[{"name": "Bruno", "count": 1}]'::jsonb,
  '3. com quem concluiu (nomes só do dono)'
);

-- 4. Sessão às 23h30 em fusos diferentes (data local gravada na criação) ------------------------------------

insert into public.game_sessions (id, user_game_id, tz, started_at, ended_at, duration_seconds)
values ('01920000-0000-7000-8000-00000000d001', '01920000-0000-7000-8000-00000000a001',
        'America/Sao_Paulo', '2024-06-01 02:30:00+00', '2024-06-01 03:30:00+00', 3600);
insert into public.game_sessions (id, user_game_id, tz, started_at, ended_at, duration_seconds)
values ('01920000-0000-7000-8000-00000000d002', '01920000-0000-7000-8000-00000000a001',
        'Asia/Tokyo', '2024-06-01 14:30:00+00', '2024-06-01 15:00:00+00', 1800);

select is(
  (select array_agg(local_date order by id) from public.game_sessions
   where id in ('01920000-0000-7000-8000-00000000d001', '01920000-0000-7000-8000-00000000d002')),
  array['2024-05-31', '2024-06-01']::date[],
  '4. 23h30 em São Paulo é 31/05; 23h30 em Tóquio é 01/06'
);
select is(
  public.stats_playtime('day', null, '2024-05-31', '2024-06-01') -> 'by_hour',
  '[{"hour": 23, "seconds": 5400}]'::jsonb,
  '4. as duas contam às 23h no horário local de cada uma'
);
select is(
  (select jsonb_agg(d ->> 'date' order by d ->> 'date')
   from jsonb_array_elements(public.activity_heatmap(2024) -> 'days') d),
  '["2024-05-31", "2024-06-01", "2024-06-12"]'::jsonb,
  '4. mapa: um dia para cada sessão, mais o dia da conclusão'
);
-- Mudar o fuso depois não move jogadas antigas (regra 3).
reset role;
update public.user_settings set timezone = 'Asia/Tokyo' where user_id = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
set local role authenticated;
set local request.jwt.claims to '{"sub": "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa", "role": "authenticated"}';
select is(
  (public.stats_playtime('day', null, '2024-05-31', '2024-05-31') ->> 'total_seconds')::int, 3600,
  '3. mudar o fuso depois não move a sessão de 31/05'
);

-- 5. Fusão de jogo manual com o catálogo não altera estatísticas -------------------------------------------

insert into public.game_sessions (id, user_game_id, local_date, tz, duration_seconds)
values ('01920000-0000-7000-8000-00000000d003', '01920000-0000-7000-8000-00000000a006',
        '2024-07-10', 'America/Sao_Paulo', 7200);
select is(
  (public.stats_overview(null, '2024-01-01', '2024-12-31') -> 'playtime' ->> 'sessions_seconds')::int, 12600,
  '5. antes da fusão: 1 h + 30 min + 2 h'
);
select public.merge_game('01920000-0000-7000-8000-00000000e501',
  '01920000-0000-7000-8000-0000000000c6', '01920000-0000-7000-8000-0000000000c5');
select is(
  (public.stats_overview(null, '2024-01-01', '2024-12-31') -> 'playtime' ->> 'sessions_seconds')::int, 12600,
  '5. depois da fusão: o mesmo total (eventos apontam para o user_game)'
);

-- 6. Item na lixeira e filhos de agregado excluído ---------------------------------------------------------

select public.trash_item('session', '01920000-0000-7000-8000-00000000d003');
select is(
  (public.stats_overview(null, '2024-01-01', '2024-12-31') -> 'playtime' ->> 'sessions_seconds')::int, 5400,
  '6. sessão na lixeira sai do total'
);
select public.trash_item('user_game', '01920000-0000-7000-8000-00000000a003');
select is(
  (public.stats_completions('year') ->> 'total')::int, 3,
  '6. jogo na lixeira leva as conclusões dele junto'
);
select is(
  (public.stats_overview() -> 'library' ->> 'total')::int, 4,
  '6. e sai da biblioteca nas estatísticas'
);
select is(
  (select count(*)::int from public.v_journey_events where user_game_id = '01920000-0000-7000-8000-00000000a003'),
  0,
  '6. v_journey_events não mostra filhos de jogo na lixeira'
);

-- 7. Importação em massa não gera pico no mapa por padrão ----------------------------------------------------

reset role;
insert into public.game_sessions (id, user_id, user_game_id, local_date, tz, duration_seconds, origin, source)
select private.uuid_generate_v7(), 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', '01920000-0000-7000-8000-00000000a002',
       '2024-08-01', 'America/Sao_Paulo', 600, 'IMPORT', 'IMPORT'
from generate_series(1, 30);
set local role authenticated;
set local request.jwt.claims to '{"sub": "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa", "role": "authenticated"}';

select ok(
  not exists (select 1 from jsonb_array_elements(public.activity_heatmap(2024) -> 'days') d
              where d ->> 'date' = '2024-08-01'),
  '7. o dia da importação não aparece no mapa por padrão'
);
select is(
  (public.activity_heatmap(2024) -> 'excluded' ->> 'imports')::int, 30,
  '7. e o mapa diz quantos eventos importados ficaram de fora'
);
select is(
  (select (d ->> 'events')::int from jsonb_array_elements(public.activity_heatmap(2024, null, true) -> 'days') d
   where d ->> 'date' = '2024-08-01'),
  30,
  '7. com "incluir importados", aparece'
);
select is(
  (public.stats_overview(null, '2024-01-01', '2024-12-31') -> 'playtime' ->> 'sessions_seconds')::int, 23400,
  '7. nos totais, importados entram por padrão'
);
select is(
  (public.stats_overview(null, '2024-01-01', '2024-12-31', p_include_imports => false)
    -> 'playtime' ->> 'sessions_seconds')::int, 5400,
  '7. e podem ser filtrados'
);

-- 10. Jogo sem gênero e sem plataforma ------------------------------------------------------------------------

select is(
  (select i from jsonb_array_elements(public.stats_distribution('genre', 'games') -> 'items') i
   where i ->> 'key' is null) ->> 'value',
  '2',
  '10. "Sem gênero" aparece (Sem Metadados e o jogo fundido), nunca some'
);
select is(
  (select (i ->> 'value')::int from jsonb_array_elements(public.stats_distribution('platform', 'games') -> 'items') i
   where i ->> 'key' is null),
  3,
  '10. "Plataforma desconhecida" também'
);
select ok(
  (public.stats_distribution('genre', 'games') ->> 'multi_membership')::boolean = true,
  '10. gênero é N:N e a resposta avisa'
);

-- 11. Duas lojas somadas; Playnite + Steam com Playnite excluído ---------------------------------------------

reset role;
insert into public.playtime_snapshots (id, user_id, user_game_id, source, total_seconds, as_of, origin) values
  (private.uuid_generate_v7(), 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', '01920000-0000-7000-8000-00000000a001', 'STEAM', 36000, '2024-01-10', 'IMPORT'),
  (private.uuid_generate_v7(), 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', '01920000-0000-7000-8000-00000000a001', 'STEAM', 43200, '2024-02-10', 'IMPORT'),
  (private.uuid_generate_v7(), 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', '01920000-0000-7000-8000-00000000a001', 'EPIC', 7200, '2024-02-10', 'IMPORT'),
  (private.uuid_generate_v7(), 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', '01920000-0000-7000-8000-00000000a001', 'PLAYNITE', 90000, '2024-02-10', 'IMPORT');
set local role authenticated;
set local request.jwt.claims to '{"sub": "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa", "role": "authenticated"}';

select is(
  (select (i ->> 'value')::int from jsonb_array_elements(
     public.stats_rankings('top_games_by_time') -> 'items') i
   where i ->> 'title' = 'Alan Wake'),
  43200 + 7200 + 5400,
  '11. vida toda: Steam + Epic + sessões; Playnite excluído (ADR-016)'
);
select is(
  (public.stats_overview(null, '2024-02-01', '2024-02-29') -> 'playtime' ->> 'approx_seconds')::int, 7200,
  '4/11. no período só entra o delta entre snapshots (aproximado), nunca o primeiro'
);
select is(
  (public.stats_overview(null, '2024-01-01', '2024-01-31') -> 'playtime' ->> 'approx_seconds')::int, 0,
  '4. o primeiro snapshot (pode trazer anos) não é rateado no período'
);

-- 8. Dono × outro usuário × anônimo -------------------------------------------------------------------------

reset role;
update public.user_games set visibility = 'PUBLIC' where id = '01920000-0000-7000-8000-00000000a002';
update public.user_games set visibility = 'FRIENDS' where id = '01920000-0000-7000-8000-00000000a001';
update public.game_completions set visibility = 'PUBLIC' where user_game_id = '01920000-0000-7000-8000-00000000a002';
set local role authenticated;
set local request.jwt.claims to '{"sub": "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb", "role": "authenticated"}';

select throws_ok(
  $$ select public.stats_overview('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa') $$,
  '42501', null, '8. estatísticas "Só eu" (padrão): B não lê as de A'
);
reset role;
update public.user_settings set stats_visibility = 'PUBLIC', library_visibility = 'PUBLIC'
where user_id = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
set local role authenticated;
set local request.jwt.claims to '{"sub": "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb", "role": "authenticated"}';
select is(
  (public.stats_overview('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa') -> 'library' ->> 'total')::int, 1,
  '8. com estatísticas públicas, B só conta o jogo público (os privados e "amigos" somem)'
);
select is(
  (public.stats_completions('year', 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa') ->> 'total')::int, 1,
  '8. e só as conclusões visíveis'
);
select is(
  public.stats_completions('year', 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa') -> 'companions',
  '[]'::jsonb,
  '8. nomes de quem jogou junto nunca aparecem para terceiros'
);
reset role;
set local role authenticated;
set local request.jwt.claims to '{"sub": "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa", "role": "authenticated"}';
select is(
  (public.stats_overview() -> 'library' ->> 'total')::int, 4,
  '8. o dono vê tudo o que é dele'
);
reset role;
set local role anon;
set local request.jwt.claims to '{"role": "anon"}';
select is(
  (public.stats_overview('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa') -> 'library' ->> 'total')::int, 1,
  '8. anônimo com estatísticas públicas também só conta o jogo público (ADR-046)'
);
select throws_ok(
  $$ select public.stats_completions('year', 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa') $$,
  '42501', null, '8. anônimo não chama as demais RPCs de estatística'
);

-- Parâmetros inválidos e intervalo máximo ---------------------------------------------------------------------

reset role;
set local role authenticated;
set local request.jwt.claims to '{"sub": "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa", "role": "authenticated"}';
select throws_ok($$ select public.stats_playtime('hora') $$, '22023', null, 'bucket inválido');
select throws_ok($$ select public.stats_playtime('day', null, '2020-01-01', '2024-01-01') $$, '22023', null,
  'série diária limitada a 1 ano');
select throws_ok($$ select public.stats_overview(null, '2024-02-01', '2024-01-01') $$, '22023', null,
  'início depois do fim');
select throws_ok($$ select public.stats_overview(null, '2024-02-01') $$, '22023', null,
  'período só com início');
select throws_ok($$ select public.stats_rankings('top_games_by_time', p_limit => 51) $$, '22023', null,
  'ranking até 50');

-- Inventário ---------------------------------------------------------------------------------------------------

reset role;
select ok(
  (select 'security_invoker=true' = any (c.reloptions) from pg_class c
   where c.oid = 'public.v_journey_events'::regclass),
  'v_journey_events é security_invoker'
);

select ok(private.is_valid_timezone('America/Sao_Paulo') and not private.is_valid_timezone('Fuso/Falso'),
  'fuso: cache rápido responde igual ao catálogo');
select is_empty(
  $$ select name from pg_catalog.pg_timezone_names except select name from private.timezone_names $$,
  'fuso: o cache tem todos os nomes do catálogo'
);

select * from finish();

rollback;
