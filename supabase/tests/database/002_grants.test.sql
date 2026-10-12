-- Retrato exato dos privilégios de anon e authenticated em `public` (ADR-030).
--
-- Mass assignment se previne por grants por coluna: este teste falha se
-- qualquer privilégio for adicionado ou removido sem atualizar a lista abaixo.
-- Toda tabela nova entra aqui no mesmo PR da migration.

begin;

select plan(3);

-- Privilégios de tabela: "tabela|papel|privilégio".
prepare grants_tabela as
  select format('%s|%s|%s', c.relname, r.rolname, a.privilege_type)
  from pg_class c
  join pg_namespace n on n.oid = c.relnamespace
  cross join lateral aclexplode(c.relacl) a
  join pg_roles r on r.oid = a.grantee
  where n.nspname = 'public'
    and c.relkind in ('r', 'p', 'v', 'm', 'f')
    and r.rolname in ('anon', 'authenticated');

-- Privilégios de coluna: "tabela.coluna|papel|privilégio".
prepare grants_coluna as
  select format('%s.%s|%s|%s', c.relname, att.attname, r.rolname, a.privilege_type)
  from pg_attribute att
  join pg_class c on c.oid = att.attrelid
  join pg_namespace n on n.oid = c.relnamespace
  cross join lateral aclexplode(att.attacl) a
  join pg_roles r on r.oid = a.grantee
  where n.nspname = 'public'
    and att.attnum > 0
    and not att.attisdropped
    and r.rolname in ('anon', 'authenticated');

select set_eq(
  'grants_tabela',
  array[
    -- catálogo
    'platforms|anon|SELECT', 'platforms|authenticated|SELECT',
    'genres|anon|SELECT', 'genres|authenticated|SELECT',
    'games|anon|SELECT', 'games|authenticated|SELECT',
    'game_external_refs|anon|SELECT', 'game_external_refs|authenticated|SELECT',
    'game_relations|anon|SELECT', 'game_relations|authenticated|SELECT',
    'game_genres|anon|SELECT', 'game_genres|authenticated|SELECT', 'game_genres|authenticated|DELETE',
    'game_platforms|anon|SELECT', 'game_platforms|authenticated|SELECT', 'game_platforms|authenticated|DELETE',
    -- conta
    'profiles|anon|SELECT', 'profiles|authenticated|SELECT',
    'profile_bios|anon|SELECT', 'profile_bios|authenticated|SELECT',
    'user_settings|authenticated|SELECT',
    'user_roles|authenticated|SELECT'
  ],
  'privilégios de tabela de anon/authenticated são exatamente os esperados'
);

select set_eq(
  'grants_coluna',
  array[
    -- games: jogo manual (id do cliente, ADR-020); nunca merged_into_game_id, created_by, timestamps.
    'games.id|authenticated|INSERT',
    'games.owner_user_id|authenticated|INSERT',
    'games.title|authenticated|INSERT', 'games.title|authenticated|UPDATE',
    'games.first_release_on|authenticated|INSERT', 'games.first_release_on|authenticated|UPDATE',
    'games.first_release_precision|authenticated|INSERT', 'games.first_release_precision|authenticated|UPDATE',
    'games.summary|authenticated|INSERT', 'games.summary|authenticated|UPDATE',
    'games.cover_url|authenticated|INSERT', 'games.cover_url|authenticated|UPDATE',
    'games.banner_url|authenticated|INSERT', 'games.banner_url|authenticated|UPDATE',
    'games.tracking_hint|authenticated|INSERT', 'games.tracking_hint|authenticated|UPDATE',
    'game_genres.game_id|authenticated|INSERT',
    'game_genres.genre_id|authenticated|INSERT',
    'game_genres.is_primary|authenticated|INSERT', 'game_genres.is_primary|authenticated|UPDATE',
    'game_platforms.game_id|authenticated|INSERT',
    'game_platforms.platform_id|authenticated|INSERT',
    -- conta
    'profiles.username|authenticated|UPDATE',
    'profiles.display_name|authenticated|UPDATE',
    'profiles.avatar_path|authenticated|UPDATE',
    'profile_bios.bio|authenticated|UPDATE',
    'user_settings.timezone|authenticated|UPDATE',
    'user_settings.locale|authenticated|UPDATE',
    'user_settings.currency|authenticated|UPDATE',
    'user_settings.profile_visibility|authenticated|UPDATE',
    'user_settings.library_visibility|authenticated|UPDATE',
    'user_settings.default_game_visibility|authenticated|UPDATE',
    'user_settings.default_completion_visibility|authenticated|UPDATE',
    'user_settings.default_moment_visibility|authenticated|UPDATE',
    'user_settings.default_capture_visibility|authenticated|UPDATE',
    'user_settings.stats_visibility|authenticated|UPDATE',
    'user_settings.achievements_visibility|authenticated|UPDATE',
    'user_settings.wishlist_visibility|authenticated|UPDATE',
    'user_settings.onboarding_completed_at|authenticated|UPDATE'
  ],
  'privilégios de coluna de anon/authenticated são exatamente os esperados'
);

-- O schema interno não expõe tabelas nem sequências a clientes.
select is_empty(
  $$ select c.relname from pg_class c join pg_namespace n on n.oid = c.relnamespace
     where n.nspname = 'private'
       and c.relkind in ('r', 'p', 'v', 'm', 'f')
       and (has_table_privilege('anon', c.oid, 'SELECT, INSERT, UPDATE, DELETE')
            or has_table_privilege('authenticated', c.oid, 'SELECT, INSERT, UPDATE, DELETE')) $$,
  'nenhuma tabela de private é acessível a clientes'
);

select * from finish();

rollback;
