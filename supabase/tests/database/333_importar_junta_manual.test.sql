-- Fase 14.5 (ADR-082): a biblioteca da loja chega depois dos zerados da planilha. O jogo que já
-- existia como cadastro manual (mesmo título normalizado) é juntado ao jogo do catálogo, sem
-- duplicar; zerados ficam onde estavam; a plataforma da loja entra.

begin;

select plan(8);

insert into auth.users (id, email) values
  ('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', 'a@teste.local');

create temporary table ctx (k text primary key, v text);
grant all on ctx to authenticated;

set local role authenticated;
set local request.jwt.claims to '{"sub": "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa", "role": "authenticated"}';

-- Zerados da planilha: o IGDB não achou na hora, viraram cadastros manuais.
select public.import_completions($j$[
  {"line":2,"title":"Marvel's Spider-Man Miles Morales","date_on":"2025-03-10","precision":"DAY","create":true},
  {"line":3,"title":"Jogo Repetido","date_on":"2025-04-10","precision":"DAY","create":true}
]$j$::jsonb, true, '01920000-0000-7000-8000-00000333f001');
-- Um segundo manual com o mesmo título: ambíguo, não junta.
reset role;
insert into public.games (id, title, owner_user_id) values
  ('01920000-0000-7000-8000-00000333a777', 'jogo repetido', 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa');
insert into public.user_games (id, user_id, game_id, status, visibility, origin) values
  ('01920000-0000-7000-8000-00000333b777', 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',
   '01920000-0000-7000-8000-00000333a777', 'BACKLOG', 'PRIVATE', 'MANUAL');
set local role authenticated;
set local request.jwt.claims to '{"sub": "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa", "role": "authenticated"}';

select is(
  (select count(*)::int from public.user_games ug join public.games g on g.id = ug.game_id
   where g.owner_user_id is not null and ug.deleted_at is null), 3,
  'antes: três jogos manuais na biblioteca'
);

-- Depois, o catálogo passou a ter os jogos (alguém importou do IGDB) e a loja chegou.
reset role;
insert into public.games (id, title) values
  ('01920000-0000-7000-8000-000000333001', 'Marvel''s Spider-Man: Miles Morales'),
  ('01920000-0000-7000-8000-000000333002', 'Jogo Repetido');

set local role service_role;
select public.catalog_link_external_refs('STEAM', '[
  {"game_id":"01920000-0000-7000-8000-000000333001","external_id":"1817190"},
  {"game_id":"01920000-0000-7000-8000-000000333002","external_id":"1817191"}]'::jsonb);
reset role;

set local role authenticated;
set local request.jwt.claims to '{"sub": "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa", "role": "authenticated"}';

insert into ctx select 'acc', (public.integration_upsert_account('STEAM', '76561198000000333', 'Steam')).id::text;
select public.import_stage_entries((select v from ctx where k = 'acc')::uuid, '[
  {"id":"1817190","title":"Marvel''s Spider-Man: Miles Morales","store":"steam","playtime_seconds":"3600","ref_source":"STEAM","ref_id":"1817190"},
  {"id":"1817191","title":"Jogo Repetido","store":"steam","playtime_seconds":"0","ref_source":"STEAM","ref_id":"1817191"}]'::jsonb);
insert into ctx select 'res', public.import_accept((select v from ctx where k = 'acc')::uuid, null, 'BACKLOG')::text;

select is(((select v from ctx where k = 'res')::jsonb ->> 'merged_manual')::int, 1,
  'Miles Morales manual foi juntado ao jogo do catálogo');
select is(((select v from ctx where k = 'res')::jsonb ->> 'created')::int, 1,
  'o título ambíguo (dois manuais) virou jogo novo, sem adivinhar');
select is(
  (select count(*)::int from public.user_games ug
   where ug.game_id = '01920000-0000-7000-8000-000000333001' and ug.deleted_at is null), 1,
  'Miles Morales: uma cópia só, agora no jogo do catálogo'
);
select is(
  (select count(*)::int from public.game_completions c
   join public.user_games ug on ug.id = c.user_game_id
   where ug.game_id = '01920000-0000-7000-8000-000000333001' and c.deleted_at is null), 1,
  'o zerado da planilha continua no jogo'
);
select is(
  (select count(*)::int from public.user_game_platforms p
   join public.user_games ug on ug.id = p.user_game_id
   where ug.game_id = '01920000-0000-7000-8000-000000333001' and p.deleted_at is null), 1,
  'a loja da importação entrou no jogo juntado'
);
select is(
  (select count(*)::int from public.game_merges m where m.to_game_id = '01920000-0000-7000-8000-000000333001'), 1,
  'a junção ficou registrada (dá para desfazer)'
);
select is(
  (select count(*)::int from public.user_games ug join public.games g on g.id = ug.game_id
   where g.normalized_title = 'jogo repetido' and ug.deleted_at is null), 3,
  'título ambíguo: os dois manuais seguem e o da loja entrou à parte'
);

select * from finish();
rollback;
