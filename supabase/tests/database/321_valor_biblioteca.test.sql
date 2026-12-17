-- Fase 14B: valor da biblioteca. Regra do custo: pago > menor histórico (estimado) > atual (estimado);
-- demos e outros produtos fora do valor e do custo por hora; isolamento entre usuários.

begin;

select plan(30);

insert into auth.users (id, email) values
  ('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', 'a@teste.local'),
  ('bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb', 'b@teste.local');

insert into public.games (id, title, app_type) values
  ('01920000-0000-7000-8000-000000007001', 'Pago e jogado', 'GAME'),
  ('01920000-0000-7000-8000-000000007002', 'Só estimado pelo menor', 'GAME'),
  ('01920000-0000-7000-8000-000000007003', 'Só preço atual', 'GAME'),
  ('01920000-0000-7000-8000-000000007004', 'Grátis na loja', 'GAME'),
  ('01920000-0000-7000-8000-000000007005', 'Presente', 'GAME'),
  ('01920000-0000-7000-8000-000000007006', 'Uma Demo', 'DEMO'),
  ('01920000-0000-7000-8000-000000007007', 'Um Programa', 'PROGRAM'),
  ('01920000-0000-7000-8000-000000007008', 'Jogo de B', 'GAME');
insert into public.games (id, title, owner_user_id) values
  ('01920000-0000-7000-8000-000000007009', 'Manual sem preço', 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa');

insert into public.user_games (id, user_id, game_id, status, visibility) values
  ('01920000-0000-7000-8000-00000000d001', 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', '01920000-0000-7000-8000-000000007001', 'PLAYING', 'PRIVATE'),
  ('01920000-0000-7000-8000-00000000d002', 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', '01920000-0000-7000-8000-000000007002', 'BACKLOG', 'PRIVATE'),
  ('01920000-0000-7000-8000-00000000d003', 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', '01920000-0000-7000-8000-000000007003', 'BACKLOG', 'PRIVATE'),
  ('01920000-0000-7000-8000-00000000d004', 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', '01920000-0000-7000-8000-000000007004', 'PLAYING', 'PRIVATE'),
  ('01920000-0000-7000-8000-00000000d005', 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', '01920000-0000-7000-8000-000000007005', 'PLAYING', 'PRIVATE'),
  ('01920000-0000-7000-8000-00000000d006', 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', '01920000-0000-7000-8000-000000007006', 'PLAYING', 'PRIVATE'),
  ('01920000-0000-7000-8000-00000000d007', 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', '01920000-0000-7000-8000-000000007007', 'BACKLOG', 'PRIVATE'),
  ('01920000-0000-7000-8000-00000000d009', 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', '01920000-0000-7000-8000-000000007009', 'BACKLOG', 'PRIVATE'),
  ('01920000-0000-7000-8000-00000000d008', 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb', '01920000-0000-7000-8000-000000007008', 'PLAYING', 'PRIVATE');

-- Plataformas: Steam em 1, 2, 6; Epic em 3.
insert into public.user_game_platforms (id, user_id, user_game_id, platform_id)
select private.uuid_generate_v7(), 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', x.ug, (select id from public.platforms where slug = x.slug)
from (values
  ('01920000-0000-7000-8000-00000000d001'::uuid, 'steam'), ('01920000-0000-7000-8000-00000000d002'::uuid, 'steam'),
  ('01920000-0000-7000-8000-00000000d006'::uuid, 'steam'), ('01920000-0000-7000-8000-00000000d003'::uuid, 'epic')) x (ug, slug);

-- Horas (sessões): 10 h, 2 h, 0, 5 h, 4 h, 13 h (demo), 1 h (programa).
insert into public.game_sessions (id, user_id, user_game_id, local_date, tz, duration_seconds, source, origin)
select private.uuid_generate_v7(), 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', x.ug, '2026-05-10', 'America/Sao_Paulo', x.secs, 'MANUAL', 'MANUAL'
from (values
  ('01920000-0000-7000-8000-00000000d001'::uuid, 36000), ('01920000-0000-7000-8000-00000000d002'::uuid, 7200),
  ('01920000-0000-7000-8000-00000000d004'::uuid, 18000), ('01920000-0000-7000-8000-00000000d005'::uuid, 14400),
  ('01920000-0000-7000-8000-00000000d006'::uuid, 46800), ('01920000-0000-7000-8000-00000000d007'::uuid, 3600)) x (ug, secs);

-- Preço pago: jogo 1 pagou 25 (preço de tabela 100); jogo 5 foi presente (0).
insert into public.game_purchases (id, user_id, user_game_id, amount, currency) values
  ('01920000-0000-7000-8000-00000000e001', 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', '01920000-0000-7000-8000-00000000d001', 25, 'BRL'),
  ('01920000-0000-7000-8000-00000000e002', 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', '01920000-0000-7000-8000-00000000d005', 0, 'BRL');

-- Preços de catálogo (feitos pela service role).
set local role service_role;
select public.prices_apply('[
  {"game_id":"01920000-0000-7000-8000-000000007001","steam":{"status":"OK","app_type":"GAME","is_free":false,"currency":"BRL","amount":100,"regular":100,"url":"https://store.steampowered.com/app/1"},
   "itad":{"status":"OK","itad_game_id":"i-1","current":{"store":"gog","amount":90,"currency":"BRL"},"low":{"amount":40,"currency":"BRL","store_name":"Steam","on":"2024-01-01"}}},
  {"game_id":"01920000-0000-7000-8000-000000007002","steam":{"status":"OK","app_type":"GAME","is_free":false,"currency":"BRL","amount":80,"regular":80,"url":"https://store.steampowered.com/app/2"},
   "itad":{"status":"OK","itad_game_id":"i-2","low":{"amount":30,"currency":"BRL","store_name":"Steam","on":"2024-02-02"}}},
  {"game_id":"01920000-0000-7000-8000-000000007003","steam":{"status":"OK","app_type":"GAME","is_free":false,"currency":"BRL","amount":60,"regular":60,"url":"https://store.steampowered.com/app/3"}},
  {"game_id":"01920000-0000-7000-8000-000000007004","steam":{"status":"OK","app_type":"GAME","is_free":true,"currency":"BRL","amount":0,"url":"https://store.steampowered.com/app/4"}},
  {"game_id":"01920000-0000-7000-8000-000000007006","steam":{"status":"OK","app_type":"DEMO","is_free":true,"currency":"BRL","amount":0,"url":"https://store.steampowered.com/app/6"}},
  {"game_id":"01920000-0000-7000-8000-000000007007","steam":{"status":"OK","app_type":"PROGRAM","is_free":false,"currency":"BRL","amount":500,"url":"https://store.steampowered.com/app/7"}}
]'::jsonb);
reset role;

create temporary table ctx (k text primary key, v jsonb);
grant all on ctx to authenticated;

set local role authenticated;
set local request.jwt.claims to '{"sub": "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa", "role": "authenticated"}';
insert into ctx select 'all', public.stats_library_value();

select is((select v ->> 'games' from ctx where k = 'all')::int, 6, 'conta só jogos (5 do catálogo e o manual; demo e programa ficam de fora)');
select is((select v ->> 'demos' from ctx where k = 'all')::int, 1, 'uma demo à parte');
select is((select v ->> 'others' from ctx where k = 'all')::int, 1, 'um programa à parte');
select is((select v ->> 'played' from ctx where k = 'all')::int, 4, 'jogados: 4 de 6 (sem contar demo e programa)');
select is((select (v #>> '{hours,demo}')::int from ctx where k = 'all'), 46800, 'horas de demo em linha separada');
select is((select (v #>> '{hours,other}')::int from ctx where k = 'all'), 3600, 'horas de outros produtos separadas');
select is((select (v #>> '{hours,paid}')::int from ctx where k = 'all'), 36000 + 7200, 'horas pagas (pago 25 + estimado pelo menor)');
select is((select (v #>> '{hours,free}')::int from ctx where k = 'all'), 18000 + 14400, 'horas grátis (grátis na loja + presente)');
select is((select (v ->> 'value_current')::numeric from ctx where k = 'all'), 240::numeric, 'Vale hoje: 100 + 80 + 60 + 0 + 0 (demo e programa fora)');
select is((select (v ->> 'value_low')::numeric from ctx where k = 'all'), 40 + 30 + 60::numeric, 'Pelo menor preço: 40 + 30 + 60 (sem histórico usa o atual)');
select is((select (v ->> 'paid_total')::numeric from ctx where k = 'all'), 25::numeric, 'Você pagou: 25 (o presente soma 0)');
select is((select (v ->> 'paid_known')::int from ctx where k = 'all'), 2, 'preço informado em 2 jogos');
-- Custo por jogo: 25 (pago) + 0 (grátis) + 0 (presente) + 30 (menor) + 60 (atual); manual sem preço fica de fora.
select is((select (v ->> 'cost_known')::int from ctx where k = 'all'), 5, 'custo conhecido em 5 jogos (o manual sem preço não tem)');
select is((select (v ->> 'cost_estimated')::int from ctx where k = 'all'), 2, 'dois custos estimados');
select is((select (v #>> '{cost_per_hour,all,cost}')::numeric from ctx where k = 'all'), 25 + 30 + 60::numeric, 'custo total das leituras (todos)');
select is((select (v #>> '{cost_per_hour,paid,games}')::int from ctx where k = 'all'), 3, 'só pagos: 3 jogos com custo > 0');
select is((select (v #>> '{cost_per_hour,played,games}')::int from ctx where k = 'all'), 4, 'só jogados: 4 jogos com horas e custo');
select is(
  (select e ->> 'basis' from jsonb_array_elements((select v -> 'items' from ctx where k = 'all')) e where e ->> 'title' = 'Pago e jogado'),
  'PAID', 'o preço pago vence o de tabela'
);
select is(
  (select (e ->> 'cost')::numeric from jsonb_array_elements((select v -> 'items' from ctx where k = 'all')) e where e ->> 'title' = 'Pago e jogado'),
  25::numeric, 'The Crew: paguei 25, não 100'
);
select is(
  (select e ->> 'basis' from jsonb_array_elements((select v -> 'items' from ctx where k = 'all')) e where e ->> 'title' = 'Só estimado pelo menor'),
  'LOW', 'sem compra, vale o menor histórico (estimado)'
);
select is(
  (select e ->> 'basis' from jsonb_array_elements((select v -> 'items' from ctx where k = 'all')) e where e ->> 'title' = 'Só preço atual'),
  'CURRENT', 'sem histórico, vale o preço atual (estimado)'
);
select is(
  (select e ->> 'kind' from jsonb_array_elements((select v -> 'items' from ctx where k = 'all')) e where e ->> 'title' = 'Uma Demo'),
  'DEMO', 'a demo é sinalizada'
);
select is(
  (select e ->> 'kind' from jsonb_array_elements((select v -> 'items' from ctx where k = 'all')) e where e ->> 'title' = 'Só estimado pelo menor'),
  'COUNTED', 'R$/h só com 1 h ou mais (2 h contam)'
);
select is(
  (select (e ->> 'cost_per_hour')::numeric from jsonb_array_elements((select v -> 'items' from ctx where k = 'all')) e where e ->> 'title' = 'Pago e jogado'),
  2.5::numeric, 'R$/h do jogo pago: 25 ÷ 10 h'
);

-- Filtro por loja.
select is(
  (public.stats_library_value((select id from public.platforms where slug = 'epic')) ->> 'games')::int, 1,
  'filtro por loja: Epic tem 1 jogo'
);
select is(
  (select count(*)::int from jsonb_array_elements(public.stats_library_value() -> 'by_platform') p where p ->> 'name' = 'Steam'),
  1, 'quebra por loja traz a Steam'
);

-- Quanto paguei?: sem compra na moeda (jogos 2, 3, 4 e o manual).
select is((public.library_missing_prices() ->> 'total')::int, 4, 'faltam 4 jogos sem preço informado');
select is(
  (select e ->> 'suggested_basis' from jsonb_array_elements(public.library_missing_prices() -> 'items') e where e ->> 'title' = 'Só estimado pelo menor'),
  'LOW', 'sugestão vem do menor histórico, nunca é gravada sozinha'
);
select is((select count(*)::int from public.game_purchases where user_game_id = '01920000-0000-7000-8000-00000000d002'), 0, 'a sugestão não gravou compra');

-- Isolamento: B não vê nada de A.
set local request.jwt.claims to '{"sub": "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb", "role": "authenticated"}';
select is((public.stats_library_value() ->> 'games')::int, 1, 'B só vê o próprio jogo');

reset role;
select * from finish();
rollback;
