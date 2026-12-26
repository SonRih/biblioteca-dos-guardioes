-- ADR-105: skin de evento não volta. Cada edição de uma festa traz a sua.
--
-- `event_edition` prende o prêmio a uma edição. Sem edição, o prêmio (banner, moldura, sala) continua
-- voltando todo ano com a festa. As linhas já ganhas não mudam: o que é da pessoa fica com ela.

alter table public.events add constraint events_series_key unique (series, key);
alter table public.rewards add column event_edition text;
comment on column public.rewards.event_edition is
  'Edição única em que o prêmio aparece (ADR-105); nulo = volta em toda edição da série.';
alter table public.rewards add constraint rewards_event_edition_fkey
  foreign key (event_series, event_edition) references public.events (series, key) on delete restrict on update cascade;
create index rewards_event_edition_idx on public.rewards (event_series, event_edition) where event_edition is not null;

update public.rewards set event_edition = x.edition
from (values
  ('SKIN_CABRA', 'CABRA_2027'), ('SKIN_NATAL_2026', 'NATAL_2026'),
  ('SKIN_FREVO', 'CARNAVAL_2027'), ('SKIN_TOCA', 'PASCOA_2027'), ('SKIN_ARRAIAL', 'FESTA_JUNINA_2027')
) as x (key, edition)
where rewards.key = x.key;

-- Daqui em diante o banco recusa skin de evento sem edição.
alter table public.rewards add constraint rewards_event_skin_edition check (
  type <> 'CHARACTER_SKIN' or event_series is null or event_edition is not null
);
alter table public.rewards add constraint rewards_edition_series check (
  event_edition is null or event_series is not null
);

-- O que uma edição oferece: os prêmios dela e os que voltam todo ano.
create function private.event_prizes(p_event public.events)
returns setof public.rewards
language sql
stable
security definer
set search_path = ''
as $$
  select r.* from public.rewards r
  where r.event_series = p_event.series
    and (r.event_edition is null or r.event_edition = p_event.key);
$$;
revoke all on function private.event_prizes(public.events) from public, anon, authenticated;
grant execute on function private.event_prizes(public.events) to service_role;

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
        'asset_ref', r.asset_ref, 'owned', o.id is not null, 'unique', r.event_edition is not null)
        order by r.sort_order)
      from private.event_prizes(p_event) r
      left join owned o on o.id = r.id
    ), '[]'::jsonb)
  );
$$;

create or replace function private.claim_event_prize_at(p_user_id uuid, p_event_key text, p_reward_id uuid, p_today date)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_event public.events;
  v_state jsonb;
begin
  select * into v_event from public.events e where e.key = p_event_key;
  if not found or not exists (
    select 1 from private.event_prizes(v_event) r where r.id = p_reward_id
  ) then
    raise exception 'prêmio ou evento inválido' using errcode = '22023';
  end if;
  if p_today not between v_event.starts_on and v_event.ends_on then
    raise exception 'o baú deste evento só abre durante o evento' using errcode = '22023';
  end if;

  -- Uma escolha por edição, mesmo com dois pedidos ao mesmo tempo.
  perform pg_advisory_xact_lock(hashtextextended('event:' || p_user_id::text || ':' || p_event_key, 0));
  v_state := private.event_state(p_user_id, v_event, p_today);
  if (v_state ->> 'done')::int < v_event.needs then
    raise exception 'ainda faltam missões do evento' using errcode = '42501';
  end if;
  if v_state ->> 'picked' is not null then
    if (v_state ->> 'picked')::uuid = p_reward_id then
      return;
    end if;
    raise exception 'você já escolheu o prêmio deste evento' using errcode = '42501';
  end if;
  if exists (select 1 from public.user_rewards ur where ur.user_id = p_user_id and ur.reward_id = p_reward_id) then
    raise exception 'você já tem este prêmio' using errcode = '22023';
  end if;
  insert into public.user_rewards (user_id, reward_id) values (p_user_id, p_reward_id);
end;
$$;

create or replace function private.claim_gift_at(p_user_id uuid, p_event_key text, p_today date)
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
  from private.event_prizes(v_event) r
  on conflict (user_id, reward_id) do nothing;
end;
$$;

-- A mesma função da ADR-101; mudam a edição da skin e os prêmios de cada edição.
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
        'unlock_level', r.unlock_level, 'rarity', r.rarity, 'legendary', r.quest_from is not null,
        'event_series', r.event_series, 'unique', r.event_edition is not null,
        'unlocked_at', ur.unlocked_at,
        'quests', case when r.by_quests and ur.id is null
          then private.reward_quests(p_user_id, r, p_today) else '[]'::jsonb end
      ) order by r.sort_order)
      from public.rewards r
      left join public.user_rewards ur on ur.reward_id = r.id and ur.user_id = p_user_id
      where r.type = 'CHARACTER_SKIN'
        -- Presente fechado não conta o que tem dentro; evento só aparece quando é anunciado.
        and (r.event_series is null or ur.id is not null or exists (
          select 1 from public.events e
          where e.key = r.event_edition and e.kind = 'QUESTS' and e.ends_on >= p_today
            and e.starts_on <= p_today + private.event_notice()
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
        and not r.by_quests
    ), '[]'::jsonb),
    -- Mascotes e efeitos de missão: os que a pessoa tem e os que faltam, com o caminho de cada um.
    'pieces', coalesce((
      select jsonb_agg(jsonb_build_object(
        'id', r.id, 'type', r.type, 'name', r.name, 'asset_ref', r.asset_ref, 'rarity', r.rarity,
        'unlocked_at', ur.unlocked_at,
        'quests', case when ur.id is null
          then private.reward_quests(p_user_id, r, p_today) else '[]'::jsonb end
      ) order by r.sort_order)
      from public.rewards r
      left join public.user_rewards ur on ur.reward_id = r.id and ur.user_id = p_user_id
      where r.type in ('CHARACTER_PET', 'CHARACTER_AURA') and r.by_quests
    ), '[]'::jsonb),
    'decor', (
      select r.asset_ref from public.user_settings s join public.rewards r on r.id = s.room_decor_reward_id
      where s.user_id = p_user_id
    ),
    -- Missões: o que está aberto e o que começa em até uma semana. Presente: só quando chega.
    'events', coalesce((
      select jsonb_agg(private.event_state(p_user_id, e, p_today) order by e.starts_on, e.key)
      from public.events e
      where e.ends_on >= p_today and e.starts_on <= p_today + case e.kind when 'GIFT' then 0 else private.event_notice() end
        and exists (select 1 from private.event_prizes(e))
    ), '[]'::jsonb),
    -- Para quem ainda está com a versão anterior do app aberta, que mostra um evento só.
    'event', (
      select private.event_state(p_user_id, e, p_today)
      from public.events e
      where e.kind = 'QUESTS' and e.ends_on >= p_today and e.starts_on <= p_today + private.event_notice()
        and exists (select 1 from private.event_prizes(e))
      order by e.starts_on limit 1
    )
  );
$$;

create or replace function public.festival_calendar()
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_uid uuid := private.require_uid();
  v_today date := private.event_today(v_uid);
begin
  return coalesce((
    select jsonb_agg(jsonb_build_object('key', e.key, 'series', e.series, 'name', e.name,
      'starts_on', e.starts_on, 'ends_on', e.ends_on, 'open', e.starts_on <= v_today,
      'ready', exists (select 1 from private.event_prizes(e)))
      order by e.starts_on, e.key)
    from public.events e
    where e.ends_on >= v_today and e.starts_on < v_today + 365
  ), '[]'::jsonb);
end;
$$;
