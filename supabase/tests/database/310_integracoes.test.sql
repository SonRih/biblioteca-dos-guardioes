-- Fase 12B: fundação das integrações (ADR-061, ADR-011, ADR-017, doc 08).

begin;

select plan(31);

insert into auth.users (id, email) values
  ('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', 'a@teste.local'),
  ('bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb', 'b@teste.local');

insert into public.games (id, title, first_release_on, first_release_precision) values
  ('01920000-0000-7000-8000-000000001001', 'Hades', '2020-09-17', 'DAY'),
  ('01920000-0000-7000-8000-000000001002', 'Celeste', '2018-01-25', 'DAY'),
  ('01920000-0000-7000-8000-000000001003', 'Stardew Valley', '2016-02-26', 'DAY');
insert into public.game_external_refs (game_id, source, external_id) values
  ('01920000-0000-7000-8000-000000001001', 'STEAM', '1145360'),
  ('01920000-0000-7000-8000-000000001003', 'STEAM', '413150');

set local role authenticated;
set local request.jwt.claims to '{"sub": "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa", "role": "authenticated"}';

create temporary table ctx (k text primary key, v text);
grant all on ctx to authenticated;

insert into ctx select 'acc', (public.integration_upsert_account('PLAYNITE', 'playnite', 'Playnite')).id::text;
insert into ctx select 'acc2', (public.integration_upsert_account('PLAYNITE', 'playnite', 'Playnite')).id::text;
select is((select v from ctx where k = 'acc'), (select v from ctx where k = 'acc2'), 'conectar duas vezes não duplica a conta');

-- Lote malformado é rejeitado inteiro.
select throws_ok(
  format($f$select public.import_stage_entries(%L, '[{"id":"x","title":"","store":"steam"}]')$f$, (select v from ctx where k = 'acc')),
  '22023', null, 'título vazio rejeita o lote'
);
select throws_ok(
  format($f$select public.import_stage_entries(%L, '[]')$f$, (select v from ctx where k = 'acc')),
  '22023', null, 'lote vazio rejeitado'
);
select throws_ok(
  format($f$select public.import_stage_entries(%L, '[{"id":"x","title":"A","playtime_seconds":"-5"}]')$f$, (select v from ctx where k = 'acc')),
  '22023', null, 'tempo negativo rejeitado'
);

-- Hades em duas lojas (Steam por ref exata; Epic só pelo título), Celeste GOG, jogo desconhecido.
select public.import_stage_entries((select v from ctx where k = 'acc')::uuid, $j$[
  {"id":"p1","title":"Hades","store":"steam","ref_source":"STEAM","ref_id":"1145360","playtime_seconds":36000,"completed_hint":true},
  {"id":"p2","title":"Hades","store":"epic","release_year":2020,"playtime_seconds":3600},
  {"id":"p3","title":"Celeste","store":"gog","release_year":2018,"playtime_seconds":7200,"favorite_hint":true},
  {"id":"p4","title":"Jogo Que Ninguém Conhece","store":"other","playtime_seconds":60}
]$j$::jsonb);

create temporary table sm as select public.import_summary((select v from ctx where k = 'acc')::uuid) as r;
grant select on sm to authenticated;
select is((select (r ->> 'total')::int from sm), 4, 'resumo: 4 jogos');
select is((select (r ->> 'linked')::int from sm), 1, 'resumo: 1 ligado por ref exata');
select is((select (r ->> 'suggested')::int from sm), 2, 'resumo: 2 sugestões (título+ano)');
select is((select (r ->> 'unmatched')::int from sm), 1, 'resumo: 1 sem par');

-- Reimportar é idempotente.
select public.import_stage_entries((select v from ctx where k = 'acc')::uuid, $j$[
  {"id":"p1","title":"Hades","store":"steam","ref_source":"STEAM","ref_id":"1145360","playtime_seconds":36000,"completed_hint":true}
]$j$::jsonb);
select is((select count(*)::int from public.external_library_entries), 4, 'reimportar não duplica entradas');

-- Nada entra na biblioteca sem aceite.
select is((select count(*)::int from public.user_games), 0, 'staging não cria jogos');

