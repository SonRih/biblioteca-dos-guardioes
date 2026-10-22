-- Fase 8 / Etapa 8B — medalhas da plataforma (doc 04 §10, doc 11, ADR-028, ADR-051).
--
-- - platform_achievements e achievement_tiers: catálogo global (só leitura).
-- - user_platform_achievements [E]: desbloqueios, com evidence (valor, limiar
--   e quanto veio de importação). Nunca revogados (ADR-051 §4).
-- - private.achievement_value: avaliadores SQL por criteria_key, sobre as
--   mesmas bases das estatísticas (stats_completions_base, stats_scope).
-- - private.evaluate_achievements: idempotente; chamada por triggers por
--   comando nas fontes e uma vez aqui, para todos.
-- - Medalhas não são conquistas do jogo (doc 07).

create type public.achievement_tier as enum ('BRONZE', 'SILVER', 'GOLD');

-- ---------------------------------------------------------------------------
-- Catálogo
-- ---------------------------------------------------------------------------

create table public.platform_achievements (
  id uuid primary key default private.uuid_generate_v7(),
  key text not null unique,
  category text not null,
  name text not null,
  -- Texto do tier: {n} = limiar; {singular|plural} pela concordância com n.
  description text not null,
  icon text not null,
  criteria_key text not null,
  active boolean not null default true,
  sort_order integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint platform_achievements_key check (key ~ '^[A-Z][A-Z_]{1,40}$'),
  constraint platform_achievements_category check (category in ('JORNADA', 'REGISTRO', 'COLECAO', 'SOCIAL')),
  constraint platform_achievements_name check (char_length(name) between 1 and 60),
  constraint platform_achievements_description check (char_length(description) between 1 and 160),
  constraint platform_achievements_icon check (icon ~ '^[a-z][a-z0-9-]{1,40}$'),
  constraint platform_achievements_criteria check (criteria_key in (
    'COMPLETIONS', 'REPLAYS', 'COOP_COMPLETIONS', 'MOMENTS', 'CAPTURES', 'COLLECTIONS_WITH_GAMES',
    'GENRES_COMPLETED', 'PLATFORMS_COMPLETED', 'LIBRARY_GAMES', 'FRIENDS_BROUGHT'
  ))
);

comment on table public.platform_achievements is
  'Medalhas da plataforma (ADR-051). Diferentes das conquistas do jogo (doc 07).';

create trigger platform_achievements_touch_timestamps before insert or update on public.platform_achievements
  for each row execute function private.tg_touch_timestamps();

create table public.achievement_tiers (
  achievement_id uuid not null references public.platform_achievements (id) on delete cascade,
  tier public.achievement_tier not null,
  threshold integer not null,
  primary key (achievement_id, tier),
  constraint achievement_tiers_threshold check (threshold > 0)
);

insert into public.platform_achievements (key, category, name, description, icon, criteria_key, active, sort_order) values
  ('ZERADOR', 'JORNADA', 'Zerador', 'Zerou {n} {jogo|jogos}', 'zerador', 'COMPLETIONS', true, 10),
  ('REPLAY', 'JORNADA', 'De novo!', 'Concluiu {n} {replay|replays}', 'replay', 'REPLAYS', true, 20),
  ('SQUAD', 'JORNADA', 'Squad', 'Zerou {n} {jogo|jogos} em co-op', 'squad', 'COOP_COMPLETIONS', true, 30),
  ('EXPLORADOR', 'JORNADA', 'Explorador', 'Zerou jogos de {n} {gênero|gêneros}', 'explorador', 'GENRES_COMPLETED', true, 40),
  ('MULTIPLATAFORMA', 'JORNADA', 'Multiplataforma', 'Zerou jogos em {n} {plataforma|plataformas}', 'multiplataforma', 'PLATFORMS_COMPLETED', true, 50),
  ('CRONISTA', 'REGISTRO', 'Cronista', 'Registrou {n} {momento|momentos}', 'cronista', 'MOMENTS', true, 60),
  ('FOTOGRAFO', 'REGISTRO', 'Fotógrafo', 'Guardou {n} {captura|capturas}', 'fotografo', 'CAPTURES', true, 70),
  ('CURADOR', 'COLECAO', 'Curador', 'Montou {n} {lista|listas} com jogos', 'curador', 'COLLECTIONS_WITH_GAMES', true, 80),
  ('GUARDIAO', 'COLECAO', 'Guardião da biblioteca', 'Reuniu {n} {jogo|jogos} na biblioteca', 'guardiao', 'LIBRARY_GAMES', true, 90),
  -- Depende do Social (Fase 9): definida, mas inativa até lá.
  ('ANFITRIAO', 'SOCIAL', 'Anfitrião', 'Trouxe {n} {amigo|amigos}', 'anfitriao', 'FRIENDS_BROUGHT', false, 100);

