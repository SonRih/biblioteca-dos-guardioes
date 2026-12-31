-- Retrato exato dos privilégios de anon e authenticated em `public` (ADR-030, ADR-038).
--
-- Mass assignment se previne por grants por coluna: este teste falha se
-- qualquer privilégio for adicionado ou removido sem atualizar a lista abaixo.
-- Toda tabela nova entra aqui no mesmo PR da migration.
-- (service_role fica em 003_service_role_grants.test.sql, que não depende do padrão do ambiente.)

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

-- Privilégios de coluna, agrupados: "tabela|papel|privilégio|col1,col2,…" (ordem das colunas na tabela).
prepare grants_coluna as
  select format('%s|%s|%s|%s', c.relname, r.rolname, a.privilege_type, string_agg(att.attname, ',' order by att.attnum))
  from pg_attribute att
  join pg_class c on c.oid = att.attrelid
  join pg_namespace n on n.oid = c.relnamespace
  cross join lateral aclexplode(att.attacl) a
  join pg_roles r on r.oid = a.grantee
  where n.nspname = 'public'
    and att.attnum > 0
    and not att.attisdropped
    and r.rolname in ('anon', 'authenticated')
  group by c.relname, r.rolname, a.privilege_type;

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
    -- preços e dados de loja (Fase 14A): o cliente só lê; escrita só da service_role
    'game_store_data|authenticated|SELECT', 'price_observations|authenticated|SELECT', 'price_lows|authenticated|SELECT',
    'franchise_edits|authenticated|SELECT', 'collection_wanted|authenticated|DELETE', 'collection_wanted|authenticated|SELECT',
    'franchises|authenticated|SELECT', 'franchise_members|authenticated|SELECT', 'game_franchises|authenticated|SELECT',
    -- conta
    'profiles|anon|SELECT', 'profiles|authenticated|SELECT',
    'profile_bios|anon|SELECT', 'profile_bios|authenticated|SELECT',
    'user_settings|authenticated|SELECT',
    'user_roles|authenticated|SELECT',
    -- jornada (anon lê só o que for PUBLIC, pela RLS)
    'user_games|anon|SELECT', 'user_games|authenticated|SELECT',
    'user_game_private_notes|authenticated|SELECT',
    'user_game_platforms|anon|SELECT', 'user_game_platforms|authenticated|SELECT',
    'user_game_status_events|anon|SELECT', 'user_game_status_events|authenticated|SELECT',
    'game_sessions|anon|SELECT', 'game_sessions|authenticated|SELECT',
    'playtime_snapshots|anon|SELECT', 'playtime_snapshots|authenticated|SELECT',
    'game_completions|anon|SELECT', 'game_completions|authenticated|SELECT',
    'completion_participants|authenticated|SELECT',
    'game_moments|anon|SELECT', 'game_moments|authenticated|SELECT',
    'captures|anon|SELECT', 'captures|authenticated|SELECT',
    'user_game_achievements|anon|SELECT', 'user_game_achievements|authenticated|SELECT',
    'game_merges|authenticated|SELECT',
    -- observações da conclusão (Fase 9A, ADR-055): só o dono lê; escrita só por RPC
    'completion_notes|authenticated|SELECT',
    -- anotação da sessão (ADR-089): só o dono lê; escrita pela porta de game_sessions.note
    'game_session_notes|authenticated|SELECT',
    'v_journey_events|anon|SELECT', 'v_journey_events|authenticated|SELECT',
    -- coleção (Fase 7A): anon lê só o que for visível, pela RLS
    'collections|anon|SELECT', 'collections|authenticated|SELECT',
    'collection_games|anon|SELECT', 'collection_games|authenticated|SELECT',
    -- wishlist (ADR-089): terceiros só por public_wishlist
    'wishlist_items|authenticated|SELECT',
    -- gamificação (Fase 8A, ADR-028): só leitura; nenhuma escrita do cliente
    'xp_rules|authenticated|SELECT', 'library_milestones|authenticated|SELECT', 'levels|authenticated|SELECT',
    'xp_events|authenticated|SELECT', 'user_levels|authenticated|SELECT',
    'pet_periods|authenticated|SELECT', 'user_pets|authenticated|SELECT',
    -- a missão escolhida em cada trilha (ADR-125): escrita só por choose_quest e claim_skin
    'quest_periods|authenticated|SELECT',
    'user_level_ups|authenticated|SELECT',
    -- medalhas (Fase 8B, ADR-051): catálogo e desbloqueios só para leitura
    'platform_achievements|anon|SELECT', 'platform_achievements|authenticated|SELECT',
    'achievement_tiers|anon|SELECT', 'achievement_tiers|authenticated|SELECT',
    -- recompensas e vitrine (Fase 8C, ADR-054): catálogo público; vitrine pela RLS
    'rewards|anon|SELECT', 'rewards|authenticated|SELECT', 'events|authenticated|SELECT', 'quests|authenticated|SELECT',
    'user_rewards|authenticated|SELECT',
    'profile_showcase|anon|SELECT', 'profile_showcase|authenticated|SELECT',
    'profile_banners|anon|SELECT', 'profile_banners|authenticated|SELECT',
    -- cartas abertas e cartas do perfil (ADR-102): só o dono lê; terceiros por public_card_showcase
    'card_views|authenticated|SELECT', 'card_showcase|authenticated|SELECT',
    -- cronômetro (Fase 8.5A, ADR-052): só o dono lê; escrita só por RPC
    'active_sessions|authenticated|SELECT',
    -- compras (Fase 8.5C, ADR-053): só o dono, nunca anon
    'game_purchases|authenticated|SELECT',
    -- companheiros (Fase 14.2A, ADR-071): só o dono lê; escrita só por RPC
    'companions|authenticated|SELECT',
    -- visuais salvos do personagem (ADR-096): só o dono lê; escrita só por RPC
    'character_versions|authenticated|SELECT',
    -- data simulada da conta de testes (ADR-098)
    'lab_dates|authenticated|SELECT',
    -- integrações (Fase 12, ADR-061): só leitura do dono; credenciais sem acesso
    'integration_accounts|authenticated|SELECT', 'external_library_entries|authenticated|SELECT',
    'import_runs|authenticated|SELECT', 'import_suggestions|authenticated|SELECT',
    -- feed (Fase 9C, ADR-057): só leitura sob a RLS; escrita só por RPC; feed_preferences sem grant
    'activities|authenticated|SELECT', 'posts|authenticated|SELECT', 'reactions|authenticated|SELECT', 'comments|authenticated|SELECT',
    -- LGPD (Fase 2C): o dono lê os próprios pedidos; escrita só pelo servidor.
    'data_requests|authenticated|SELECT',
    -- Fase 4A: auditoria das correções do total MANUAL (só leitura do dono).
    'playtime_snapshot_corrections|authenticated|SELECT'
  ],
  'privilégios de tabela de anon/authenticated são exatamente os esperados'
);

