-- Fase 4.5A: busca no IGDB (ADR-041).
--
-- Taxonomia de plataformas, cache, cota por usuário, token no Vault, saúde da
-- conexão e catalog_lookup. Tudo só da service role; clientes não alcançam
-- nada disso nem escrevem no catálogo.

begin;

select plan(36);

insert into auth.users (id, email) values
  ('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', 'a@teste.local'),
  ('bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb', 'b@teste.local');

-- Independente do que o banco local já tenha (testes de integração): desfeito no rollback.
delete from vault.secrets where name = 'integration_app_token_igdb';
delete from private.integration_health;

-- Taxonomia ------------------------------------------------------------------------------------

select is(
  (select count(*) from public.platforms where parent_id is not null and igdb_id is not null),
  24::bigint,
  '24 plataformas do IGDB entram como filhas das famílias'
);
select set_eq(
  $$ select c.slug || '>' || f.slug from public.platforms c join public.platforms f on f.id = c.parent_id
     where c.slug in ('windows', 'ps5', 'xbox-series', 'switch') $$,
  array['windows>pc', 'ps5>playstation', 'xbox-series>xbox', 'switch>nintendo'],
  'PC (Windows), PS5, Xbox Series e Switch sob as famílias certas'
);
select is(
  (select count(*) from public.platforms where parent_id is null and igdb_id is not null),
  0::bigint,
  'famílias não têm igdb_id (o mapeamento é das filhas)'
);
select ok(
  (select bool_and(c.kind = f.kind) from public.platforms c join public.platforms f on f.id = c.parent_id),
  'filha herda o tipo da família'
);
select results_eq(
  $$ select slug from public.platforms where parent_id is null order by sort_order $$,
  $$ values ('steam'), ('epic'), ('gog'), ('pc'), ('playstation'), ('xbox'), ('nintendo'), ('other') $$,
  'ordem das famílias: lojas, PC, consoles, Outra'
);

-- Grants: só a service role ----------------------------------------------------------------------

select ok(
  not has_function_privilege('authenticated', 'public.catalog_cache_get(text)', 'EXECUTE')
  and not has_function_privilege('authenticated', 'public.catalog_cache_put(text, jsonb, integer)', 'EXECUTE')
  and not has_function_privilege('authenticated', 'public.consume_catalog_quota(uuid, text, integer, integer)', 'EXECUTE')
  and not has_function_privilege('authenticated', 'public.integration_app_token(public.external_source)', 'EXECUTE')
  and not has_function_privilege('authenticated', 'public.save_integration_app_token(public.external_source, text, timestamptz)', 'EXECUTE')
  and not has_function_privilege('authenticated', 'public.record_integration_health(public.external_source, boolean, text)', 'EXECUTE')
  and not has_function_privilege('authenticated', 'public.integration_health(public.external_source)', 'EXECUTE')
  and not has_function_privilege('authenticated', 'public.catalog_lookup(uuid, public.external_source, text[])', 'EXECUTE'),
  'authenticated não executa nenhuma função da integração'
);
select ok(
  not has_function_privilege('anon', 'public.integration_app_token(public.external_source)', 'EXECUTE')
  and not has_function_privilege('anon', 'public.catalog_lookup(uuid, public.external_source, text[])', 'EXECUTE'),
  'anon também não'
);
select ok(
  has_function_privilege('service_role', 'public.catalog_cache_get(text)', 'EXECUTE')
  and has_function_privilege('service_role', 'public.consume_catalog_quota(uuid, text, integer, integer)', 'EXECUTE')
  and has_function_privilege('service_role', 'public.integration_app_token(public.external_source)', 'EXECUTE')
  and has_function_privilege('service_role', 'public.save_integration_app_token(public.external_source, text, timestamptz)', 'EXECUTE')
  and has_function_privilege('service_role', 'public.catalog_lookup(uuid, public.external_source, text[])', 'EXECUTE'),
  'service role (Edge Functions) executa'
);
select ok(
  not has_table_privilege('authenticated', 'private.catalog_search_cache', 'SELECT')
  and not has_table_privilege('authenticated', 'private.catalog_rate_events', 'SELECT')
  and not has_table_privilege('authenticated', 'private.integration_health', 'SELECT')
  and not has_table_privilege('anon', 'private.catalog_search_cache', 'SELECT'),
  'tabelas da integração ficam fora do alcance dos clientes'
);

-- Cache ------------------------------------------------------------------------------------------

select lives_ok(
  $$ select public.catalog_cache_put('igdb:search:v1:hades', '[{"externalId": "1"}]', 600) $$,
  'grava no cache'
);
select is(public.catalog_cache_get('igdb:search:v1:hades'), '[{"externalId": "1"}]'::jsonb, 'lê do cache');
select is(
  (select expires_at - created_at <= interval '1 hour' from private.catalog_search_cache where cache_key = 'igdb:search:v1:hades'),
  true, 'TTL limitado'
);
select public.catalog_cache_put('igdb:search:v1:hades', '[]', 999999);
select ok(
  (select expires_at <= now() + interval '1 hour' from private.catalog_search_cache where cache_key = 'igdb:search:v1:hades'),
  'TTL acima de 1 h é reduzido a 1 h; regravar sobrescreve'
);
update private.catalog_search_cache set expires_at = now() - interval '1 second' where cache_key = 'igdb:search:v1:hades';
select is(public.catalog_cache_get('igdb:search:v1:hades'), null, 'entrada vencida não é servida');
select public.catalog_cache_put('igdb:search:v1:outro', '[]', 60);
select is(
  (select count(*) from private.catalog_search_cache where cache_key = 'igdb:search:v1:hades'),
  0::bigint, 'gravar limpa entradas vencidas'
);
select throws_ok(
  $$ select public.catalog_cache_put('igdb:grande', pg_catalog.to_jsonb(repeat('x', 600000)), 60) $$,
  '22023', null, 'payload grande demais é recusado'
);
select throws_ok(
  $$ select public.catalog_cache_put(repeat('k', 201), '[]', 60) $$,
  '23514', null, 'chave grande demais é recusada'
);