insert into public.achievement_tiers (achievement_id, tier, threshold)
select a.id, t.tier::public.achievement_tier, t.threshold
from public.platform_achievements a
join (values
  ('ZERADOR', 'BRONZE', 1), ('ZERADOR', 'SILVER', 10), ('ZERADOR', 'GOLD', 30),
  ('REPLAY', 'BRONZE', 1), ('REPLAY', 'SILVER', 5), ('REPLAY', 'GOLD', 15),
  ('SQUAD', 'BRONZE', 1), ('SQUAD', 'SILVER', 5), ('SQUAD', 'GOLD', 15),
  ('EXPLORADOR', 'BRONZE', 3), ('EXPLORADOR', 'SILVER', 6), ('EXPLORADOR', 'GOLD', 10),
  ('MULTIPLATAFORMA', 'BRONZE', 2), ('MULTIPLATAFORMA', 'SILVER', 3), ('MULTIPLATAFORMA', 'GOLD', 5),
  ('CRONISTA', 'BRONZE', 3), ('CRONISTA', 'SILVER', 15), ('CRONISTA', 'GOLD', 50),
  ('FOTOGRAFO', 'BRONZE', 3), ('FOTOGRAFO', 'SILVER', 25), ('FOTOGRAFO', 'GOLD', 100),
  ('CURADOR', 'BRONZE', 1), ('CURADOR', 'SILVER', 3), ('CURADOR', 'GOLD', 8),
  ('GUARDIAO', 'BRONZE', 10), ('GUARDIAO', 'SILVER', 50), ('GUARDIAO', 'GOLD', 150),
  ('ANFITRIAO', 'BRONZE', 1), ('ANFITRIAO', 'SILVER', 3), ('ANFITRIAO', 'GOLD', 10)
) as t (key, tier, threshold) on t.key = a.key;

-- ---------------------------------------------------------------------------
-- Desbloqueios [E]
-- ---------------------------------------------------------------------------

create table public.user_platform_achievements (
  id uuid primary key default private.uuid_generate_v7(),
  user_id uuid not null references public.profiles (id) on delete cascade,
  achievement_id uuid not null references public.platform_achievements (id) on delete restrict,
  tier public.achievement_tier not null,
  unlocked_at timestamptz not null default now(),
  -- {"value", "threshold", "imported"}: valor no desbloqueio e quanto veio de importação.
  evidence jsonb not null,
  created_at timestamptz not null default now(),
  server_seq bigint not null default 0,
  origin public.data_origin not null default 'SYSTEM',
  constraint user_platform_achievements_id_v7 check (private.uuid_is_v7(id)),
  constraint user_platform_achievements_evidence check (jsonb_typeof(evidence) = 'object'),
  constraint user_platform_achievements_unique unique (user_id, achievement_id, tier)
);

comment on table public.user_platform_achievements is
  'Medalhas desbloqueadas [E] (ADR-051). Nunca revogadas; fonte da atividade PLATFORM_ACHIEVEMENT.';

create index user_platform_achievements_achievement_id_idx on public.user_platform_achievements (achievement_id);
create index user_platform_achievements_user_server_seq_idx on public.user_platform_achievements (user_id, server_seq);

create trigger user_platform_achievements_insert before insert on public.user_platform_achievements
  for each row execute function private.tg_event_insert();
create trigger user_platform_achievements_immutable before update or delete on public.user_platform_achievements
  for each row execute function private.tg_event_immutable();

-- ---------------------------------------------------------------------------
-- Avaliadores (ADR-051 §2)
-- ---------------------------------------------------------------------------

