-- Fase 12D: importação da planilha de zerados (ADR-061, ADR-063).

begin;

select plan(19);

insert into auth.users (id, email) values
  ('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', 'a@teste.local'),
  ('bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb', 'b@teste.local');

insert into public.games (id, title, first_release_on, first_release_precision) values
  ('01920000-0000-7000-8000-000000002001', 'Hades', '2020-09-17', 'DAY'),
  ('01920000-0000-7000-8000-000000002002', 'Celeste', '2018-01-25', 'DAY');

set local role authenticated;
set local request.jwt.claims to '{"sub": "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa", "role": "authenticated"}';

-- Hades já está na biblioteca (declarado pelo dono: jogando); a conclusão manual o leva a Concluído (ADR-083).
select public.add_to_library('01920000-0000-7000-8000-00000000d001', '01920000-0000-7000-8000-000000002001', p_status => 'PLAYING');
-- Uma conclusão manual de Hades em 2024-05-01.
select public.save_completion('01920000-0000-7000-8000-00000000d002', '01920000-0000-7000-8000-00000000d001', 'DAY', '2024-05-01', p_mark_completed => false);
create temporary table xp0 as select count(*)::int as n from public.xp_events;
grant select on xp0 to authenticated;

create temporary table pv as select public.import_completions($j$[
  {"line":2,"title":"Hades","date_on":"2024-05-01","precision":"DAY"},
  {"line":3,"title":"Hades","date_on":"2025-01-01","precision":"YEAR","rating":9,"note":"Segunda vez"},
  {"line":4,"title":"Celeste","date_on":"2023-03-01","precision":"MONTH"},
  {"line":5,"title":"Jogo Que Ninguém Conhece","precision":"UNKNOWN"}
]$j$::jsonb, false) as r;
grant select on pv to authenticated;

select is((select r -> 0 ->> 'status' from pv), 'DUPLICATE', 'prévia: conclusão manual igual já registrada (e o jogo já virou Concluído com ela, ADR-083)');
select is((select r -> 1 ->> 'status' from pv), 'FOUND', 'prévia: Hades em outra data é nova conclusão');
select is((select r -> 2 ->> 'status' from pv), 'SUGGESTED', 'prévia: Celeste está no catálogo, o dono confirma');
select is((select r -> 3 ->> 'status' from pv), 'NOT_FOUND', 'prévia: jogo desconhecido');
select is((select count(*)::int from public.game_completions), 1, 'prévia não grava nada');
select is((select count(*)::int from public.user_games), 1, 'prévia não cria jogos');

-- Datas inválidas e notas fora da faixa rejeitam o lote.
select throws_ok($j$select public.import_completions('[{"line":1,"title":"X","date_on":"2024-05-10","precision":"MONTH"}]'::jsonb, false)$j$,
  '22023', null, 'MONTH exige dia 1');
select throws_ok($j$select public.import_completions('[{"line":1,"title":"X","rating":12,"precision":"UNKNOWN"}]'::jsonb, false)$j$,
  '22023', null, 'nota de 1 a 10');

-- Confirmação: Celeste confirmada (game_id), jogo novo criado como Concluído, sugestão sem confirmar é pulada.
create temporary table cm as select public.import_completions($j$[
  {"line":2,"title":"Hades","date_on":"2024-05-01","precision":"DAY"},
  {"line":3,"title":"Hades","date_on":"2025-01-01","precision":"YEAR","rating":9,"note":"Segunda vez"},
  {"line":4,"title":"Celeste","date_on":"2023-03-01","precision":"MONTH","game_id":"01920000-0000-7000-8000-000000002002","platform":"pc"},
  {"line":5,"title":"Jogo Que Ninguém Conhece","precision":"UNKNOWN","create":true}
]$j$::jsonb, true, '01920000-0000-7000-8000-00000000e001') as r;
grant select on cm to authenticated;

select is((select string_agg(e ->> 'status', ',' order by (e ->> 'line')::int) from cm, jsonb_array_elements(r) e),
  'DUPLICATE,IMPORTED,IMPORTED,IMPORTED', 'confirmação: repetida é pulada, demais importadas');
select is((select count(*)::int from public.game_completions where origin = 'IMPORT'), 3, 'três conclusões com origin IMPORT');
select is((select count(*)::int from public.user_games where origin = 'IMPORT' and status = 'COMPLETED'), 2, 'jogos novos entram como Concluído declarado na tela');
select is((select status::text from public.user_games where id = '01920000-0000-7000-8000-00000000d001'), 'COMPLETED', 'jogo já existente: Concluído desde a conclusão manual (ADR-083)');
select is((select count(*)::int from public.xp_events), (select n from xp0), 'importar conclusões não gera XP');

-- Reimportar não duplica.
select public.import_completions($j$[
  {"line":3,"title":"Hades","date_on":"2025-01-01","precision":"YEAR","rating":9},
  {"line":4,"title":"Celeste","date_on":"2023-03-01","precision":"MONTH"}
]$j$::jsonb, true);
select is((select count(*)::int from public.game_completions where deleted_at is null), 4, 'reimportação não duplica conclusões');

-- Desfazer: leva o que a importação criou e não foi tocado.
create temporary table ud as select public.import_undo_last() as r;
grant select on ud to authenticated;
select is((select (r ->> 'undone_games')::int from ud), 2, 'desfazer leva os 2 jogos criados pela importação');
select is((select (r ->> 'undone_completions')::int from ud), 1, 'e a conclusão avulsa importada de Hades');
select is((select count(*)::int from public.game_completions where deleted_at is null), 1, 'só a conclusão manual permanece');

-- Isolamento e anon.
set local request.jwt.claims to '{"sub": "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb", "role": "authenticated"}';
select is((select count(*)::int from public.import_runs), 0, 'outro usuário não vê importações');
set local role anon;
select throws_ok($j$select public.import_completions('[]'::jsonb)$j$, '42501', null, 'anon não executa');

select * from finish();
rollback;