-- Aceitar o que é exato, com status escolhido.
select throws_ok(
  format($f$select public.import_accept(%L, null, 'COMPLETED')$f$, (select v from ctx where k = 'acc')),
  '22023', null, 'importação não aceita COMPLETED como status inicial'
);
select public.import_accept((select v from ctx where k = 'acc')::uuid, null, 'BACKLOG');
select is((select count(*)::int from public.user_games where status = 'BACKLOG' and origin = 'IMPORT'), 1, 'um jogo criado com o status escolhido e origin IMPORT');
select is((select visibility::text from public.user_games limit 1), 'PRIVATE', 'jogo importado nasce privado');
select is((select count(*)::int from public.game_completions), 0, '"Concluído" na fonte não cria conclusão');
select is((select count(*)::int from public.import_suggestions where kind = 'MARK_COMPLETED' and status = 'PENDING'), 1, '"Concluído" vira sugestão');

-- Hades na Epic: confirma o par sugerido e aceita; continua UM user_game com duas plataformas.
select public.import_resolve_entry(
  (select id from public.external_library_entries where external_game_id = 'p2'), 'confirm');
select public.import_accept((select v from ctx where k = 'acc')::uuid, null, 'BACKLOG');
select is((select count(*)::int from public.user_games where game_id = '01920000-0000-7000-8000-000000001001'), 1, 'mesmo jogo em duas lojas = um user_game');
select is((select count(*)::int from public.user_game_platforms), 2, 'com duas plataformas (Steam e Epic)');

-- Tempo por fonte: Playnite agrega as duas lojas (10 h + 1 h), sem total duplicado.
select is(
  (select total_seconds::int from public.playtime_snapshots where source = 'PLAYNITE'),
  39600, 'snapshot PLAYNITE soma as lojas'
);
select is((select jsonb_array_length(public.game_import_sources((select id from public.user_games limit 1)))), 2, 'detalhe por loja disponível');

-- Sem XP nem eventos de feed.
select is((select count(*)::int from public.xp_events), 0, 'importar não gera XP');

-- Sugestão aceita: conclusão sem data, origem SUGGESTION_ACCEPTED, sem XP.
select public.import_resolve_suggestion((select id from public.import_suggestions where kind = 'MARK_COMPLETED'), true);
select is((select origin::text from public.game_completions limit 1), 'SUGGESTION_ACCEPTED', 'conclusão aceita tem origem SUGGESTION_ACCEPTED');
select is((select count(*)::int from public.xp_events), 0, 'aceitar sugestão não gera XP');

-- Isolamento.
set local request.jwt.claims to '{"sub": "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb", "role": "authenticated"}';
select is((select count(*)::int from public.external_library_entries), 0, 'outro usuário não vê entradas');
select is((select count(*)::int from public.integration_accounts), 0, 'outro usuário não vê contas');
select throws_ok(
  format($f$select public.import_summary(%L)$f$, (select v from ctx where k = 'acc')),
  'P0002', null, 'outro usuário não resume conta alheia'
);
select throws_ok('select count(*) from public.integration_credentials', '42501', null, 'credenciais sem acesso para o cliente');

-- Desfazer a última importação: o que o dono não tocou sai; o que ele mexeu fica.
set local request.jwt.claims to '{"sub": "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa", "role": "authenticated"}';
select lives_ok('select public.import_undo_last()', 'desfazer a última importação roda');

-- Desconectar mantém os dados pessoais e a origem.
select is((select status::text from public.disconnect_integration('PLAYNITE')), 'DISCONNECTED', 'desconectar marca a conta');
select is((select count(*)::int from public.external_library_entries) > 0, true, 'desconectar mantém as entradas importadas ou pendentes quando pedido');

-- anon não vê nada.
set local role anon;
select throws_ok('select count(*) from public.integration_accounts', '42501', null, 'anon sem acesso a contas');
select throws_ok('select public.import_summary(gen_random_uuid())', '42501', null, 'anon não executa RPCs de importação');

select * from finish();
rollback;