create function private.achievement_value(p_criteria_key text, p_user_id uuid, p_include_imports boolean)
returns integer
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  case p_criteria_key
    when 'COMPLETIONS' then
      return (select count(*) from private.stats_completions_base(p_user_id, null, null, null, null, p_include_imports));
    when 'REPLAYS' then
      return (select count(*) from private.stats_completions_base(p_user_id, null, null, null, null, p_include_imports) b
              where b.ordinal > 1);
    when 'COOP_COMPLETIONS' then
      return (select count(*) from private.stats_completions_base(p_user_id, null, null, null, null, p_include_imports) b
              where b.mode in ('COOP_LOCAL', 'COOP_ONLINE'));
    when 'PLATFORMS_COMPLETED' then
      return (select count(distinct b.platform_family)
              from private.stats_completions_base(p_user_id, null, null, null, null, p_include_imports) b);
    when 'GENRES_COMPLETED' then
      return (select count(distinct gg.genre_id)
              from private.stats_completions_base(p_user_id, null, null, null, null, p_include_imports) b
              join public.user_games ug on ug.id = b.user_game_id
              join public.game_genres gg on gg.game_id = ug.game_id);
    when 'MOMENTS' then
      return (select count(*) from public.game_moments m
              join public.user_games ug on ug.id = m.user_game_id and ug.deleted_at is null
              where m.user_id = p_user_id and m.deleted_at is null
                and (p_include_imports or m.origin <> 'IMPORT'));
    when 'CAPTURES' then
      return (select count(*) from public.captures x
              join public.user_games ug on ug.id = x.user_game_id and ug.deleted_at is null
              where x.user_id = p_user_id and x.deleted_at is null
                and (p_include_imports or x.origin <> 'IMPORT'));
    when 'COLLECTIONS_WITH_GAMES' then
      return (select count(*) from public.collections c
              where c.user_id = p_user_id and c.deleted_at is null
                and (p_include_imports or c.origin <> 'IMPORT')
                and exists (
                  select 1 from public.collection_games cg
                  join public.user_games ug on ug.id = cg.user_game_id and ug.deleted_at is null
                  where cg.collection_id = c.id and cg.deleted_at is null
                ));
    when 'LIBRARY_GAMES' then
      return (select count(*) from private.stats_scope(p_user_id, null, null, null) ug
              where p_include_imports or ug.origin <> 'IMPORT');
    when 'FRIENDS_BROUGHT' then
      -- Fase 9 (Social): ainda não há amizades.
      return 0;
    else
      raise exception 'critério desconhecido: %', p_criteria_key using errcode = '22023';
  end case;
end;
$$;

-- Desbloqueia os tiers alcançados (idempotente). Devolve quantos foram novos.
create function private.evaluate_achievements(p_user_id uuid, p_criteria_keys text[] default null)
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_achievement public.platform_achievements;
  v_value integer;
  v_manual integer;
  v_count integer;
  v_total integer := 0;
begin
  for v_achievement in
    select a.* from public.platform_achievements a
    where a.active and (p_criteria_keys is null or a.criteria_key = any (p_criteria_keys))
      -- Só calcula o que ainda tem tier por obter.
      and exists (
        select 1 from public.achievement_tiers t
        where t.achievement_id = a.id and not exists (
          select 1 from public.user_platform_achievements u
          where u.user_id = p_user_id and u.achievement_id = a.id and u.tier = t.tier
        )
      )
    order by a.sort_order
  loop
    v_value := private.achievement_value(v_achievement.criteria_key, p_user_id, true);
    if not exists (
      select 1 from public.achievement_tiers t
      where t.achievement_id = v_achievement.id and t.threshold <= v_value
        and not exists (
          select 1 from public.user_platform_achievements u
          where u.user_id = p_user_id and u.achievement_id = v_achievement.id and u.tier = t.tier
        )
    ) then
      continue;
    end if;
    v_manual := private.achievement_value(v_achievement.criteria_key, p_user_id, false);

    insert into public.user_platform_achievements (user_id, achievement_id, tier, evidence)
    select p_user_id, v_achievement.id, t.tier,
           pg_catalog.jsonb_build_object('value', v_value, 'threshold', t.threshold, 'imported', v_value - v_manual)
    from public.achievement_tiers t
    where t.achievement_id = v_achievement.id and t.threshold <= v_value
    on conflict (user_id, achievement_id, tier) do nothing;
    get diagnostics v_count = row_count;
    v_total := v_total + v_count;
  end loop;
  return v_total;
end;
$$;

-- Triggers por comando (ADR-051 §3): uma avaliação por usuário afetado, só
-- das chaves que a tabela pode mudar (TG_ARGV; vazio = todas).
create function private.tg_evaluate_achievements()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user_id uuid;
  v_keys text[] := case when tg_nargs = 0 then null else tg_argv::text[] end;
begin
  for v_user_id in select distinct r.user_id from new_rows r loop
    perform private.evaluate_achievements(v_user_id, v_keys);
  end loop;
  return null;
end;
$$;

create trigger user_games_achievements_insert after insert on public.user_games
  referencing new table as new_rows for each statement execute function private.tg_evaluate_achievements();
create trigger user_games_achievements_update after update on public.user_games
  referencing new table as new_rows for each statement execute function private.tg_evaluate_achievements();

