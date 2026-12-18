-- Fase 14.2A (ADR-071): a importação de zerados casa "Com quem" com os companheiros, cria os novos
-- e passa o modo solo de fábrica para co-op sem sobrescrever escolhas do dono.

begin;

select plan(13);

insert into auth.users (id, email) values ('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', 'a@teste.local');
insert into public.games (id, title) values
  ('01920000-0000-7000-8000-000000324001', 'Brick by Brick'),
  ('01920000-0000-7000-8000-000000324002', 'Lego Marvel');

set local role authenticated;
set local request.jwt.claims to '{"sub": "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa", "role": "authenticated"}';

select public.add_to_library('01920000-0000-7000-8000-00000000a001', '01920000-0000-7000-8000-000000324001');
select public.add_to_library('01920000-0000-7000-8000-00000000a002', '01920000-0000-7000-8000-000000324002');

-- Primeira importação: sem parceiros, modo solo de fábrica.
select public.import_completions($j$[
  {"line":2,"title":"Brick by Brick","date_on":"2026-01-26","precision":"DAY","mark_completed":true},
  {"line":3,"title":"Lego Marvel","date_on":"2026-02-10","precision":"DAY","mark_completed":true}
]$j$::jsonb, true, '01920000-0000-7000-8000-00000000e401');
select is((select count(*)::int from public.companions), 0, 'sem parceiros, sem companheiros');
select is((select mode::text from public.game_completions where user_game_id = '01920000-0000-7000-8000-00000000a001'), 'SOLO', 'entrou como solo');

-- Reimportar com "Com quem" e co-op: a prévia mostra o que vai acontecer e não grava nada.
create temporary table pv as select public.import_completions($j$[
  {"line":2,"title":"Brick by Brick","date_on":"2026-01-26","precision":"DAY","mode":"COOP_ONLINE","partners":["Gih","SonecaDC"]},
  {"line":3,"title":"Lego Marvel","date_on":"2026-02-10","precision":"DAY","mode":"SOLO","partners":["Gih"]}
]$j$::jsonb, false) as r;
grant select on pv to authenticated;
select is((select r -> 0 ->> 'status' from pv), 'COMPLETABLE', 'prévia: completar dados');
select is((select r -> 0 -> 'fills' from pv), '["mode","partners"]'::jsonb, 'prévia: modo e parceiros seriam completados');
select is((select r -> 0 -> 'new_partners' from pv), '["Gih","SonecaDC"]'::jsonb, 'prévia: os dois viram companheiros novos');
select is((select r -> 1 -> 'fills' from pv), '["partners"]'::jsonb, 'modo solo escolhido pelo dono não vira co-op');
select is((select count(*)::int from public.companions), 0, 'a prévia não cria companheiros');

-- Confirmação: modo, parceiros e companheiros.
select public.import_completions($j$[
  {"line":2,"title":"Brick by Brick","date_on":"2026-01-26","precision":"DAY","mode":"COOP_ONLINE","partners":["Gih","SonecaDC"]},
  {"line":3,"title":"Lego Marvel","date_on":"2026-02-10","precision":"DAY","mode":"SOLO","partners":["gih"]}
]$j$::jsonb, true);
select is((select mode::text from public.game_completions where user_game_id = '01920000-0000-7000-8000-00000000a001'), 'COOP_ONLINE', 'o solo de fábrica virou co-op online');
select is((select mode::text from public.game_completions where user_game_id = '01920000-0000-7000-8000-00000000a002'), 'SOLO', 'o solo escolhido continua solo');
select is((select count(*)::int from public.companions), 2, 'Gih e SonecaDC viraram companheiros (gih reaproveita Gih)');
select results_eq(
  $$ select name, completions_count from public.list_companions() order by name $$,
  $$ values ('Gih'::text, 2), ('SonecaDC'::text, 1) $$,
  'o Salão conta as conclusões importadas'
);

-- Idempotente: reimportar de novo não muda nada.
create temporary table pv2 as select public.import_completions($j$[
  {"line":2,"title":"Brick by Brick","date_on":"2026-01-26","precision":"DAY","mode":"COOP_ONLINE","partners":["Gih","SonecaDC"]}
]$j$::jsonb, false) as r;
grant select on pv2 to authenticated;
select is((select r -> 0 ->> 'status' from pv2), 'DUPLICATE', 'reimportar o mesmo arquivo não tem mais o que completar');
select is((select r -> 0 -> 'new_partners' from pv2), '[]'::jsonb, 'nenhum companheiro novo na segunda vez');

select * from finish();
rollback;
