-- Fase 14A: demos e programas da Steam podem ser importados marcados ("Importar como demo").
-- A fonte só sugere o tipo; o jogo só vira demo quando o dono escolhe.

begin;

select plan(9);

insert into auth.users (id, email) values
  ('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', 'a@teste.local'),
  ('bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb', 'b@teste.local');

create temporary table ctx (k text primary key, v text);
grant all on ctx to authenticated;

set local role authenticated;
set local request.jwt.claims to '{"sub": "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa", "role": "authenticated"}';

insert into ctx select 'acc', (public.integration_upsert_account('STEAM', '76561198000000001', 'Steam')).id::text;
select public.import_stage_entries((select v from ctx where k = 'acc')::uuid, '[
  {"id":"7001","title":"Dead as Disco Demo","store":"steam","playtime_seconds":"46800","app_type":"DEMO"},
  {"id":"7002","title":"Ferramenta Qualquer","store":"steam","playtime_seconds":"60","app_type":"PROGRAM"},
  {"id":"7003","title":"Jogo Normal","store":"steam","playtime_seconds":"3600"}]'::jsonb);

select is(
  (select e ->> 'app_type' from jsonb_array_elements(public.import_review((select v from ctx where k = 'acc')::uuid, 'unmatched')) e
   where e ->> 'title' = 'Dead as Disco Demo'),
  'DEMO', 'a revisão mostra o tipo sugerido'
);
select is(
  (select e ->> 'app_type' from jsonb_array_elements(public.import_review((select v from ctx where k = 'acc')::uuid, 'unmatched')) e
   where e ->> 'title' = 'Jogo Normal'),
  null, 'sem sugestão, sem tipo'
);
select throws_ok(
  $$select public.import_stage_entries((select v from ctx where k = 'acc')::uuid,
    '[{"id":"7009","title":"X","store":"steam","app_type":"HACK"}]'::jsonb)$$,
  '22023', null, 'tipo inválido é recusado'
);

-- Nada vira demo sozinho: criar como jogo comum não marca.
select public.import_resolve_entry((select id from public.external_library_entries where external_game_id = '7003'), 'create_manual');
select is((select app_type from public.games where title = 'Jogo Normal' and owner_user_id is not null), 'GAME', 'criar como manual não marca demo');

select public.import_resolve_entry((select id from public.external_library_entries where external_game_id = '7001'), 'create_demo');
select is((select app_type from public.games where title = 'Dead as Disco Demo'), 'DEMO', '"Importar como demo" marca o tipo');
select public.import_resolve_entry((select id from public.external_library_entries where external_game_id = '7002'), 'create_program');
select is((select app_type from public.games where title = 'Ferramenta Qualquer'), 'PROGRAM', '"Importar como programa" marca o tipo');

select is(
  (public.import_accept((select v from ctx where k = 'acc')::uuid, null, 'BACKLOG') ->> 'created')::int, 3,
  'depois de marcadas, as entradas são importadas normalmente'
);
select is(
  (select count(*)::int from public.user_games ug join public.games g on g.id = ug.game_id where g.app_type = 'DEMO'),
  1, 'a demo está na biblioteca como demo'
);

-- Isolamento: B não vê nada de A.
set local request.jwt.claims to '{"sub": "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb", "role": "authenticated"}';
select is((select count(*)::int from public.games where title = 'Dead as Disco Demo'), 0, 'a demo de A é invisível para B');

select * from finish();
rollback;
