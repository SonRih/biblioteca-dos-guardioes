-- Fase 13A — banner do perfil, nova categoria de recompensa (doc 11, ADR-054 emenda, doc 17 §0.1).
--
-- - rewards: seis banners desbloqueados por nível (arte própria em CSS/SVG no cliente;
--   `asset_ref` é só a chave da arte).
-- - profile_banners: o banner equipado fica numa tabela própria, e não em profiles,
--   porque quem pode ver o banner é `achievements_visibility` (como a vitrine), e não o
--   cartão do perfil. "Tabelas legíveis por terceiros não têm colunas privadas."
-- - equip_reward passa a aceitar PROFILE_BANNER e continua validando o desbloqueio no banco.
-- - my_rewards marca o banner equipado.

alter table public.rewards
  add constraint rewards_banner_asset check (type <> 'PROFILE_BANNER' or asset_ref is not null);

insert into public.rewards (key, type, name, asset_ref, unlock_level, sort_order) values
  ('BANNER_LEVEL_4', 'PROFILE_BANNER', 'Banner Grafite', 'banner-graphite', 4, 410),
  ('BANNER_LEVEL_8', 'PROFILE_BANNER', 'Banner Brasa', 'banner-ember', 8, 420),
  ('BANNER_LEVEL_15', 'PROFILE_BANNER', 'Banner Biblioteca', 'banner-library', 15, 430),
  ('BANNER_LEVEL_25', 'PROFILE_BANNER', 'Banner Constelação', 'banner-constellation', 25, 440),
  ('BANNER_LEVEL_40', 'PROFILE_BANNER', 'Banner Ouro Antigo', 'banner-gold', 40, 450),
  ('BANNER_LEVEL_60', 'PROFILE_BANNER', 'Banner Aurora', 'banner-aurora', 60, 460);

-- Quem já tem o nível ganha o banner (idempotente; nunca revogado).
select private.unlock_rewards(p.id) from public.profiles p;

create table public.profile_banners (
  user_id uuid primary key references public.profiles (id) on delete cascade,
  reward_id uuid not null references public.rewards (id) on delete cascade,
  updated_at timestamptz not null default now()
);

comment on table public.profile_banners is
  'Banner equipado do perfil (ADR-054 emenda): só por equip_reward; visível por achievements_visibility.';

create index profile_banners_reward_id_idx on public.profile_banners (reward_id);

alter table public.profile_banners enable row level security;
revoke all on table public.profile_banners from anon, authenticated;
grant select on table public.profile_banners to anon, authenticated;
grant select, insert, update, delete on table public.profile_banners to service_role;

create policy profile_banners_select on public.profile_banners
  for select to anon, authenticated
  using (private.can_view(user_id, private.achievements_visibility(user_id), (select auth.uid())));

insert into private.personal_data_registry (table_name, owner_column, in_export, deletion) values
  ('profile_banners', 'user_id', true, 'CASCADE de profiles');

-- ---------------------------------------------------------------------------
-- RPCs
-- ---------------------------------------------------------------------------

create or replace function public.equip_reward(p_type public.reward_type, p_reward_id uuid default null)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := private.require_uid();
begin
  if p_type not in ('TITLE', 'AVATAR_BORDER', 'PROFILE_BANNER') then
    raise exception 'só título, borda e banner são equipáveis; a vitrine usa set_showcase' using errcode = '22023';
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
  elsif p_type = 'AVATAR_BORDER' then
    update public.profiles set equipped_border_reward_id = p_reward_id where id = v_uid;
  elsif p_reward_id is null then
    delete from public.profile_banners where user_id = v_uid;
  else
    insert into public.profile_banners (user_id, reward_id) values (v_uid, p_reward_id)
    on conflict (user_id) do update set reward_id = excluded.reward_id, updated_at = now();
  end if;
end;
$$;

create or replace function public.my_rewards()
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
    'equipped', coalesce(r.id in (p.equipped_title_reward_id, p.equipped_border_reward_id, b.reward_id), false)
  ) order by r.sort_order), '[]'::jsonb)
  from public.rewards r
  left join public.platform_achievements a on a.id = r.unlock_achievement_id
  left join public.user_rewards ur on ur.reward_id = r.id and ur.user_id = (select auth.uid())
  left join public.profiles p on p.id = (select auth.uid())
  left join public.profile_banners b on b.user_id = (select auth.uid())
  where (select auth.uid()) is not null
    and (r.unlock_achievement_id is null or a.active);
$$;