-- Nunca concedidas ao cliente: status/hold_reason/status_note em UPDATE (só RPC),
-- user_id/game_id/user_game_id em UPDATE, colunas de sync (created_at, updated_at,
-- row_version, server_seq, deleted_at, deleted_batch_id, origin), storage_path,
-- participant_user_id/invite_status, merged_into_game_id, created_by.
select set_eq(
  'grants_coluna',
  array[
    -- catálogo: jogo manual (id do cliente, ADR-020)
    'games|authenticated|INSERT|id,owner_user_id,title,first_release_on,first_release_precision,summary,cover_url,banner_url,tracking_hint',
    'games|authenticated|UPDATE|title,first_release_on,first_release_precision,summary,cover_url,banner_url,tracking_hint',
    'game_genres|authenticated|INSERT|game_id,genre_id,is_primary',
    'game_genres|authenticated|UPDATE|is_primary',
    'game_platforms|authenticated|INSERT|game_id,platform_id',
    -- conta
    'profiles|authenticated|UPDATE|username,display_name,avatar_path',
    'profile_bios|authenticated|UPDATE|bio',
    'user_settings|authenticated|UPDATE|timezone,locale,currency,profile_visibility,library_visibility,default_game_visibility,default_completion_visibility,default_moment_visibility,default_capture_visibility,stats_visibility,achievements_visibility,wishlist_visibility,onboarding_completed_at',
    -- jornada
    'user_games|authenticated|INSERT|id,user_id,game_id,status,hold_reason,status_note,tracking_mode,added_on,added_precision,featured_slot,favorite,progress_percent,rating,review,primary_platform_id,excluded_playtime_sources,forced_playtime_sources,visibility,client_created_at',
    'user_games|authenticated|UPDATE|tracking_mode,added_on,added_precision,featured_slot,favorite,progress_percent,rating,review,primary_platform_id,excluded_playtime_sources,forced_playtime_sources,visibility,masterpiece',
    'user_game_private_notes|authenticated|INSERT|id,user_id,user_game_id,body,client_created_at',
    'user_game_private_notes|authenticated|UPDATE|body',
    'user_game_platforms|authenticated|INSERT|id,user_id,user_game_id,platform_id,client_created_at',
    'game_sessions|authenticated|INSERT|id,user_id,user_game_id,local_date,tz,started_at,ended_at,duration_seconds,platform_id,note,client_created_at',
    'game_sessions|authenticated|UPDATE|local_date,tz,started_at,ended_at,duration_seconds,platform_id,note',
    'playtime_snapshots|authenticated|INSERT|id,user_id,user_game_id,source,total_seconds,as_of',
    'game_completions|authenticated|INSERT|id,user_id,user_game_id,completed_on,date_precision,started_on,started_precision,kind,mode,platform_id,duration_seconds,rating,visibility,client_created_at,difficulty',
    'game_completions|authenticated|UPDATE|completed_on,date_precision,started_on,started_precision,kind,mode,platform_id,duration_seconds,rating,visibility,difficulty',
    'completion_participants|authenticated|INSERT|id,user_id,completion_id,kind,display_name,client_created_at',
    'completion_participants|authenticated|UPDATE|display_name',
    'game_moments|authenticated|INSERT|id,user_id,user_game_id,type,title,body,occurred_on,date_precision,visibility,client_created_at,completion_id',
    'game_moments|authenticated|UPDATE|type,title,body,occurred_on,date_precision,visibility,completion_id',
    'captures|authenticated|INSERT|id,user_id,user_game_id,completion_id,moment_id,mime_type,size_bytes,width,height,caption,taken_on,date_precision,visibility,client_created_at,has_thumbnail',
    'captures|authenticated|UPDATE|completion_id,moment_id,caption,taken_on,date_precision,visibility',
    'user_game_achievements|authenticated|INSERT|id,user_id,user_game_id,custom_name,description,unlocked_on,date_precision,client_created_at,icon_url',
    'user_game_achievements|authenticated|UPDATE|custom_name,description,unlocked_on,date_precision,icon_url',
    -- coleção (Fase 7A)
    'collections|authenticated|INSERT|id,user_id,name,description,sort_order,visibility,cover_user_game_id,client_created_at',
    'collections|authenticated|UPDATE|name,description,sort_order,visibility,cover_user_game_id',
    'collection_wanted|authenticated|INSERT|collection_id,game_id',
    'collection_games|authenticated|INSERT|id,user_id,collection_id,user_game_id,position,client_created_at',
    'collection_games|authenticated|UPDATE|position',
    -- wishlist (Fase 7B): converted_*, paid_amount e lixeira só por RPC
    'wishlist_items|authenticated|INSERT|id,user_id,game_id,priority,note,lowest_price_amount,lowest_price_on,lowest_price_store,accept_price_min,accept_price_max,current_price_amount,current_price_checked_at,currency,platform_id,visibility,client_created_at',
    -- medalhas (Fase 8C): terceiros leem pela RLS, sem a evidência
    'user_platform_achievements|anon|SELECT|id,user_id,achievement_id,tier,unlocked_at',
    'user_platform_achievements|authenticated|SELECT|id,user_id,achievement_id,tier,unlocked_at',
    -- compras (Fase 8.5C): wishlist_item_id e lixeira só pelo servidor
    'game_purchases|authenticated|INSERT|id,user_id,user_game_id,platform_id,store,amount,currency,purchased_on,purchased_precision,note,client_created_at',
    'game_purchases|authenticated|UPDATE|platform_id,store,amount,currency,purchased_on,purchased_precision,note',
    'wishlist_items|authenticated|UPDATE|priority,note,lowest_price_amount,lowest_price_on,lowest_price_store,accept_price_min,accept_price_max,current_price_amount,current_price_checked_at,currency,platform_id,visibility'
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