-- Cota por usuário --------------------------------------------------------------------------------

select is(
  array[
    public.consume_catalog_quota('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', 'search', 2, 60),
    public.consume_catalog_quota('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', 'search', 2, 60),
    public.consume_catalog_quota('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', 'search', 2, 60)
  ],
  array[true, true, false],
  'terceira busca na janela é recusada'
);
select is(
  public.consume_catalog_quota('bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb', 'search', 2, 60),
  true, 'a cota é por usuário'
);
select is(
  public.consume_catalog_quota('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', 'import', 2, 60),
  true, 'e por ação'
);
update private.catalog_rate_events set created_at = now() - interval '2 minutes'
where user_id = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa' and action = 'search';
select is(
  public.consume_catalog_quota('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', 'search', 2, 60),
  true, 'janela deslizante: depois dela, libera'
);
update private.catalog_rate_events set created_at = now() - interval '2 days'
where user_id = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb';
select public.consume_catalog_quota('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', 'import', 5, 60);
select is(
  (select count(*) from private.catalog_rate_events where user_id = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb'),
  0::bigint, 'eventos com mais de 1 dia são apagados'
);
select throws_ok(
  $$ select public.consume_catalog_quota('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', 'apagar_tudo', 5, 60) $$,
  '23514', null, 'ação desconhecida é recusada'
);
select throws_ok(
  $$ select public.consume_catalog_quota('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', 'search', 0, 60) $$,
  '22023', null, 'limite inválido é recusado'
);

-- Token no Vault --------------------------------------------------------------------------------

select is((select count(*) from public.integration_app_token('IGDB')), 0::bigint, 'sem token guardado');
select public.save_integration_app_token('IGDB', 'tok-1', now() + interval '30 days');
select public.save_integration_app_token('IGDB', 'tok-2', now() + interval '60 days');
select is((select access_token from public.integration_app_token('IGDB')), 'tok-2', 'guarda e renova o token');
select is(
  (select count(*) from vault.secrets where name = 'integration_app_token_igdb'),
  1::bigint, 'um segredo por fonte, no Vault'
);
select throws_ok(
  $$ select public.save_integration_app_token('IGDB', '', now()) $$,
  '22023', null, 'token vazio é recusado'
);

-- Saúde -------------------------------------------------------------------------------------------

select public.record_integration_health('IGDB', false, 'timeout');
select ok(
  (select last_failure_at is not null and last_success_at is null from public.integration_health('IGDB')),
  'falha registrada'
);
select public.record_integration_health('IGDB', true);
select ok(
  (select last_success_at >= last_failure_at from public.integration_health('IGDB')),
  'sucesso depois da falha'
);
select throws_ok(
  $$ select public.record_integration_health('IGDB', false, 'Erro: 500 <html>') $$,
  '23514', null, 'código de falha só no formato interno (nada do provedor)'
);

-- catalog_lookup -----------------------------------------------------------------------------------

insert into public.games (id, title) values
  ('01920000-0000-7000-8000-0000000000c1', 'Resident Evil 4'),
  ('01920000-0000-7000-8000-0000000000c2', 'Hades');
insert into public.game_external_refs (game_id, source, external_id) values
  ('01920000-0000-7000-8000-0000000000c1', 'IGDB', '974'),
  ('01920000-0000-7000-8000-0000000000c2', 'IGDB', '113112');
insert into public.user_games (id, user_id, game_id) values
  ('01920000-0000-7000-8000-00000000a001', 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', '01920000-0000-7000-8000-0000000000c1');

select results_eq(
  $$ select external_id, game_id, user_game_id from public.catalog_lookup(
       'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', 'IGDB', array['974', '113112', '999']) order by external_id $$,
  $$ values ('113112'::text, '01920000-0000-7000-8000-0000000000c2'::uuid, null::uuid),
            ('974'::text, '01920000-0000-7000-8000-0000000000c1'::uuid, '01920000-0000-7000-8000-00000000a001'::uuid) $$,
  'acha as referências e o jogo na biblioteca de quem busca'
);
select is(
  (select user_game_id from public.catalog_lookup('bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb', 'IGDB', array['974'])),
  null, 'a biblioteca de A não aparece para B'
);

-- O cliente não escreve no catálogo por fora das funções ----------------------------------------

set local role authenticated;
set local request.jwt.claims to '{"sub": "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa", "role": "authenticated"}';

select throws_ok(
  $$ insert into public.games (id, title) values ('01920000-0000-7000-8000-0000000000d1', 'Catálogo pirata') $$,
  '42501', null, 'usuário não cria jogo de catálogo (owner nulo)'
);
select throws_ok(
  $$ insert into public.game_external_refs (game_id, source, external_id)
     values ('01920000-0000-7000-8000-0000000000c2', 'IGDB', '1') $$,
  '42501', null, 'usuário não cria referência externa'
);
select throws_ok(
  $$ select public.catalog_lookup('bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb', 'IGDB', array['974']) $$,
  '42501', null, 'usuário não consulta a biblioteca de outro pelo lookup'
);

select * from finish();

rollback;
