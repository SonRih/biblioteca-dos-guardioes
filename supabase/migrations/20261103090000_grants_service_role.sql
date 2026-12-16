-- Fase 9.2 (hotfix de deploy, ADR-038 emenda): service_role com grants explícitos.
--
-- Num projeto Supabase criado com "Grant API access to new tables automatically" desligado,
-- service_role ficava só com TRIGGER/REFERENCES/TRUNCATE nas tabelas de public e as Edge
-- Functions (adminClient) falhavam (ex.: catalog-search: "falha ao ler as dimensões").
-- Localmente o Docker concede esses privilégios por padrão e nenhuma migration os concedia.
-- Nenhuma permissão pode depender de padrão do ambiente.
--
-- Não mexe nos grants de anon e authenticated. service_role ignora RLS (BYPASSRLS), mas
-- precisa dos privilégios de tabela; fica com o mínimo para a API: SELECT, INSERT, UPDATE, DELETE.

grant select, insert, update, delete on all tables in schema public to service_role;
grant usage, select on all sequences in schema public to service_role;

-- Tabelas e sequências criadas depois, por migrations (executadas como postgres).
alter default privileges for role postgres in schema public
  grant select, insert, update, delete on tables to service_role;
alter default privileges for role postgres in schema public
  grant usage, select on sequences to service_role;

-- RPCs de public que as Edge Functions chamam com service_role: execute explícito.
-- (Auth e Storage são serviços próprios, com papéis próprios; não dependem destes grants.
-- As funções de private são chamadas por dentro das RPCs, sem grant ao chamador.)
do $$
declare
  fn record;
begin
  for fn in
    select p.oid::regprocedure as signature
    from pg_proc p
    join pg_namespace n on n.oid = p.pronamespace
    where n.nspname = 'public'
      and p.proname in (
        'add_to_library', 'catalog_cache_get', 'catalog_cache_put', 'catalog_import_game',
        'catalog_lookup', 'clear_export_paths', 'consume_catalog_quota', 'export_user_data',
        'integration_app_token', 'integration_health', 'list_expired_exports',
        'list_expired_trash_objects', 'prepare_account_deletion', 'purge_expired_trash',
        'record_integration_health', 'save_integration_app_token'
      )
  loop
    execute format('grant execute on function %s to service_role', fn.signature);
  end loop;
end
$$;