create trigger game_completions_achievements_insert after insert on public.game_completions
  referencing new table as new_rows for each statement
  execute function private.tg_evaluate_achievements(
    'COMPLETIONS', 'REPLAYS', 'COOP_COMPLETIONS', 'GENRES_COMPLETED', 'PLATFORMS_COMPLETED'
  );
create trigger game_completions_achievements_update after update on public.game_completions
  referencing new table as new_rows for each statement
  execute function private.tg_evaluate_achievements(
    'COMPLETIONS', 'REPLAYS', 'COOP_COMPLETIONS', 'GENRES_COMPLETED', 'PLATFORMS_COMPLETED'
  );

create trigger game_moments_achievements_insert after insert on public.game_moments
  referencing new table as new_rows for each statement execute function private.tg_evaluate_achievements('MOMENTS');
create trigger game_moments_achievements_update after update on public.game_moments
  referencing new table as new_rows for each statement execute function private.tg_evaluate_achievements('MOMENTS');

create trigger captures_achievements_insert after insert on public.captures
  referencing new table as new_rows for each statement execute function private.tg_evaluate_achievements('CAPTURES');
create trigger captures_achievements_update after update on public.captures
  referencing new table as new_rows for each statement execute function private.tg_evaluate_achievements('CAPTURES');

create trigger collections_achievements_insert after insert on public.collections
  referencing new table as new_rows for each statement
  execute function private.tg_evaluate_achievements('COLLECTIONS_WITH_GAMES');
create trigger collections_achievements_update after update on public.collections
  referencing new table as new_rows for each statement
  execute function private.tg_evaluate_achievements('COLLECTIONS_WITH_GAMES');
create trigger collection_games_achievements_insert after insert on public.collection_games
  referencing new table as new_rows for each statement
  execute function private.tg_evaluate_achievements('COLLECTIONS_WITH_GAMES');
create trigger collection_games_achievements_update after update on public.collection_games
  referencing new table as new_rows for each statement
  execute function private.tg_evaluate_achievements('COLLECTIONS_WITH_GAMES');

-- ---------------------------------------------------------------------------
-- RLS e grants
-- ---------------------------------------------------------------------------

alter table public.platform_achievements enable row level security;
alter table public.achievement_tiers enable row level security;
alter table public.user_platform_achievements enable row level security;

revoke all on table public.platform_achievements, public.achievement_tiers, public.user_platform_achievements
  from anon, authenticated;

grant select on table public.platform_achievements, public.achievement_tiers, public.user_platform_achievements
  to authenticated;

create policy platform_achievements_select on public.platform_achievements
  for select to authenticated using (active);
create policy achievement_tiers_select on public.achievement_tiers
  for select to authenticated using (
    exists (select 1 from public.platform_achievements a where a.id = achievement_id and a.active)
  );
create policy user_platform_achievements_select_own on public.user_platform_achievements
  for select to authenticated using (user_id = (select auth.uid()));

-- ---------------------------------------------------------------------------
-- Leitura do dono: medalhas ativas, tiers, desbloqueios e o valor atual.
-- ---------------------------------------------------------------------------

create function public.my_achievements()
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_uid uuid := private.require_uid();
begin
  return coalesce((
    select pg_catalog.jsonb_agg(pg_catalog.jsonb_build_object(
      'key', a.key,
      'category', a.category,
      'name', a.name,
      'description', a.description,
      'icon', a.icon,
      'value', private.achievement_value(a.criteria_key, v_uid, true),
      'tiers', (
        select pg_catalog.jsonb_agg(pg_catalog.jsonb_build_object(
          'tier', t.tier,
          'threshold', t.threshold,
          'unlocked_at', u.unlocked_at,
          'unlock_id', u.id
        ) order by t.threshold)
        from public.achievement_tiers t
        left join public.user_platform_achievements u
          on u.achievement_id = t.achievement_id and u.tier = t.tier and u.user_id = v_uid
        where t.achievement_id = a.id
      )
    ) order by a.sort_order)
    from public.platform_achievements a
    where a.active
  ), '[]'::jsonb);
end;
$$;

-- ---------------------------------------------------------------------------
-- LGPD e grants de funções
-- ---------------------------------------------------------------------------

insert into private.personal_data_registry (table_name, owner_column, in_export, deletion) values
  ('user_platform_achievements', 'user_id', true, 'CASCADE de profiles (eventos [E]; nunca revogados)');

revoke execute on all functions in schema private from public;

grant execute on function private.evaluate_achievements(uuid, text[]) to service_role;

revoke all on function public.my_achievements() from public, anon;
grant execute on function public.my_achievements() to authenticated;

-- Histórico existente: uma vez, para todos (ADR-051 §3).
select private.evaluate_achievements(p.id) from public.profiles p;
