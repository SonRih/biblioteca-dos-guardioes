-- Fase 8 / Etapa 8C — recompensas e vitrine (doc 04 §10, doc 11, ADR-028, ADR-054).
--
-- - rewards: catálogo global (títulos e bordas próprios), desbloqueados por
--   nível ou por tier de medalha. user_rewards [E]: desbloqueios, nunca revogados.
-- - profiles.equipped_title_reward_id / equipped_border_reward_id (SET NULL):
--   só por equip_reward, que valida o desbloqueio no banco.
-- - profile_showcase: até 6 medalhas do próprio usuário, por set_showcase.
-- - Medalhas e vitrine passam a ser legíveis por terceiros conforme
--   achievements_visibility (padrão PRIVATE). evidence continua só do dono.

create type public.reward_type as enum ('TITLE', 'AVATAR_BORDER', 'BADGE');

-- ---------------------------------------------------------------------------
-- Catálogo
-- ---------------------------------------------------------------------------

create table public.rewards (
  id uuid primary key default private.uuid_generate_v7(),
  key text not null unique,
  type public.reward_type not null,
  name text not null,
  -- Referência ao asset próprio (classe de borda); títulos são só texto.
  asset_ref text,
  unlock_level integer references public.levels (level),
  unlock_achievement_id uuid references public.platform_achievements (id) on delete restrict,
  unlock_tier public.achievement_tier,
  sort_order integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint rewards_key check (key ~ '^[A-Z][A-Z0-9_]{1,40}$'),
  constraint rewards_name check (char_length(name) between 1 and 60),
  constraint rewards_asset check (asset_ref is null or asset_ref ~ '^[a-z][a-z0-9-]{1,40}$'),
  -- Exatamente uma regra de desbloqueio: nível OU tier de medalha.
  constraint rewards_unlock_rule check (
    (unlock_level is not null and unlock_achievement_id is null and unlock_tier is null)
    or (unlock_level is null and unlock_achievement_id is not null and unlock_tier is not null)
  ),
  constraint rewards_border_asset check (type <> 'AVATAR_BORDER' or asset_ref is not null)
);

comment on table public.rewards is
  'Recompensas próprias (ADR-054): títulos e bordas. Nada copiado de jogos ou marcas; sem moeda nem loja.';

create index rewards_unlock_achievement_id_idx on public.rewards (unlock_achievement_id);
create index rewards_unlock_level_idx on public.rewards (unlock_level);

create trigger rewards_touch_timestamps before insert or update on public.rewards
  for each row execute function private.tg_touch_timestamps();

insert into public.rewards (key, type, name, asset_ref, unlock_level, sort_order) values
  ('TITLE_LEVEL_2', 'TITLE', 'Guardião Iniciante', null, 2, 10),
  ('TITLE_LEVEL_5', 'TITLE', 'Guardião Aprendiz', null, 5, 20),
  ('TITLE_LEVEL_10', 'TITLE', 'Guardião Dedicado', null, 10, 30),
  ('TITLE_LEVEL_20', 'TITLE', 'Guardião Veterano', null, 20, 40),
  ('TITLE_LEVEL_40', 'TITLE', 'Guardião Lendário', null, 40, 50),
  ('TITLE_LEVEL_75', 'TITLE', 'Guardião Ancestral', null, 75, 60),
  ('BORDER_LEVEL_3', 'AVATAR_BORDER', 'Moldura Grafite', 'border-graphite', 3, 110),
  ('BORDER_LEVEL_10', 'AVATAR_BORDER', 'Moldura Bronze', 'border-bronze', 10, 120),
  ('BORDER_LEVEL_25', 'AVATAR_BORDER', 'Moldura Prata', 'border-silver', 25, 130),
  ('BORDER_LEVEL_50', 'AVATAR_BORDER', 'Moldura Ouro', 'border-gold', 50, 140);

