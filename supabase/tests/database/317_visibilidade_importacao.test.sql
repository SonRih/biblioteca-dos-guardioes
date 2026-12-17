-- Fase 13.1A: importações respeitam a visibilidade padrão; correção só com consentimento;
-- visibilidade em lote. Privado por padrão continua valendo.

begin;

select plan(33);

insert into auth.users (id, email) values
  ('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', 'a@teste.local'),
  ('bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb', 'b@teste.local'),
  ('cccccccc-cccc-4ccc-8ccc-cccccccccccc', 'c@teste.local'),
  ('dddddddd-dddd-4ddd-8ddd-dddddddddddd', 'd@teste.local'),
  ('eeeeeeee-eeee-4eee-8eee-eeeeeeeeeeee', 'e@teste.local');

insert into public.friendships (requester_id, addressee_id, status) values
  ('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb', 'ACCEPTED'),
  ('dddddddd-dddd-4ddd-8ddd-dddddddddddd', 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb', 'ACCEPTED');

-- A escolheu "Amigos" (como no onboarding); D ficou no padrão PRIVATE; E abre jogos mas fecha a biblioteca.
update public.user_settings set library_visibility = 'FRIENDS', default_game_visibility = 'FRIENDS',
  default_completion_visibility = 'FRIENDS' where user_id = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
update public.user_settings set library_visibility = 'FRIENDS'
  where user_id = 'dddddddd-dddd-4ddd-8ddd-dddddddddddd';
update public.user_settings set library_visibility = 'PRIVATE', default_game_visibility = 'FRIENDS'
  where user_id = 'eeeeeeee-eeee-4eee-8eee-eeeeeeeeeeee';

insert into public.games (id, title) values
  ('01920000-0000-7000-8000-000000005001', 'Jogo Steam 1'),
  ('01920000-0000-7000-8000-000000005002', 'Jogo Steam 2'),
  ('01920000-0000-7000-8000-000000005003', 'Jogo Planilha'),
  ('01920000-0000-7000-8000-000000005004', 'Legado 1'),
  ('01920000-0000-7000-8000-000000005005', 'Legado 2'),
  ('01920000-0000-7000-8000-000000005006', 'Legado editado'),
  ('01920000-0000-7000-8000-000000005007', 'Manual'),
  ('01920000-0000-7000-8000-000000005008', 'Legado de E');

-- Importados antes da correção: PRIVATE fixo. Um deles foi editado depois (row_version 2).
insert into public.user_games (id, user_id, game_id, status, visibility, origin) values
  ('01920000-0000-7000-8000-00000000a004', 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', '01920000-0000-7000-8000-000000005004', 'BACKLOG', 'PRIVATE', 'IMPORT'),
  ('01920000-0000-7000-8000-00000000a005', 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', '01920000-0000-7000-8000-000000005005', 'BACKLOG', 'PRIVATE', 'IMPORT'),
  ('01920000-0000-7000-8000-00000000a006', 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', '01920000-0000-7000-8000-000000005006', 'BACKLOG', 'PRIVATE', 'IMPORT'),
  ('01920000-0000-7000-8000-00000000a007', 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', '01920000-0000-7000-8000-000000005007', 'BACKLOG', 'PRIVATE', 'MANUAL'),
  ('01920000-0000-7000-8000-00000000e008', 'eeeeeeee-eeee-4eee-8eee-eeeeeeeeeeee', '01920000-0000-7000-8000-000000005008', 'BACKLOG', 'PRIVATE', 'IMPORT');
update public.user_games set status = 'PLAYING' where id = '01920000-0000-7000-8000-00000000a006';

-- Referências da Steam para o catálogo (feito pela service role, antes do envio).
set local role service_role;
select public.catalog_link_external_refs('STEAM', '[
  {"game_id":"01920000-0000-7000-8000-000000005001","external_id":"9001"},
  {"game_id":"01920000-0000-7000-8000-000000005002","external_id":"9002"}]'::jsonb);
reset role;

create temporary table ctx (k text primary key, v text);
grant all on ctx to authenticated;

-- ---------------------------------------------------------------------------
-- Importação da Steam por A (padrão "Amigos")
-- ---------------------------------------------------------------------------
set local role authenticated;
set local request.jwt.claims to '{"sub": "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa", "role": "authenticated"}';

insert into ctx select 'acc', (public.integration_upsert_account('STEAM', '76561198000000001', 'Steam')).id::text;
select public.import_stage_entries((select v from ctx where k = 'acc')::uuid, '[
  {"id":"9001","title":"Jogo Steam 1","store":"steam","playtime_seconds":"0","ref_source":"STEAM","ref_id":"9001"},
  {"id":"9002","title":"Jogo Steam 2","store":"steam","playtime_seconds":"0","ref_source":"STEAM","ref_id":"9002"}]'::jsonb);
select is(
  (public.import_accept((select v from ctx where k = 'acc')::uuid, null, 'BACKLOG') ->> 'created')::int, 2,
  'A importou 2 jogos da Steam'
);
select is(
  (select count(*)::int from public.user_games where origin = 'IMPORT' and visibility = 'FRIENDS'
     and game_id in ('01920000-0000-7000-8000-000000005001', '01920000-0000-7000-8000-000000005002')), 2,
  'importação da Steam usa o padrão de A (Amigos), não PRIVATE fixo'
);

-- Planilha de zerados: jogo novo e conclusão com os padrões.
select public.import_completions('[{"line":2,"title":"Jogo Planilha","date_on":"2024-05-01","precision":"DAY","game_id":"01920000-0000-7000-8000-000000005003"}]'::jsonb, true,
  '01920000-0000-7000-8000-00000000f001');
select is(
  (select visibility::text from public.user_games where game_id = '01920000-0000-7000-8000-000000005003'), 'FRIENDS',
  'planilha: jogo novo com o padrão de jogos de A'
);
select is(
  (select visibility::text from public.game_completions where origin = 'IMPORT' limit 1), 'FRIENDS',
  'planilha: conclusão com o padrão de conclusões de A'
);

-- ---------------------------------------------------------------------------
-- Quem vê o quê
-- ---------------------------------------------------------------------------
set local request.jwt.claims to '{"sub": "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb", "role": "authenticated"}';
select is(
  (select count(*)::int from public.user_games where user_id = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa'
     and game_id in ('01920000-0000-7000-8000-000000005001', '01920000-0000-7000-8000-000000005002', '01920000-0000-7000-8000-000000005003')),
  3, 'o amigo B vê os 3 jogos importados por A'
);
select is(
  (select count(*)::int from public.game_completions where user_id = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa'), 1,
  'o amigo B vê a conclusão importada'
);
set local request.jwt.claims to '{"sub": "cccccccc-cccc-4ccc-8ccc-cccccccccccc", "role": "authenticated"}';
select is(
  (select count(*)::int from public.user_games where user_id = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa'), 0,
  'o não amigo C não vê nada de A'
);
reset role;
set local role anon;
select is(
  (select count(*)::int from public.user_games where user_id = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa'), 0,
  'o anônimo não vê nada de A'
);

-- D (padrão PRIVATE) continua privado ao importar.
reset role;
set local role authenticated;
set local request.jwt.claims to '{"sub": "dddddddd-dddd-4ddd-8ddd-dddddddddddd", "role": "authenticated"}';
insert into ctx select 'accd', (public.integration_upsert_account('STEAM', '76561198000000004', 'Steam')).id::text;
select public.import_stage_entries((select v from ctx where k = 'accd')::uuid, '[
  {"id":"9001","title":"Jogo Steam 1","store":"steam","playtime_seconds":"0","ref_source":"STEAM","ref_id":"9001"}]'::jsonb);
select public.import_accept((select v from ctx where k = 'accd')::uuid, null, 'BACKLOG');
select is(
  (select visibility::text from public.user_games where user_id = 'dddddddd-dddd-4ddd-8ddd-dddddddddddd'), 'PRIVATE',
  'quem tem o padrão PRIVATE continua privado'
);
set local request.jwt.claims to '{"sub": "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb", "role": "authenticated"}';
select is(
  (select count(*)::int from public.user_games where user_id = 'dddddddd-dddd-4ddd-8ddd-dddddddddddd'), 0,
  'o amigo de D não vê o que D manteve privado'
);

-- ---------------------------------------------------------------------------
-- Correção com consentimento (A tem legados PRIVATE)
-- ---------------------------------------------------------------------------
set local request.jwt.claims to '{"sub": "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa", "role": "authenticated"}';
select is(
  (public.import_visibility_overview() ->> 'games')::int, 2,
  'candidatos: só os importados, privados e nunca editados (2 de 4 legados; o editado e o manual ficam de fora)'
);
select is((public.import_visibility_overview() ->> 'target_game'), 'FRIENDS', 'o alvo é o padrão atual (Amigos)');
select is((public.import_visibility_overview() ->> 'dismissed')::boolean, false, 'o aviso ainda não foi decidido');
select is(
  (select visibility::text from public.user_games where id = '01920000-0000-7000-8000-00000000a004'), 'PRIVATE',
  'nada mudou sozinho: a migration não altera a visibilidade de ninguém'
);

set local request.jwt.claims to '{"sub": "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb", "role": "authenticated"}';
select is(
  (select count(*)::int from public.user_games where user_id = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa'), 3,
  'antes de aplicar, B continua vendo só os 3 já corretos'
);
-- B não consegue aplicar nem decidir nada em nome de A: as RPCs agem só sobre quem chama.
select is((public.apply_import_visibility_default() ->> 'games')::int, 0, 'B chamar a RPC não afeta os jogos de A');
select is(
  (select count(*)::int from public.user_games where id = '01920000-0000-7000-8000-00000000a004'), 0,
  'e o jogo legado de A segue invisível para B'
);

set local request.jwt.claims to '{"sub": "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa", "role": "authenticated"}';
select is((public.apply_import_visibility_default() ->> 'games')::int, 2, 'aplicar o padrão muda os 2 candidatos');
select is(
  (select visibility::text from public.user_games where id = '01920000-0000-7000-8000-00000000a006'), 'PRIVATE',
  'o jogo que o dono editou continua como estava'
);
select is(
  (select visibility::text from public.user_games where id = '01920000-0000-7000-8000-00000000a007'), 'PRIVATE',
  'o jogo manual privado não é tocado'
);
select is((public.apply_import_visibility_default() ->> 'games')::int, 0, 'idempotente: segunda aplicação não muda nada');
select is((public.import_visibility_overview() ->> 'dismissed')::boolean, true, 'aplicar encerra o aviso');
set local request.jwt.claims to '{"sub": "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb", "role": "authenticated"}';
select is(
  (select count(*)::int from public.user_games where user_id = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa'), 5,
  'depois de aplicar, B vê os 2 jogos corrigidos (5 no total)'
);

-- Teto da cadeia: E abre jogos mas fecha a biblioteca no perfil; nada é ampliado.
set local request.jwt.claims to '{"sub": "eeeeeeee-eeee-4eee-8eee-eeeeeeeeeeee", "role": "authenticated"}';
select is((public.import_visibility_overview() ->> 'games')::int, 0, 'teto: com a biblioteca fechada no perfil, não há o que aplicar');
select is((public.apply_import_visibility_default() ->> 'games')::int, 0, 'teto: aplicar não amplia além da seção biblioteca');
select is(
  (select visibility::text from public.user_games where id = '01920000-0000-7000-8000-00000000e008'), 'PRIVATE',
  'teto: o jogo de E segue privado'
);

-- "Manter como está" só registra a escolha.
set local request.jwt.claims to '{"sub": "dddddddd-dddd-4ddd-8ddd-dddddddddddd", "role": "authenticated"}';
select lives_ok('select public.dismiss_import_visibility_prompt()', 'D escolhe "Manter como está"');
select is((public.import_visibility_overview() ->> 'dismissed')::boolean, true, 'o aviso de D não volta');

-- ---------------------------------------------------------------------------
-- Visibilidade em lote
-- ---------------------------------------------------------------------------
set local request.jwt.claims to '{"sub": "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa", "role": "authenticated"}';
select is(
  public.set_games_visibility(array['01920000-0000-7000-8000-00000000a006', '01920000-0000-7000-8000-00000000a007']::uuid[], 'FRIENDS'), 2,
  'o dono muda a visibilidade de vários jogos de uma vez'
);
select is(
  public.set_games_visibility(array['01920000-0000-7000-8000-00000000a006']::uuid[], 'FRIENDS'), 0,
  'sem mudança, nada é contado'
);
set local request.jwt.claims to '{"sub": "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb", "role": "authenticated"}';
select is(
  public.set_games_visibility(array['01920000-0000-7000-8000-00000000a006']::uuid[], 'PUBLIC'), 0,
  'outro usuário não altera jogos alheios'
);
select throws_ok(
  $q$select public.set_games_visibility((select array_agg(gen_random_uuid()) from generate_series(1, 501)), 'FRIENDS')$q$,
  '22023', null, 'limite de 500 jogos por chamada'
);
reset role;
set local role anon;
select throws_ok(
  $q$select public.set_games_visibility(array[gen_random_uuid()], 'FRIENDS')$q$, '42501', null,
  'anônimo não executa a visibilidade em lote'
);

select * from finish();
rollback;
