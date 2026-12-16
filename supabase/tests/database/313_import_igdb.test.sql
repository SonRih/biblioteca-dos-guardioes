-- Fase 12.1A: busca em lote no IGDB para a importação (ADR-065). Sugestão, nunca vínculo silencioso.

begin;

select plan(25);

insert into auth.users (id, email) values
  ('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', 'a@teste.local'),
  ('bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb', 'b@teste.local');

insert into public.games (id, title, first_release_on, first_release_precision) values
  ('01920000-0000-7000-8000-000000004001', 'Hades', '2020-09-17', 'DAY');
insert into public.games (id, title, owner_user_id) values
  ('01920000-0000-7000-8000-000000004002', 'Jogo Manual Antigo', 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa'),
  ('01920000-0000-7000-8000-000000004003', 'Manual de Outro', 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb');

set local role authenticated;
set local request.jwt.claims to '{"sub": "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa", "role": "authenticated"}';

create temporary table ctx (k text primary key, v text);
grant all on ctx to authenticated;

insert into ctx select 'acc', (public.integration_upsert_account('PLAYNITE', 'playnite', 'Playnite')).id::text;

select public.import_stage_entries((select v from ctx where k = 'acc')::uuid, $j$[
  {"id":"p1","title":"Celeste","store":"gog","release_year":2018,"playtime_seconds":"3600"},
  {"id":"p2","title":"Hollow Knight","store":"epic","release_year":2017,"playtime_seconds":"0"},
  {"id":"p3","title":"Obscuro Jogo","store":"gog","playtime_seconds":"0"},
  {"id":"p4","title":"Outlast","store":"steam","release_year":2013,"playtime_seconds":"0","ref_source":"STEAM","ref_id":"238320"},
  {"id":"p5","title":"Dredge","store":"gog","release_year":2023,"playtime_seconds":"0"}
]$j$::jsonb);

select is(
  (public.import_summary((select v from ctx where k = 'acc')::uuid) ->> 'igdb_pending')::int, 5,
  'cinco entradas sem par aguardam a busca no IGDB'
);

-- A service role liga o appid ao jogo do catálogo (feito pela Edge Function), depois o lote é gravado.
reset role;
set local role service_role;
select public.catalog_link_external_refs('STEAM',
  '[{"game_id":"01920000-0000-7000-8000-000000004001","external_id":"238320"}]'::jsonb);
reset role;
set local role authenticated;
set local request.jwt.claims to '{"sub": "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa", "role": "authenticated"}';

insert into ctx select 'e_celeste', id::text from public.external_library_entries where title = 'Celeste';
insert into ctx select 'e_hk', id::text from public.external_library_entries where title = 'Hollow Knight';
insert into ctx select 'e_obs', id::text from public.external_library_entries where title = 'Obscuro Jogo';
insert into ctx select 'e_outlast', id::text from public.external_library_entries where title = 'Outlast';
insert into ctx select 'e_dredge', id::text from public.external_library_entries where title = 'Dredge';

select lives_ok(
  format($f$select public.import_link_record(%L::uuid, jsonb_build_array(
    jsonb_build_object('entry_id', %L, 'candidate', jsonb_build_object('id','1942','title','Celeste','year',2018,'cover_url','https://images.igdb.com/igdb/image/upload/t_cover_big/co3byy.jpg')),
    jsonb_build_object('entry_id', %L, 'candidate', jsonb_build_object('id','14593','title','Hollow Knight: Silksong','year',2025,'cover_url',null)),
    jsonb_build_object('entry_id', %L, 'candidate', null),
    jsonb_build_object('entry_id', %L, 'candidate', null)
  ))$f$, (select v from ctx where k = 'acc'), (select v from ctx where k = 'e_celeste'),
         (select v from ctx where k = 'e_hk'), (select v from ctx where k = 'e_obs'), (select v from ctx where k = 'e_outlast')),
  'grava o resultado de um lote'
);

select is(
  (select match_status from public.external_library_entries where id = (select v from ctx where k = 'e_outlast')::uuid),
  'EXACT', 'a referência ligada pelo servidor vira vínculo exato'
);
select is(
  (select matched_game_id from public.external_library_entries where id = (select v from ctx where k = 'e_outlast')::uuid),
  '01920000-0000-7000-8000-000000004001'::uuid, 'ligada ao jogo do catálogo'
);
select is(
  (select match_status from public.external_library_entries where id = (select v from ctx where k = 'e_celeste')::uuid),
  'SUGGESTED', 'título + ano do IGDB vira sugestão'
);
select is(
  (select candidate_game_id from public.external_library_entries where id = (select v from ctx where k = 'e_celeste')::uuid),
  null, 'a sugestão do IGDB ainda não é um jogo do catálogo'
);
select is(
  (select count(*)::int from public.games where title = 'Celeste'), 0, 'nenhum jogo foi criado só por sugerir'
);
select is(
  (select match_status from public.external_library_entries where id = (select v from ctx where k = 'e_obs')::uuid),
  'NONE', 'sem resultado no IGDB continua sem par'
);
select isnt(
  (select igdb_checked_at from public.external_library_entries where id = (select v from ctx where k = 'e_obs')::uuid),
  null, 'e fica marcada como procurada'
);
select is(
  (select igdb_checked_at from public.external_library_entries where id = (select v from ctx where k = 'e_dredge')::uuid),
  null, 'a que não estava no lote continua para a retomada'
);
select is(
  (public.import_summary((select v from ctx where k = 'acc')::uuid) ->> 'igdb_pending')::int, 1,
  'retomada: só falta uma'
);
select is(
  (public.import_summary((select v from ctx where k = 'acc')::uuid) ->> 'high_confidence')::int, 1,
  'alta confiança: só Celeste (título idêntico e ano igual); Silksong tem título e ano diferentes'
);

-- A nova rodada do matching (reimportar o arquivo) não apaga a sugestão do IGDB.
select public.import_stage_entries((select v from ctx where k = 'acc')::uuid,
  '[{"id":"p1","title":"Celeste","store":"gog","release_year":2018,"playtime_seconds":"3700"}]'::jsonb);
select is(
  (select match_status from public.external_library_entries where id = (select v from ctx where k = 'e_celeste')::uuid),
  'SUGGESTED', 'reimportar mantém a sugestão do IGDB'
);

select is(
  public.import_high_confidence((select v from ctx where k = 'acc')::uuid, 15) -> 'total', '1'::jsonb,
  'import_high_confidence conta o total'
);
select is(
  public.import_high_confidence((select v from ctx where k = 'acc')::uuid, 15) -> 'items' -> 0 ->> 'igdb_id', '1942',
  'e devolve o id do IGDB do próximo lote'
);

select lives_ok(
  format($f$select public.import_igdb_reject(%L::uuid)$f$, (select v from ctx where k = 'e_hk')),
  '"Não é este" dispensa a sugestão'
);
select is(
  (select match_status from public.external_library_entries where id = (select v from ctx where k = 'e_hk')::uuid),
  'NONE', 'e a entrada volta para sem par'
);
select throws_ok(
  format($f$select public.import_igdb_reject(%L::uuid)$f$, (select v from ctx where k = 'e_hk')),
  'P0002', null, 'sem sugestão para dispensar'
);

-- Candidatos malformados (imagem de outro domínio) são recusados.
select throws_ok(
  format($f$select public.import_link_record(%L::uuid, jsonb_build_array(
    jsonb_build_object('entry_id', %L, 'candidate', jsonb_build_object('id','1','title','X','year',2018,'cover_url','https://evil.example/x.jpg'))))$f$,
    (select v from ctx where k = 'acc'), (select v from ctx where k = 'e_dredge')),
  '22023', null, 'capa só do domínio de imagens do IGDB'
);

select is(
  (select count(*)::int from jsonb_array_elements(public.import_manual_games(50, 0))), 0,
  'jogo manual fora da biblioteca não aparece'
);
insert into public.user_games (id, user_id, game_id, status)
values ('01920000-0000-7000-8000-000000004a01', 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', '01920000-0000-7000-8000-000000004002', 'BACKLOG');
select is(
  (public.import_manual_games(50, 0) -> 0 ->> 'title'), 'Jogo Manual Antigo',
  'jogos manuais da biblioteca são oferecidos'
);

-- Isolamento: outro usuário não grava nem lê a conta.
set local request.jwt.claims to '{"sub": "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb", "role": "authenticated"}';
select throws_ok(
  format($f$select public.import_link_record(%L::uuid, '[{"entry_id":"%s","candidate":null}]'::jsonb)$f$,
    (select v from ctx where k = 'acc'), (select v from ctx where k = 'e_dredge')),
  'P0002', null, 'outro usuário não grava resultados na conta alheia'
);
select throws_ok(
  format($f$select public.import_igdb_reject(%L::uuid)$f$, (select v from ctx where k = 'e_celeste')),
  'P0002', null, 'outro usuário não dispensa sugestão alheia'
);
select is(
  (select count(*)::int from jsonb_array_elements(public.import_manual_games(50, 0))), 0,
  'outro usuário não vê os manuais alheios (só os seus, que não estão na biblioteca)'
);

reset role;
set local role anon;
select throws_ok(
  $$select public.import_manual_games(1, 0)$$, '42501', null, 'anon não executa'
);

select * from finish();
rollback;
