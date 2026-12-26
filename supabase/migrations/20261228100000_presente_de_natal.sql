-- Fase 15.4 (ADR-095): presente de Natal de 2026, efeitos do personagem e decoração do quarto.
--
-- - `events.kind = 'GIFT'`: presente. Não tem missão: dentro das datas, quem pedir recebe tudo, uma vez.
-- - Edição única: série com uma edição só. Depois das datas, o que não foi ganho some do guarda-roupa.
-- - CHARACTER_AURA (`aura-<nome>`) libera o efeito `<nome>` no personagem; ROOM_DECOR (`sala-<nome>`)
--   vai para o quarto do Salão; KEEPSAKE guarda um retrato da jornada no dia em que foi ganho.
-- - O servidor decide datas e itens; o cliente só pede. Sem XP, sorteio, moeda ou loja (ADR-028).

-- ---------------------------------------------------------------------------
-- Catálogo
-- ---------------------------------------------------------------------------

alter table public.events add column kind text not null default 'QUESTS';
alter table public.events add constraint events_kind check (kind in ('QUESTS', 'GIFT'));
alter table public.events drop constraint events_needs;
alter table public.events add constraint events_needs check (
  (kind = 'QUESTS' and needs between 1 and 6) or (kind = 'GIFT' and needs = 0)
);
alter table public.events drop constraint events_series;
alter table public.events add constraint events_series check (series ~ '^[A-Z][A-Z0-9_]{1,30}$');
comment on column public.events.kind is
  'QUESTS: missões e um prêmio à escolha. GIFT: presente, sem missão, entrega todos os itens (ADR-095).';

alter table public.rewards add constraint rewards_extra_asset check (
  case type
    when 'CHARACTER_AURA' then coalesce(asset_ref ~ '^aura-[a-z]{2,20}$', false)
    when 'ROOM_DECOR' then coalesce(asset_ref ~ '^sala-[a-z]{2,20}$', false)
    when 'KEEPSAKE' then coalesce(asset_ref ~ '^cartao-[a-z]{2,20}$', false)
    else true
  end
);
create unique index rewards_extra_asset_idx on public.rewards (asset_ref)
  where type in ('CHARACTER_AURA', 'ROOM_DECOR', 'KEEPSAKE');

insert into public.events (key, series, name, starts_on, ends_on, needs, kind) values
  ('NATAL_2026', 'NATAL_2026', 'Natal de 2026', '2026-12-25', '2027-01-06', 0, 'GIFT');

insert into public.rewards (key, type, name, asset_ref, event_series, sort_order) values
  ('CARD_NATAL_2026', 'KEEPSAKE', 'Cartão de Natal de 2026', 'cartao-natal', 'NATAL_2026', 540),
  ('AURA_NATAL_2026', 'CHARACTER_AURA', 'Primeira Neve', 'aura-neve', 'NATAL_2026', 541),
  ('SKIN_NATAL_2026', 'CHARACTER_SKIN', 'Guardião do Natal', 'skin-natal', 'NATAL_2026', 542),
  ('BORDER_NATAL_2026', 'AVATAR_BORDER', 'Guirlanda Encantada', 'border-natal', 'NATAL_2026', 543),
  ('BANNER_NATAL_2026', 'PROFILE_BANNER', 'Banner Vila de Natal', 'banner-natal', 'NATAL_2026', 544),
  ('DECOR_NATAL_2026', 'ROOM_DECOR', 'Pinheiro dos Guardiões', 'sala-pinheiro', 'NATAL_2026', 545),
  ('TITLE_NATAL_2026', 'TITLE', 'Guardião do Natal de 2026', null, 'NATAL_2026', 546);

-- ---------------------------------------------------------------------------
-- O que a pessoa guarda e usa
-- ---------------------------------------------------------------------------

