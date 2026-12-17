-- Fase 14A: preços e dados de loja do catálogo. Tabelas globais: o cliente só lê; só a service_role
-- escreve (por prices_apply, que valida). Fila por usuário, cache de 1 dia, demos marcadas.

begin;

select plan(37);

insert into auth.users (id, email) values
  ('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', 'a@teste.local'),
  ('bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb', 'b@teste.local');

insert into public.games (id, title) values
  ('01920000-0000-7000-8000-000000006001', 'Jogo da Steam'),
  ('01920000-0000-7000-8000-000000006002', 'Jogo sem Steam'),
  ('01920000-0000-7000-8000-000000006003', 'Jogo de B'),
  ('01920000-0000-7000-8000-000000006004', 'Wishlist de A');
insert into public.games (id, title, owner_user_id) values
  ('01920000-0000-7000-8000-000000006009', 'Manual de A', 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa');

insert into public.user_games (id, user_id, game_id, status, visibility) values
  ('01920000-0000-7000-8000-00000000b001', 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', '01920000-0000-7000-8000-000000006001', 'BACKLOG', 'PRIVATE'),
  ('01920000-0000-7000-8000-00000000b002', 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', '01920000-0000-7000-8000-000000006002', 'BACKLOG', 'PRIVATE'),
  ('01920000-0000-7000-8000-00000000b009', 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', '01920000-0000-7000-8000-000000006009', 'BACKLOG', 'PRIVATE'),
  ('01920000-0000-7000-8000-00000000b003', 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb', '01920000-0000-7000-8000-000000006003', 'BACKLOG', 'PRIVATE');
insert into public.wishlist_items (id, user_id, game_id) values
  ('01920000-0000-7000-8000-00000000c001', 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', '01920000-0000-7000-8000-000000006004');

set local role service_role;
select public.catalog_link_external_refs('STEAM', '[{"game_id":"01920000-0000-7000-8000-000000006001","external_id":"4001"}]'::jsonb);
reset role;

-- ---------------------------------------------------------------------------
-- Grants e RLS
-- ---------------------------------------------------------------------------
select is(
  (select count(*)::int from information_schema.role_table_grants
   where table_schema = 'public' and table_name in ('game_store_data', 'price_observations', 'price_lows')
     and grantee in ('anon', 'authenticated') and privilege_type <> 'SELECT'),
  0, 'o cliente não tem escrita nas tabelas de preço'
);
select is(
  (select count(*)::int from information_schema.role_table_grants
   where table_schema = 'public' and table_name in ('game_store_data', 'price_observations', 'price_lows')
     and grantee = 'anon'),
  0, 'anônimo não lê preços'
);
select is(
  (select count(*)::int from pg_tables where schemaname = 'public'
   and tablename in ('game_store_data', 'price_observations', 'price_lows') and rowsecurity),
  3, 'RLS ligada nas três tabelas'
);
select ok(has_function_privilege('service_role', 'public.prices_apply(jsonb, text)', 'execute'), 'service_role grava preços');
select ok(not has_function_privilege('authenticated', 'public.prices_apply(jsonb, text)', 'execute'), 'authenticated não grava preços');
select ok(not has_function_privilege('anon', 'public.catalog_prices(uuid[], text)', 'execute'), 'anônimo não lê o resumo de preços');

-- ---------------------------------------------------------------------------
-- Fila de A: wishlist primeiro; manual e jogo de B nunca entram; só o jogo com Steam consulta a Steam
-- ---------------------------------------------------------------------------
set local role authenticated;
set local request.jwt.claims to '{"sub": "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa", "role": "authenticated"}';

select is((public.prices_refresh_targets('all') ->> 'remaining')::int, 3, 'fila de A: 3 jogos do catálogo (manual e jogo de B fora)');
select is(
  public.prices_refresh_targets('all') -> 'items' -> 0 ->> 'game_id', '01920000-0000-7000-8000-000000006004',
  'a wishlist vem primeiro'
);
select is(
  (select (i ->> 'need_steam')::boolean from jsonb_array_elements(public.prices_refresh_targets('all') -> 'items') i
   where i ->> 'game_id' = '01920000-0000-7000-8000-000000006001'),
  true, 'jogo com appid consulta a Steam'
);
select is(
  (select (i ->> 'need_steam')::boolean from jsonb_array_elements(public.prices_refresh_targets('all') -> 'items') i
   where i ->> 'game_id' = '01920000-0000-7000-8000-000000006002'),
  false, 'jogo sem appid não consulta a Steam (o ITAD cobre por título)'
);
select is((public.prices_refresh_targets('wishlist') ->> 'remaining')::int, 1, 'escopo wishlist');
select is((public.prices_refresh_targets('library') ->> 'remaining')::int, 2, 'escopo biblioteca');
select throws_ok($$select public.prices_refresh_targets('x')$$, '22023', 'escopo inválido', 'escopo inválido é recusado');
select throws_ok(
  $$select public.prices_apply('[{"game_id":"01920000-0000-7000-8000-000000006001"}]'::jsonb)$$,
  '42501', null, 'A não grava preços'
);
reset role;

-- ---------------------------------------------------------------------------
-- Gravação pela service_role
-- ---------------------------------------------------------------------------
set local role service_role;
select is(public.prices_apply('[
  {"game_id":"01920000-0000-7000-8000-000000006001",
   "steam":{"status":"OK","app_type":"GAME","is_free":false,"currency":"BRL","amount":29.99,"regular":59.99,"discount":50,
            "developers":["Estúdio X"],"publishers":["Editora Y"],"windows":true,"mac":false,"linux":true,
            "url":"https://store.steampowered.com/app/4001"},
   "itad":{"status":"OK","itad_game_id":"018d937f-1111-7000-8000-000000000001","itad_url":"https://isthereanydeal.com/game/jogo-da-steam/info/",
           "current":{"store":"gog","amount":24.5,"regular":59.99,"cut":59,"currency":"BRL","url":"https://www.gog.com/game/x"},
           "low":{"amount":19.9,"currency":"BRL","store_name":"Steam","on":"2024-06-27"}}},
  {"game_id":"01920000-0000-7000-8000-000000006002",
   "itad":{"status":"NOT_FOUND"}},
  {"game_id":"01920000-0000-7000-8000-000000006004",
   "steam":{"status":"OK","app_type":"DEMO","is_free":true,"currency":"BRL","amount":0,"url":"https://store.steampowered.com/app/4002"},
   "itad":{"status":"NO_PRICE"}}
]'::jsonb), 3, 'prices_apply gravou 3 jogos');
reset role;

select is((select count(*)::int from public.price_observations where game_id = '01920000-0000-7000-8000-000000006001'), 2, 'duas leituras (Steam e ITAD) no jogo 1');
select is((select amount from public.price_lows where game_id = '01920000-0000-7000-8000-000000006001'), 19.90::numeric, 'menor histórico gravado');
select is((select app_type from public.games where id = '01920000-0000-7000-8000-000000006004'), 'DEMO', 'a Steam marca o tipo do jogo');
select is((select developers from public.game_store_data where game_id = '01920000-0000-7000-8000-000000006001'), array['Estúdio X'], 'desenvolvedora gravada');
select is((select supports_linux from public.game_store_data where game_id = '01920000-0000-7000-8000-000000006001'), true, 'sistemas suportados gravados');

-- ---------------------------------------------------------------------------
-- Cache de 1 dia: quem foi consultado hoje sai da fila; o botão relaxa para 1 hora
-- ---------------------------------------------------------------------------
set local role authenticated;
set local request.jwt.claims to '{"sub": "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa", "role": "authenticated"}';
select is((public.prices_refresh_targets('all') ->> 'remaining')::int, 0, 'tudo consultado hoje: fila vazia (1x por dia)');
reset role;
update public.game_store_data set steam_checked_at = now() - interval '2 hours', itad_checked_at = now() - interval '2 hours'
  where game_id = '01920000-0000-7000-8000-000000006001';
set local role authenticated;
set local request.jwt.claims to '{"sub": "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa", "role": "authenticated"}';
select is((public.prices_refresh_targets('all') ->> 'remaining')::int, 0, 'com 2 horas ainda não vence o dia');
select is((public.prices_refresh_targets('all', 25, true) ->> 'remaining')::int, 1, 'o botão "Atualizar preços" aceita 1 hora');
reset role;
update public.game_store_data set steam_checked_at = now() - interval '2 days', itad_checked_at = now() - interval '2 days'
  where game_id = '01920000-0000-7000-8000-000000006001';
set local role authenticated;
set local request.jwt.claims to '{"sub": "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa", "role": "authenticated"}';
select is((public.prices_refresh_targets('all') ->> 'remaining')::int, 1, 'depois de 2 dias volta para a fila');

-- ---------------------------------------------------------------------------
-- Leitura: resumo por jogo
-- ---------------------------------------------------------------------------
select is((public.catalog_prices(array['01920000-0000-7000-8000-000000006001']::uuid[]) -> '01920000-0000-7000-8000-000000006001' -> 'steam' ->> 'amount')::numeric, 29.99::numeric, 'preço atual na Steam');
select is((public.catalog_prices(array['01920000-0000-7000-8000-000000006001']::uuid[]) -> '01920000-0000-7000-8000-000000006001' -> 'best' ->> 'store'), 'gog', 'o melhor preço atual é o menor entre as lojas');
select is((public.catalog_prices(array['01920000-0000-7000-8000-000000006001']::uuid[]) -> '01920000-0000-7000-8000-000000006001' -> 'low' ->> 'on'), '2024-06-27', 'data do menor histórico');
select is((public.catalog_prices(array['01920000-0000-7000-8000-000000006009']::uuid[])), '{}'::jsonb, 'jogo manual não tem preço de catálogo');
select is((select count(*)::int from public.price_observations), 3, 'o cliente lê as observações (catálogo)');
select throws_ok($$insert into public.price_observations (game_id, source, store, amount) values ('01920000-0000-7000-8000-000000006001', 'STEAM', 'x', 1)$$, '42501', null, 'o cliente não escreve observações');
select throws_ok($$update public.price_lows set amount = 0$$, '42501', null, 'o cliente não altera o menor preço');
select throws_ok($$update public.games set app_type = 'DEMO' where id = '01920000-0000-7000-8000-000000006001'$$, '42501', null, 'o cliente não muda o tipo do catálogo');
reset role;

-- ---------------------------------------------------------------------------
-- Validação
-- ---------------------------------------------------------------------------
set local role service_role;
select throws_ok($$select public.prices_apply('[{"game_id":"01920000-0000-7000-8000-000000006009"}]'::jsonb)$$, 'P0002', null, 'jogo manual não recebe preço');
select throws_ok($$select public.prices_apply('[{"game_id":"01920000-0000-7000-8000-000000006001","steam":{"status":"OK","amount":-1}}]'::jsonb)$$, '22023', null, 'valor negativo recusado');
select throws_ok($$select public.prices_apply('[{"game_id":"01920000-0000-7000-8000-000000006001","steam":{"status":"OK","amount":1,"url":"http://evil.example/x"}}]'::jsonb)$$, '22023', null, 'link fora da Steam recusado');
select throws_ok($$select public.prices_apply('[{"game_id":"01920000-0000-7000-8000-000000006001","itad":{"status":"OK","current":{"store":"GOG!","amount":1,"currency":"BRL"}}}]'::jsonb)$$, '22023', null, 'loja inválida recusada');
reset role;
-- Atualizar de novo substitui a leitura do ITAD (uma por jogo/país).
set local role service_role;
select public.prices_apply('[{"game_id":"01920000-0000-7000-8000-000000006001","itad":{"status":"OK","current":{"store":"epic-games-store","amount":20,"currency":"BRL"}}}]'::jsonb);
reset role;
select is((select count(*)::int from public.price_observations where game_id = '01920000-0000-7000-8000-000000006001' and source = 'ITAD'), 1, 'a leitura nova do ITAD substitui a antiga');

select * from finish();
rollback;