insert into public.rewards (key, type, name, asset_ref, unlock_achievement_id, unlock_tier, sort_order)
select r.key, r.type::public.reward_type, r.name, r.asset_ref, a.id, r.tier::public.achievement_tier, r.sort_order
from (values
  ('TITLE_ZERADOR_SILVER', 'TITLE', 'Zerador Veterano', null, 'ZERADOR', 'SILVER', 200),
  ('TITLE_ZERADOR_GOLD', 'TITLE', 'Mestre Zerador', null, 'ZERADOR', 'GOLD', 210),
  ('TITLE_REPLAY_SILVER', 'TITLE', 'Sempre de Volta', null, 'REPLAY', 'SILVER', 220),
  ('TITLE_SQUAD_BRONZE', 'TITLE', 'Parceiro de Squad', null, 'SQUAD', 'BRONZE', 230),
  ('TITLE_SQUAD_GOLD', 'TITLE', 'Alma do Squad', null, 'SQUAD', 'GOLD', 240),
  ('TITLE_EXPLORADOR_SILVER', 'TITLE', 'Explorador de Mundos', null, 'EXPLORADOR', 'SILVER', 250),
  ('TITLE_CRONISTA_SILVER', 'TITLE', 'Cronista da Jornada', null, 'CRONISTA', 'SILVER', 260),
  ('TITLE_FOTOGRAFO_SILVER', 'TITLE', 'Olhar de Fotógrafo', null, 'FOTOGRAFO', 'SILVER', 270),
  ('TITLE_CURADOR_SILVER', 'TITLE', 'Curador de Estantes', null, 'CURADOR', 'SILVER', 280),
  ('TITLE_GUARDIAO_SILVER', 'TITLE', 'Guardião do Acervo', null, 'GUARDIAO', 'SILVER', 290),
  ('BORDER_ZERADOR_GOLD', 'AVATAR_BORDER', 'Moldura Âmbar', 'border-amber', 'ZERADOR', 'GOLD', 300),
  ('BORDER_SQUAD_SILVER', 'AVATAR_BORDER', 'Moldura do Squad', 'border-squad', 'SQUAD', 'SILVER', 310)
) as r (key, type, name, asset_ref, achievement_key, tier, sort_order)
join public.platform_achievements a on a.key = r.achievement_key;

-- ---------------------------------------------------------------------------
-- Desbloqueios [E], equipados e vitrine
-- ---------------------------------------------------------------------------

create table public.user_rewards (
  id uuid primary key default private.uuid_generate_v7(),
  user_id uuid not null references public.profiles (id) on delete cascade,
  reward_id uuid not null references public.rewards (id) on delete restrict,
  unlocked_at timestamptz not null default now(),
  created_at timestamptz not null default now(),
  server_seq bigint not null default 0,
  origin public.data_origin not null default 'SYSTEM',
  constraint user_rewards_id_v7 check (private.uuid_is_v7(id)),
  constraint user_rewards_unique unique (user_id, reward_id)
);

comment on table public.user_rewards is 'Recompensas desbloqueadas [E] (ADR-054). Nunca revogadas.';

create index user_rewards_reward_id_idx on public.user_rewards (reward_id);
create index user_rewards_user_server_seq_idx on public.user_rewards (user_id, server_seq);

create trigger user_rewards_insert before insert on public.user_rewards
  for each row execute function private.tg_event_insert();
create trigger user_rewards_immutable before update or delete on public.user_rewards
  for each row execute function private.tg_event_immutable();

alter table public.profiles
  add column equipped_title_reward_id uuid references public.rewards (id) on delete set null,
  add column equipped_border_reward_id uuid references public.rewards (id) on delete set null;

create index profiles_equipped_title_reward_id_idx on public.profiles (equipped_title_reward_id);
create index profiles_equipped_border_reward_id_idx on public.profiles (equipped_border_reward_id);

