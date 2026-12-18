-- Fase 14.1A (ADR-070): importador de zerados completo, notas com meio ponto e "completar dados".

begin;

select plan(35);

insert into auth.users (id, email) values
  ('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', 'a@teste.local'),
  ('bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb', 'b@teste.local');

insert into public.games (id, title) values
  ('01920000-0000-7000-8000-000000322001', 'Alan Wake'),
  ('01920000-0000-7000-8000-000000322002', 'Green Hell');

set local role authenticated;
set local request.jwt.claims to '{"sub": "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa", "role": "authenticated"}';

-- Alan Wake veio da Steam e está "Na fila"; já existe uma conclusão (de uma importação antiga, sem dados).
select public.add_to_library('01920000-0000-7000-8000-00000000f001', '01920000-0000-7000-8000-000000322001', p_status => 'BACKLOG');
select public.add_to_library('01920000-0000-7000-8000-00000000f002', '01920000-0000-7000-8000-000000322002', p_status => 'PLAYING');
select public.save_completion('01920000-0000-7000-8000-00000000f101', '01920000-0000-7000-8000-00000000f001', 'DAY', '2024-05-01', p_mark_completed => false);

-- Meio ponto: jogo e conclusão aceitam 7,5; 7,3 e 10,5 não.
select lives_ok($$ select public.save_completion('01920000-0000-7000-8000-00000000f102', '01920000-0000-7000-8000-00000000f002', 'YEAR', '2023-01-01', p_rating => 7.5, p_mark_completed => false) $$, 'conclusão aceita nota 7,5');
select is((select rating from public.game_completions where id = '01920000-0000-7000-8000-00000000f102'), 7.5, 'a nota de 7,5 é guardada sem arredondar');
select throws_ok($$ select public.save_completion('01920000-0000-7000-8000-00000000f103', '01920000-0000-7000-8000-00000000f002', 'YEAR', '2022-01-01', p_rating => 7.3, p_mark_completed => false) $$, '23514', null, 'nota 7,3 recusada');
select throws_ok($$ update public.user_games set rating = 10.5 where id = '01920000-0000-7000-8000-00000000f002' $$, '23514', null, 'nota 10,5 recusada no jogo');
select lives_ok($$ update public.user_games set rating = 8.5 where id = '01920000-0000-7000-8000-00000000f002' $$, 'jogo aceita 8,5');
update public.user_games set rating = null where id = '01920000-0000-7000-8000-00000000f002';
select is((select round(avg(rating), 2) from public.game_completions where user_game_id = '01920000-0000-7000-8000-00000000f002'), 7.50, 'média respeita meio ponto');

create temporary table xp0 as select count(*)::int as n from public.xp_events;
grant select on xp0 to authenticated;

-- Prévia: Alan Wake (conclusão igual já registrada, jogo na fila) vira "completar dados"; nada é gravado.
create temporary table pv as select public.import_completions($j$[
  {"line":2,"title":"Alan Wake","date_on":"2024-05-01","precision":"DAY","rating":8.5,"duration_seconds":22800,"kind":"FULL","partners":["Leo","Rafa"],"note":"Ótimo"},
  {"line":3,"title":"Minecraft","precision":"UNKNOWN","rating":9,"duration_seconds":3600,"kind":"MAIN","partners":[]}
]$j$::jsonb, false) as r;
grant select on pv to authenticated;
select is((select r -> 0 ->> 'status' from pv), 'COMPLETABLE', 'prévia: conclusão igual já registrada vira completar dados');
select is((select r -> 0 -> 'fills' from pv), '["duration","rating","kind","note","partners"]'::jsonb, 'prévia mostra o que seria completado');
select is((select r -> 0 ->> 'game_status' from pv), 'BACKLOG', 'prévia mostra o status atual do jogo');
select is((select (r -> 0 ->> 'status_pending')::boolean from pv), true, 'prévia: status pendente (o dono decide)');
select is((select (r -> 0 ->> 'game_rating_will_set')::boolean from pv), true, 'prévia: a nota iria para "Sua avaliação" (vazia)');
select is((select r -> 1 ->> 'status' from pv), 'NOT_FOUND', 'prévia: jogo desconhecido');
select is((select count(*)::int from public.completion_participants), 0, 'prévia não grava parceiros');
select is((select status::text from public.user_games where id = '01920000-0000-7000-8000-00000000f001'), 'BACKLOG', 'prévia não muda o status');

-- Confirmação SEM marcar como Concluído: completa dados, status e nota do jogo (vazia) como pedido.
create temporary table c1 as select public.import_completions($j$[
  {"line":2,"title":"Alan Wake","date_on":"2024-05-01","precision":"DAY","rating":8.5,"duration_seconds":22800,"kind":"FULL","partners":["Leo","Rafa"],"note":"Ótimo","mark_completed":false}
]$j$::jsonb, true, '01920000-0000-7000-8000-00000000e301') as r;
grant select on c1 to authenticated;
select is((select r -> 0 ->> 'status' from c1), 'UPDATED', 'confirmação: dados completados');
select is((select status::text from public.user_games where id = '01920000-0000-7000-8000-00000000f001'), 'BACKLOG', 'status só muda com a confirmação do dono');
select results_eq(
  $$ select duration_seconds, rating, kind::text from public.game_completions where id = '01920000-0000-7000-8000-00000000f101' $$,
  $$ values (22800, 8.5::numeric, 'FULL'::text) $$,
  'tempo, nota (8,5) e tipo preenchidos');
