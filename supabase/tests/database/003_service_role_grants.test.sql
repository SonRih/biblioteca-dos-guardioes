-- Fase 9.2 (ADR-038, emenda): service_role tem grants EXPLÍCITOS em public.
--
-- Olha pg_class.relacl / pg_proc.proacl / pg_default_acl, não has_table_privilege: neste
-- ambiente o Docker concede tudo por padrão, e o que vale é o que as migrations concedem
-- (um projeto com "Grant API access to new tables automatically" desligado só tem isso).

begin;

select plan(5);

select is(
  (select count(*)::integer
   from pg_class c
   join pg_namespace n on n.oid = c.relnamespace
   where n.nspname = 'public' and c.relkind in ('r', 'p')
     and (
       select count(distinct a.privilege_type)
       from aclexplode(coalesce(c.relacl, '{}'::aclitem[])) a
       join pg_roles r on r.oid = a.grantee
       where r.rolname = 'service_role'
         and a.privilege_type in ('SELECT', 'INSERT', 'UPDATE', 'DELETE')
     ) < 4),
  0,
  'toda tabela de public tem SELECT, INSERT, UPDATE e DELETE explícitos para service_role'
);

select is(
  (select count(*)::integer from pg_class c join pg_namespace n on n.oid = c.relnamespace
   where n.nspname = 'public' and c.relkind in ('r', 'p')),
  (select count(*)::integer from pg_class c join pg_namespace n on n.oid = c.relnamespace
   where n.nspname = 'public' and c.relkind in ('r', 'p') and c.relacl is not null),
  'toda tabela de public tem ACL própria (nenhuma depende de padrão)'
);

select is(
  (select count(distinct a.privilege_type)::integer
   from pg_default_acl d
   join pg_namespace n on n.oid = d.defaclnamespace
   join pg_roles owner on owner.oid = d.defaclrole
   cross join lateral aclexplode(d.defaclacl) a
   join pg_roles r on r.oid = a.grantee
   where n.nspname = 'public' and owner.rolname = 'postgres' and d.defaclobjtype = 'r'
     and r.rolname = 'service_role'
     and a.privilege_type in ('SELECT', 'INSERT', 'UPDATE', 'DELETE')),
  4,
  'privilégios padrão do postgres em public dão os quatro a service_role em tabelas futuras'
);

select is(
  (select count(*)::integer
   from pg_class c
   join pg_namespace n on n.oid = c.relnamespace
   where n.nspname = 'public' and c.relkind = 'S'
     and (
       select count(distinct a.privilege_type)
       from aclexplode(coalesce(c.relacl, '{}'::aclitem[])) a
       join pg_roles r on r.oid = a.grantee
       where r.rolname = 'service_role' and a.privilege_type in ('USAGE', 'SELECT')
     ) < 2),
  0,
  'sequências de public (se houver) têm USAGE e SELECT explícitos para service_role'
);

-- RPCs que as Edge Functions chamam com service_role.
select is(
  (select count(*)::integer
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
     and not exists (
       select 1
       from aclexplode(coalesce(p.proacl, '{}'::aclitem[])) a
       join pg_roles r on r.oid = a.grantee
       where r.rolname = 'service_role' and a.privilege_type = 'EXECUTE'
     )),
  0,
  'as RPCs usadas pelas Edge Functions têm EXECUTE explícito para service_role'
);

select * from finish();
rollback;