alter table public.user_rewards add column evidence jsonb;
alter table public.user_rewards add constraint user_rewards_evidence check (
  evidence is null or (jsonb_typeof(evidence) = 'object' and octet_length(evidence::text) <= 2000)
);
comment on column public.user_rewards.evidence is
  'Retrato da jornada no dia em que a lembrança (KEEPSAKE) foi ganha; só o dono lê. Não é recalculado.';

alter table public.user_settings
  add column room_decor_reward_id uuid references public.rewards (id) on delete set null;
create index user_settings_room_decor_reward_id_idx on public.user_settings (room_decor_reward_id);
comment on column public.user_settings.room_decor_reward_id is
  'Decoração do quarto do Salão (ADR-095); escrita só por set_room_decor.';

create or replace function private.character_look_ok(p_look jsonb)
returns boolean
language sql
immutable
set search_path = ''
as $$
  select p_look is null or (
    jsonb_typeof(p_look) = 'object'
    and octet_length(p_look::text) <= 600
    and not exists (
      select 1 from jsonb_each(p_look) as e(key, value)
      where not case
        when e.key in ('skin', 'hairColor', 'outfitColor', 'cape')
          then e.value = 'null'::jsonb or (jsonb_typeof(e.value) = 'string' and e.value #>> '{}' ~ '^#[0-9a-f]{6}$')
        when e.key in ('face', 'hair', 'beard', 'outfit', 'hat', 'aura')
          then e.value = 'null'::jsonb or (jsonb_typeof(e.value) = 'string' and e.value #>> '{}' ~ '^[a-z]{2,20}$')
        else false
      end
    )
  );
$$;

create or replace function private.look_allowed(p_user_id uuid, p_look jsonb)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select not exists (
    select 1 from public.rewards r
    where r.type in ('CHARACTER_SKIN', 'CHARACTER_AURA')
      and r.asset_ref in (
        'skin-' || (p_look ->> 'outfit'), 'skin-' || (p_look ->> 'hat'), 'aura-' || (p_look ->> 'aura')
      )
      and not exists (
        select 1 from public.user_rewards ur where ur.user_id = p_user_id and ur.reward_id = r.id
      )
  );
$$;

create function public.set_room_decor(p_reward_id uuid default null)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := private.require_uid();
begin
  if p_reward_id is not null and not exists (
    select 1 from public.user_rewards ur join public.rewards r on r.id = ur.reward_id
    where ur.user_id = v_uid and ur.reward_id = p_reward_id and r.type = 'ROOM_DECOR'
  ) then
    raise exception 'decoração não conquistada' using errcode = '42501';
  end if;
  update public.user_settings set room_decor_reward_id = p_reward_id where user_id = v_uid;
end;
$$;

-- ---------------------------------------------------------------------------
-- Presente
-- ---------------------------------------------------------------------------

-- O retrato do dia: o que a biblioteca da pessoa guardava quando ela abriu o presente.
create function private.journey_snapshot(p_user_id uuid, p_today date)
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  with c as (
    select k.id, k.user_game_id, k.completed_on, k.created_at, g.title
    from public.game_completions k
    join public.user_games ug on ug.id = k.user_game_id and ug.deleted_at is null
    join public.games g on g.id = ug.game_id
    where k.user_id = p_user_id and k.deleted_at is null
  ),
  friend as (
    select co.name, count(distinct c.user_game_id)::integer as games
    from private.companion_completion_pairs(p_user_id) p
    join c on c.id = p.completion_id
    join public.companions co on co.id = p.companion_id and co.deleted_at is null
    group by co.id, co.name
    order by 2 desc, co.name
    limit 1
  )
  select jsonb_build_object(
    'on', p_today,
    'games', (select count(*) from public.user_games ug where ug.user_id = p_user_id and ug.deleted_at is null),
    'completed', (select count(distinct c.user_game_id) from c),
    'first', (
      select jsonb_build_object('title', c.title, 'year', extract(year from c.completed_on)::int)
      from c where c.completed_on is not null order by c.completed_on, c.created_at limit 1
    ),
    'last', (
      select jsonb_build_object('title', c.title, 'year', extract(year from c.completed_on)::int)
      from c where c.completed_on is not null order by c.completed_on desc, c.created_at desc limit 1
    ),
    'companion', (select jsonb_build_object('name', f.name, 'games', f.games) from friend f)
  );
$$;

create function private.claim_gift_at(p_user_id uuid, p_event_key text, p_today date)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_event public.events;
begin
  select * into v_event from public.events e where e.key = p_event_key and e.kind = 'GIFT';
  if not found then
    raise exception 'presente inválido' using errcode = '22023';
  end if;
  if p_today not between v_event.starts_on and v_event.ends_on then
    raise exception 'este presente não está aberto' using errcode = '22023';
  end if;
  insert into public.user_rewards (user_id, reward_id, evidence)
  select p_user_id, r.id,
    case when r.type = 'KEEPSAKE' then private.journey_snapshot(p_user_id, p_today) end
  from public.rewards r where r.event_series = v_event.series
  on conflict (user_id, reward_id) do nothing;
end;
$$;

create function public.claim_gift(p_event_key text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := private.require_uid();
begin
  perform private.claim_gift_at(v_uid, p_event_key, private.user_local_date(v_uid, now()));
end;
$$;

-- ---------------------------------------------------------------------------
-- Guarda-roupa: vários eventos ao mesmo tempo, presentes e itens guardados
-- ---------------------------------------------------------------------------

create or replace function private.event_state(p_user_id uuid, p_event public.events, p_today date)
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  with m as (
    select q.key, q.metric, q.target, q.sort_order,
      case when p_today < p_event.starts_on then 0
        else private.quest_value(p_user_id, q.metric, q.genres, p_event.starts_on, p_event.ends_on) end as value
    from public.quests q where q.event_series = p_event.series
  ),
  owned as (
    select r.id, ur.unlocked_at
    from public.user_rewards ur join public.rewards r on r.id = ur.reward_id
    where ur.user_id = p_user_id and r.event_series = p_event.series
  ),
  picked as (
    select o.id from owned o
    where private.user_local_date(p_user_id, o.unlocked_at) between p_event.starts_on and p_event.ends_on
    limit 1
  )
  select jsonb_build_object(
    'key', p_event.key,
    'series', p_event.series,
    'kind', p_event.kind,
    'name', p_event.name,
    'starts_on', p_event.starts_on,
    'ends_on', p_event.ends_on,
    'open', p_today between p_event.starts_on and p_event.ends_on,
    'needs', p_event.needs,
    'done', (select count(*) from m where m.value >= m.target),
    'picked', case when p_event.kind = 'QUESTS' then (select p.id from picked p) end,
    'claimed', p_event.kind = 'GIFT' and exists (select 1 from owned),
    'quests', coalesce((
      select jsonb_agg(jsonb_build_object('key', m.key, 'metric', m.metric, 'genres', null,
        'value', m.value, 'target', m.target, 'done', m.value >= m.target) order by m.sort_order) from m
    ), '[]'::jsonb),
    'prizes', coalesce((
      select jsonb_agg(jsonb_build_object('id', r.id, 'type', r.type, 'name', r.name,
        'asset_ref', r.asset_ref, 'owned', o.id is not null) order by r.sort_order)
      from public.rewards r
      left join owned o on o.id = r.id
      where r.event_series = p_event.series
    ), '[]'::jsonb)
  );
$$;

-- Edição única: a série aconteceu ou acontece uma vez só.
create function private.unique_edition(p_series text)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select p_series is not null
    and (select count(*) from public.events e where e.series = p_series) = 1;
$$;

create or replace function private.wardrobe_at(p_user_id uuid, p_today date)
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select jsonb_build_object(
    'level', coalesce((select l.level from public.user_levels l where l.user_id = p_user_id), 1),
    'skins', coalesce((
      select jsonb_agg(jsonb_build_object(
        'id', r.id, 'key', r.key, 'name', r.name, 'asset_ref', r.asset_ref,
        'unlock_level', r.unlock_level, 'legendary', r.quest_from is not null,
        'event_series', r.event_series, 'unique', private.unique_edition(r.event_series),
        'unlocked_at', ur.unlocked_at,
        'quests', case when r.by_quests and ur.id is null
          then private.reward_quests(p_user_id, r, p_today) else '[]'::jsonb end
      ) order by r.sort_order)
      from public.rewards r
      left join public.user_rewards ur on ur.reward_id = r.id and ur.user_id = p_user_id
      where r.type = 'CHARACTER_SKIN'
        -- Presente fechado não conta o que tem dentro; evento que não volta não fica à vista.
        and (r.event_series is null or ur.id is not null or exists (
          select 1 from public.events e
          where e.series = r.event_series and e.kind = 'QUESTS' and e.ends_on >= p_today
        ))
    ), '[]'::jsonb),
    -- Efeitos, decorações e lembranças que a pessoa já tem.
    'items', coalesce((
      select jsonb_agg(jsonb_build_object(
        'id', r.id, 'type', r.type, 'name', r.name, 'asset_ref', r.asset_ref,
        'unique', private.unique_edition(r.event_series), 'unlocked_at', ur.unlocked_at,
        'evidence', ur.evidence
      ) order by ur.unlocked_at desc, r.sort_order)
      from public.user_rewards ur join public.rewards r on r.id = ur.reward_id
      where ur.user_id = p_user_id and r.type in ('CHARACTER_AURA', 'ROOM_DECOR', 'KEEPSAKE')
    ), '[]'::jsonb),
    'decor', (
      select r.asset_ref from public.user_settings s join public.rewards r on r.id = s.room_decor_reward_id
      where s.user_id = p_user_id
    ),
    -- Missões: o que está aberto e o que começa nos próximos três meses. Presente: só quando chega.
    'events', coalesce((
      select jsonb_agg(private.event_state(p_user_id, e, p_today) order by e.starts_on, e.key)
      from public.events e
      where e.ends_on >= p_today and e.starts_on <= p_today + case e.kind when 'GIFT' then 0 else 90 end
    ), '[]'::jsonb),
    -- Para quem ainda está com a versão anterior do app aberta, que mostra um evento só.
    'event', (
      select private.event_state(p_user_id, e, p_today)
      from public.events e
      where e.kind = 'QUESTS' and e.ends_on >= p_today and e.starts_on <= p_today + 90
      order by e.starts_on limit 1
    )
  );
$$;

-- Títulos, molduras e banners. O resto fica no guarda-roupa.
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
    'edition_year', r.edition_year,
    'unlocked_at', ur.unlocked_at,
    'equipped', coalesce(r.id in (p.equipped_title_reward_id, p.equipped_border_reward_id, b.reward_id), false)
  ) order by r.sort_order), '[]'::jsonb)
  from public.rewards r
  left join public.platform_achievements a on a.id = r.unlock_achievement_id
  left join public.user_rewards ur on ur.reward_id = r.id and ur.user_id = (select auth.uid())
  left join public.profiles p on p.id = (select auth.uid())
  left join public.profile_banners b on b.user_id = (select auth.uid())
  where (select auth.uid()) is not null
    and r.type in ('TITLE', 'AVATAR_BORDER', 'PROFILE_BANNER')
    and (r.unlock_achievement_id is null or a.active)
    and ((r.edition_year is null and r.event_series is null) or ur.id is not null);
$$;

-- ---------------------------------------------------------------------------
-- Grants
-- ---------------------------------------------------------------------------

revoke all on function
  private.journey_snapshot(uuid, date),
  private.claim_gift_at(uuid, text, date),
  private.unique_edition(text)
from public;
grant execute on function
  private.journey_snapshot(uuid, date),
  private.claim_gift_at(uuid, text, date),
  private.unique_edition(text)
to service_role;
revoke all on function public.claim_gift(text), public.set_room_decor(uuid) from public, anon;
grant execute on function public.claim_gift(text), public.set_room_decor(uuid) to authenticated, service_role;