select is((select count(*)::int from public.completion_participants where completion_id = '01920000-0000-7000-8000-00000000f101' and kind = 'GUEST'), 2, 'parceiros por nome (GUEST)');
select is((select rating from public.user_games where id = '01920000-0000-7000-8000-00000000f001'), 8.5, 'nota também em "Sua avaliação" quando estava vazia');

-- Idempotente: repetir não muda nada.
create temporary table rv0 as select row_version from public.game_completions where id = '01920000-0000-7000-8000-00000000f101';
grant select on rv0 to authenticated;
select public.import_completions($j$[
  {"line":2,"title":"Alan Wake","date_on":"2024-05-01","precision":"DAY","rating":8.5,"duration_seconds":22800,"kind":"FULL","partners":["Leo","Rafa"],"note":"Ótimo","mark_completed":false}
]$j$::jsonb, true);
select is((select row_version from public.game_completions where id = '01920000-0000-7000-8000-00000000f101'), (select row_version from rv0), 'repetir não altera a conclusão');
select is((select count(*)::int from public.completion_participants where completion_id = '01920000-0000-7000-8000-00000000f101'), 2, 'nem duplica parceiros');
select is((select count(*)::int from public.game_completions where user_game_id = '01920000-0000-7000-8000-00000000f001' and deleted_at is null), 1, 'nem duplica conclusões');

-- Nunca sobrescreve o que o dono tem: com outros valores na planilha, nada muda.
select public.import_completions($j$[
  {"line":2,"title":"Alan Wake","date_on":"2024-05-01","precision":"DAY","rating":5,"duration_seconds":100,"kind":"CHALLENGE","partners":["Outro"],"note":"Outra"}
]$j$::jsonb, true);
select results_eq(
  $$ select duration_seconds, rating, kind::text from public.game_completions where id = '01920000-0000-7000-8000-00000000f101' $$,
  $$ values (22800, 8.5::numeric, 'FULL'::text) $$,
  'o que já estava preenchido não é sobrescrito');
select is((select rating from public.user_games where id = '01920000-0000-7000-8000-00000000f001'), 8.5, 'a avaliação do jogo não é sobrescrita');

-- Marcar como Concluído: só com mark_completed, e vira evento de status normal.
select public.import_completions($j$[
  {"line":2,"title":"Alan Wake","date_on":"2024-05-01","precision":"DAY","mark_completed":true}
]$j$::jsonb, true);
select is((select status::text from public.user_games where id = '01920000-0000-7000-8000-00000000f001'), 'COMPLETED', 'com a confirmação o jogo vira Concluído');
select is((select count(*)::int from public.user_game_status_events where user_game_id = '01920000-0000-7000-8000-00000000f001' and to_status = 'COMPLETED'), 1, 'com evento de status');

-- Nota no jogo só se vazia: Green Hell já tem avaliação 6.
update public.user_games set rating = 6 where id = '01920000-0000-7000-8000-00000000f002';
select public.import_completions($j$[
  {"line":2,"title":"Green Hell","date_on":"2021-01-01","precision":"YEAR","rating":9.5}
]$j$::jsonb, true);
select is((select rating from public.user_games where id = '01920000-0000-7000-8000-00000000f002'), 6.0, 'nota do jogo já preenchida é preservada');

-- Jogo novo: a nota vai também para "Sua avaliação"; tempo, tipo e parceiros vão na conclusão; sem XP.
select public.import_completions($j$[
  {"line":3,"title":"Minecraft","precision":"UNKNOWN","rating":9,"duration_seconds":3600,"kind":"MAIN_PLUS_EXTRAS","partners":["Ana","ana","Beto"],"create":true}
]$j$::jsonb, true, '7fffffff-ffff-7fff-8fff-ffffffffffff');
select is((select rating from public.user_games ug join public.games g on g.id = ug.game_id where g.title = 'Minecraft'), 9.0, 'jogo novo recebe a nota em "Sua avaliação"');
select is((select count(*)::int from public.completion_participants p join public.game_completions c on c.id = p.completion_id join public.user_games ug on ug.id = c.user_game_id join public.games g on g.id = ug.game_id where g.title = 'Minecraft'), 2, 'parceiros repetidos (ignorando maiúsculas) contam uma vez');
select is((select count(*)::int from public.xp_events), (select n from xp0), 'importar não gera XP por item');

-- Desfazer ainda leva o jogo novo, mesmo com a nota que a importação gravou.
select is((select (public.import_undo_last() ->> 'undone_games')::int), 1, 'desfazer leva o jogo novo (a nota gravada pela importação não conta como edição)');

-- Entradas inválidas rejeitam o lote.
select throws_ok($j$select public.import_completions('[{"line":1,"title":"X","rating":7.3,"precision":"UNKNOWN"}]'::jsonb, false)$j$, '22023', null, 'nota fora do passo de 0,5');
select throws_ok($j$select public.import_completions('[{"line":1,"title":"X","duration_seconds":0,"precision":"UNKNOWN"}]'::jsonb, false)$j$, '22023', null, 'tempo inválido');

-- Isolamento: B não vê nada de A.
set local request.jwt.claims to '{"sub": "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb", "role": "authenticated"}';
select is((select count(*)::int from public.completion_participants), 0, 'outro usuário não vê os parceiros');
select is((select count(*)::int from public.game_completions), 0, 'nem as conclusões');

select * from finish();
rollback;