create table public.profile_showcase (
  user_id uuid not null references public.profiles (id) on delete cascade,
  slot smallint not null,
  user_platform_achievement_id uuid not null
    references public.user_platform_achievements (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (user_id, slot),
  constraint profile_showcase_slot check (slot between 1 and 6),
  constraint profile_showcase_unique unique (user_id, user_platform_achievement_id)
);

comment on table public.profile_showcase is
  'Vitrine do perfil (ADR-054): até 6 medalhas do próprio usuário; visível por achievements_visibility.';

create index profile_showcase_achievement_idx on public.profile_showcase (user_platform_achievement_id);

-- ---------------------------------------------------------------------------
-- Desbloqueio de recompensas: por nível (user_level_ups) e por tier.
-- ---------------------------------------------------------------------------

create function private.unlock_rewards(p_user_id uuid)
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_count integer;
begin
  insert into public.user_rewards (user_id, reward_id)
  select p_user_id, r.id
  from public.rewards r
  where (
      r.unlock_level is not null and exists (
        select 1 from public.user_level_ups l where l.user_id = p_user_id and l.level >= r.unlock_level
      )
    ) or (
      r.unlock_achievement_id is not null and exists (
        select 1 from public.user_platform_achievements u
        where u.user_id = p_user_id and u.achievement_id = r.unlock_achievement_id and u.tier = r.unlock_tier
      )
    )
  on conflict (user_id, reward_id) do nothing;
  get diagnostics v_count = row_count;
  return v_count;
end;
$$;

create function private.tg_unlock_rewards()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user_id uuid;
begin
  for v_user_id in select distinct r.user_id from new_rows r loop
    perform private.unlock_rewards(v_user_id);
  end loop;
  return null;
end;
$$;

create trigger user_level_ups_rewards after insert on public.user_level_ups
  referencing new table as new_rows for each statement execute function private.tg_unlock_rewards();
create trigger user_platform_achievements_rewards after insert on public.user_platform_achievements
  referencing new table as new_rows for each statement execute function private.tg_unlock_rewards();

-- ---------------------------------------------------------------------------
-- Visibilidade das medalhas: achievements_visibility (padrão PRIVATE).
-- ---------------------------------------------------------------------------

create function private.achievements_visibility(p_user_id uuid)
returns public.visibility
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce(
    (select s.achievements_visibility from public.user_settings s where s.user_id = p_user_id),
    'PRIVATE'::public.visibility
  );
$$;

-- ---------------------------------------------------------------------------
-- RLS e grants
-- ---------------------------------------------------------------------------

alter table public.rewards enable row level security;
alter table public.user_rewards enable row level security;
alter table public.profile_showcase enable row level security;

revoke all on table public.rewards, public.user_rewards, public.profile_showcase from anon, authenticated;

-- Catálogos globais: anônimo também lê (título, borda e vitrine no perfil público).
grant select on table public.rewards, public.platform_achievements, public.achievement_tiers to anon;
grant select on table public.rewards, public.user_rewards to authenticated;
grant select on table public.profile_showcase to anon, authenticated;

create policy rewards_select on public.rewards for select to anon, authenticated using (true);
create policy user_rewards_select_own on public.user_rewards
  for select to authenticated using (user_id = (select auth.uid()));

drop policy platform_achievements_select on public.platform_achievements;
create policy platform_achievements_select on public.platform_achievements
  for select to anon, authenticated using (active);
drop policy achievement_tiers_select on public.achievement_tiers;
create policy achievement_tiers_select on public.achievement_tiers
  for select to anon, authenticated using (
    exists (select 1 from public.platform_achievements a where a.id = achievement_id and a.active)
  );

-- Desbloqueios legíveis por terceiros pela seção Medalhas, sem a evidência
-- (valores exatos podem contar itens privados): grants por coluna.
revoke select on table public.user_platform_achievements from authenticated;
grant select (id, user_id, achievement_id, tier, unlocked_at)
  on table public.user_platform_achievements to anon, authenticated;

drop policy user_platform_achievements_select_own on public.user_platform_achievements;
create policy user_platform_achievements_select on public.user_platform_achievements
  for select to anon, authenticated
  using (private.can_view(user_id, private.achievements_visibility(user_id), (select auth.uid())));

create policy profile_showcase_select on public.profile_showcase
  for select to anon, authenticated
  using (private.can_view(user_id, private.achievements_visibility(user_id), (select auth.uid())));

-- ---------------------------------------------------------------------------
-- RPCs
-- ---------------------------------------------------------------------------

-- Equipa (ou tira, com p_reward_id nulo) o título ou a borda. Valida no banco
-- que a recompensa é do tipo pedido e foi desbloqueada por quem chama.
create function public.equip_reward(p_type public.reward_type, p_reward_id uuid default null)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := private.require_uid();
begin
  if p_type not in ('TITLE', 'AVATAR_BORDER') then
    raise exception 'só título e borda são equipáveis; a vitrine usa set_showcase' using errcode = '22023';
  end if;
  if p_reward_id is not null and not exists (
    select 1 from public.user_rewards ur
    join public.rewards r on r.id = ur.reward_id
    where ur.user_id = v_uid and ur.reward_id = p_reward_id and r.type = p_type
  ) then
    raise exception 'recompensa não desbloqueada' using errcode = '42501';
  end if;

  if p_type = 'TITLE' then
    update public.profiles set equipped_title_reward_id = p_reward_id where id = v_uid;
  else
    update public.profiles set equipped_border_reward_id = p_reward_id where id = v_uid;
  end if;
end;
$$;

-- Vitrine inteira de uma vez, na ordem: até 6 medalhas desbloqueadas pelo próprio usuário.
create function public.set_showcase(p_unlock_ids uuid[])
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := private.require_uid();
  v_ids uuid[] := coalesce(p_unlock_ids, '{}');
begin
  if cardinality(v_ids) > 6 then
    raise exception 'a vitrine tem no máximo 6 medalhas' using errcode = '22023';
  end if;
  if cardinality(v_ids) <> (select count(distinct x) from unnest(v_ids) x) then
    raise exception 'medalha repetida na vitrine' using errcode = '22023';
  end if;
  if exists (
    select 1 from unnest(v_ids) x
    where not exists (
      select 1 from public.user_platform_achievements u where u.id = x and u.user_id = v_uid
    )
  ) then
    raise exception 'medalha não encontrada' using errcode = '42501';
  end if;

  delete from public.profile_showcase where user_id = v_uid;
  insert into public.profile_showcase (user_id, slot, user_platform_achievement_id)
  select v_uid, o.ord::smallint, o.id
  from unnest(v_ids) with ordinality as o (id, ord);
end;
$$;

-- Recompensas do dono: catálogo com o que já foi desbloqueado e o equipado.
create function public.my_rewards()
returns jsonb
language sql
stable
security invoker
set search_path = ''
as $$
  select coalesce(pg_catalog.jsonb_agg(pg_catalog.jsonb_build_object(
    'id', r.id,
    'key', r.key,
    'type', r.type,
    'name', r.name,
    'asset_ref', r.asset_ref,
    'unlock_level', r.unlock_level,
    'unlock_achievement', a.name,
    'unlock_tier', r.unlock_tier,
    'unlocked_at', ur.unlocked_at,
    'equipped', coalesce(r.id in (p.equipped_title_reward_id, p.equipped_border_reward_id), false)
  ) order by r.sort_order), '[]'::jsonb)
  from public.rewards r
  left join public.platform_achievements a on a.id = r.unlock_achievement_id
  left join public.user_rewards ur on ur.reward_id = r.id and ur.user_id = (select auth.uid())
  left join public.profiles p on p.id = (select auth.uid())
  where (select auth.uid()) is not null
    and (r.unlock_achievement_id is null or a.active);
$$;

-- ---------------------------------------------------------------------------
-- LGPD, grants de funções e histórico
-- ---------------------------------------------------------------------------

insert into private.personal_data_registry (table_name, owner_column, in_export, deletion) values
  ('user_rewards', 'user_id', true, 'CASCADE de profiles (eventos [E]; nunca revogados)'),
  ('profile_showcase', 'user_id', true, 'CASCADE de profiles e da medalha');

revoke execute on all functions in schema private from public;

grant execute on function private.achievements_visibility(uuid) to anon, authenticated, service_role;

revoke all on function
  public.equip_reward(public.reward_type, uuid),
  public.set_showcase(uuid[]),
  public.my_rewards()
from public, anon;

grant execute on function
  public.equip_reward(public.reward_type, uuid),
  public.set_showcase(uuid[]),
  public.my_rewards()
to authenticated;

select private.unlock_rewards(p.id) from public.profiles p;
