-- ADR-125 — Missão escolhida, recomeço dos prêmios visuais, presentes novos e boas-vindas.
--
-- 1. A pessoa escolhe a missão, uma por vez em cada trilha (skin, mascote, efeito ou pedestal), e só conta o que ela registra
--    enquanto a missão está escolhida.
-- 2. Catálogo de missões refeito, mais difícil e com medidas novas; doze efeitos e doze pedestais entram como prêmio.
-- 3. Recomeço: skins, mascotes, efeitos, decorações, cartões e os presentes de 2026 voltam a zero, com cópia guardada.
--    Jogos, conclusões, horas, nível, XP, medalhas e o que veio por nível ou medalha ficam como estão.
-- 4. Presente de boas-vindas, Natal e Retrospectiva com itens novos.

-- ---------------------------------------------------------------------------
-- 1. Regras das recompensas
-- ---------------------------------------------------------------------------

alter table public.rewards add column min_level integer references public.levels (level);
comment on column public.rewards.min_level is 'Nível que abre a missão (ADR-125): antes dele, ela não pode ser escolhida.';
create index rewards_min_level_idx on public.rewards (min_level) where min_level is not null;

-- Toda missão conta a partir da escolha: a data fixa das lendárias deixa de existir.
alter table public.rewards drop constraint rewards_unlock_rule;
alter table public.rewards drop column quest_from;
alter table public.rewards add constraint rewards_unlock_rule check (
  num_nonnulls(unlock_level, unlock_achievement_id, edition_year, event_series) + case when by_quests then 1 else 0 end = 1
  and (unlock_achievement_id is null) = (unlock_tier is null)
  and (min_level is null or by_quests)
) not valid;

alter table public.rewards drop constraint rewards_extra_asset;
alter table public.rewards add constraint rewards_extra_asset check (
  case type
    when 'CHARACTER_AURA' then coalesce(asset_ref ~ '^aura-[a-z]{2,20}$', false)
    when 'CHARACTER_STAND' then coalesce(asset_ref ~ '^pedestal-[a-z]{2,20}$', false)
    when 'ROOM_DECOR' then coalesce(asset_ref ~ '^sala-[a-z]{2,20}$', false)
    when 'KEEPSAKE' then coalesce(asset_ref ~ '^cartao-[a-z]{2,20}$', false)
    else true
  end
);
create unique index rewards_stand_asset_idx on public.rewards (asset_ref) where type = 'CHARACTER_STAND';

alter table public.quests drop constraint quests_metric;
alter table public.quests add constraint quests_metric check (metric in (
  'GAMES', 'COOP_GAMES', 'GENRES', 'HIGH_RATED', 'REPLAYS', 'DECADES', 'MEMORIES', 'SESSIONS', 'HOURS',
  'RETRO_GAMES', 'NEW_GAMES', 'BACKLOG_GAMES', 'FRANCHISE_GAMES', 'FULL_GAMES', 'LONG_GAMES',
  'PLATFORMS', 'SQUAD', 'STORIES', 'DAYS', 'LONG_SESSIONS'
));

-- Boas-vindas é um presente sem data para acabar, um por conta.
alter table public.events drop constraint events_kind, drop constraint events_needs, drop constraint events_period;
alter table public.events
  add constraint events_kind check (kind in ('QUESTS', 'GIFT', 'WELCOME')),
  add constraint events_needs check (case when kind = 'QUESTS' then needs between 1 and 6 else needs = 0 end),
  add constraint events_period check (ends_on >= starts_on and (kind = 'WELCOME' or ends_on - starts_on <= 60));

-- ---------------------------------------------------------------------------
-- 2. A missão escolhida
-- ---------------------------------------------------------------------------

create table public.quest_periods (
  id uuid primary key default private.uuid_generate_v7(),
  user_id uuid not null references public.profiles (id) on delete cascade,
  reward_id uuid not null references public.rewards (id) on delete restrict,
  track text not null,
  started_at timestamptz not null default now(),
  ended_at timestamptz,
  constraint quest_periods_id_v7 check (private.uuid_is_v7(id)),
  constraint quest_periods_track check (track in ('SKIN', 'PET', 'EXTRA')),
  constraint quest_periods_order check (ended_at is null or ended_at >= started_at)
);
comment on table public.quest_periods is
  '[E] De quando a quando cada missão esteve escolhida (ADR-125). Uma aberta por trilha; quem escreve é choose_quest e claim_skin.';
create unique index quest_periods_open_unique on public.quest_periods (user_id, track) where ended_at is null;
create index quest_periods_user_reward_idx on public.quest_periods (user_id, reward_id, started_at);
create index quest_periods_reward_id_idx on public.quest_periods (reward_id);

alter table public.quest_periods enable row level security;
revoke all on table public.quest_periods from anon, authenticated;
grant select on table public.quest_periods to authenticated;
grant select, insert, update, delete on table public.quest_periods to service_role;
create policy quest_periods_select_own on public.quest_periods
  for select to authenticated using (user_id = (select auth.uid()));
insert into private.personal_data_registry (table_name, owner_column, in_export, deletion) values
  ('quest_periods', 'user_id', true, 'CASCADE de profiles (eventos [E])');

-- Skin, mascote, e efeito ou pedestal: uma missão de cada ao mesmo tempo.
create function private.quest_track(p_type public.reward_type)
returns text
language sql
immutable
set search_path = ''
as $$
  select case p_type when 'CHARACTER_SKIN' then 'SKIN' when 'CHARACTER_PET' then 'PET' else 'EXTRA' end;
$$;

-- ---------------------------------------------------------------------------
-- 3. O que conta
-- ---------------------------------------------------------------------------

drop function private.quest_snapshot(uuid, public.rewards, date);
drop function private.reward_quests(uuid, public.rewards, date);
drop function private.quest_reached(uuid, text, text[], date, date, integer);
drop function private.quest_value(uuid, text, text[], date, date);
drop function private.quest_items(uuid, text, text[], date, date);

-- Uma linha por fato que conta entre duas datas, sem importação. `p_since` e `p_until` cortam pela hora em que o fato entrou aqui:
-- é o que separa duas missões escolhidas no mesmo dia. `item` é o que se conta sem repetir (jogo, gênero, década, dia, companheiro…);
-- em FRANCHISE_GAMES vem `franquia:jogo`, e vale a franquia com mais jogos.
create function private.quest_items(
  p_user_id uuid, p_metric text, p_genres text[], p_from date, p_to date,
  p_since timestamptz default null, p_until timestamptz default null
)
returns table (item text, at timestamptz, seconds integer)
language sql
stable
security definer
set search_path = ''
as $$
  with c as (
    select k.id, k.user_game_id, ug.game_id, k.mode, k.kind, k.completed_on, k.created_at, k.duration_seconds,
           coalesce(k.rating, ug.rating) as rating, coalesce(k.platform_id, ug.primary_platform_id) as platform_id,
           ug.created_at as added_at, ug.review
    from public.game_completions k
    join public.user_games ug on ug.id = k.user_game_id and ug.deleted_at is null
    where p_metric in (
        'GAMES', 'COOP_GAMES', 'GENRES', 'HIGH_RATED', 'REPLAYS', 'DECADES', 'RETRO_GAMES', 'NEW_GAMES', 'BACKLOG_GAMES',
        'FRANCHISE_GAMES', 'FULL_GAMES', 'LONG_GAMES', 'PLATFORMS', 'SQUAD', 'STORIES')
      and k.user_id = p_user_id and k.deleted_at is null and k.origin <> 'IMPORT'
      and private.fits_period(k.completed_on, k.date_precision, p_from, p_to)
      and (p_since is null or k.created_at >= p_since) and (p_until is null or k.created_at < p_until)
  ),
  -- Como no XP, sessão curta demais (menos de 15 min) não conta como sessão.
  s as (
    select x.id, x.local_date, x.created_at, x.duration_seconds
    from public.game_sessions x
    join public.user_games ug on ug.id = x.user_game_id and ug.deleted_at is null
    where p_metric in ('SESSIONS', 'HOURS', 'DAYS', 'LONG_SESSIONS')
      and x.user_id = p_user_id and x.deleted_at is null and x.origin <> 'IMPORT' and x.local_date between p_from and p_to
      and x.duration_seconds >= case p_metric when 'HOURS' then 1 when 'LONG_SESSIONS' then 7200 else 900 end
      and (p_since is null or x.created_at >= p_since) and (p_until is null or x.created_at < p_until)
  )
  select c.user_game_id::text, c.created_at, null::integer from c
  where case p_metric
    when 'GAMES' then p_genres is null or exists (
      select 1 from public.game_genres gg join public.genres g on g.id = gg.genre_id
      where gg.game_id = c.game_id and g.slug = any (p_genres))
    when 'COOP_GAMES' then c.mode <> 'SOLO'
    when 'HIGH_RATED' then c.rating >= 9
    when 'FULL_GAMES' then c.kind in ('FULL', 'CHALLENGE')
    -- Esperava na biblioteca havia um mês ou mais.
    when 'BACKLOG_GAMES' then c.added_at <= c.created_at - interval '30 days'
    when 'RETRO_GAMES' then exists (
      select 1 from public.games g where g.id = c.game_id and g.first_release_on <= c.completed_on - interval '15 years')
    when 'NEW_GAMES' then exists (
      select 1 from public.games g where g.id = c.game_id and g.first_release_on > c.completed_on - interval '1 year')
    -- Rejogar = concluir de novo um jogo que já tinha outra conclusão registrada antes (ADR-050).
    when 'REPLAYS' then exists (
      select 1 from public.game_completions o
      where o.user_game_id = c.user_game_id and o.deleted_at is null and o.id <> c.id
        and (o.created_at, o.id) < (c.created_at, c.id))
    -- O tempo anotado na conclusão ou a soma das sessões do jogo.
    when 'LONG_GAMES' then greatest(c.duration_seconds, (
      select sum(x.duration_seconds) from public.game_sessions x
      where x.user_game_id = c.user_game_id and x.deleted_at is null)) >= 108000
    when 'STORIES' then char_length(coalesce(c.review, '')) >= 20 or exists (
      select 1 from public.completion_notes n where n.completion_id = c.id and char_length(n.body) >= 20)
    else false
  end
  union all
  select gg.genre_id::text, c.created_at, null
  from c join public.game_genres gg on gg.game_id = c.game_id where p_metric = 'GENRES'
  union all
  select (extract(year from g.first_release_on)::int / 10)::text, c.created_at, null
  from c join public.games g on g.id = c.game_id
  where p_metric = 'DECADES' and g.first_release_on is not null
  union all
  select c.platform_id::text, c.created_at, null from c where p_metric = 'PLATFORMS' and c.platform_id is not null
  union all
  select f.franchise_id || ':' || c.user_game_id, c.created_at, null
  from c join public.game_franchises f on f.game_id = c.game_id
  where p_metric = 'FRANCHISE_GAMES' and f.franchise_id is not null
  union all
  select p.companion_id::text, c.created_at, null
  from c join private.companion_completion_pairs(p_user_id) p on p.completion_id = c.id
  where p_metric = 'SQUAD' and c.mode <> 'SOLO'
  union all
  select m.id::text, m.created_at, null from public.game_moments m
  join public.user_games ug on ug.id = m.user_game_id and ug.deleted_at is null
  where p_metric = 'MEMORIES' and m.user_id = p_user_id and m.deleted_at is null and m.origin <> 'IMPORT'
    and private.fits_period(m.occurred_on, m.date_precision, p_from, p_to)
    and (p_since is null or m.created_at >= p_since) and (p_until is null or m.created_at < p_until)
  union all
  select k.id::text, k.created_at, null from public.captures k
  join public.user_games ug on ug.id = k.user_game_id and ug.deleted_at is null
  where p_metric = 'MEMORIES' and k.user_id = p_user_id and k.deleted_at is null and k.origin <> 'IMPORT'
    and private.fits_period(k.taken_on, k.date_precision, p_from, p_to)
    and (p_since is null or k.created_at >= p_since) and (p_until is null or k.created_at < p_until)
  union all
  select case p_metric when 'DAYS' then s.local_date::text else s.id::text end, s.created_at, s.duration_seconds from s;
$$;

-- Quanto já foi feito e o dia em que a meta foi alcançada, somando uma ou mais janelas (a missão que foi trocada e retomada tem
-- várias). As quatro listas andam juntas: de, até, desde e antes de.
create function private.quest_progress(
  p_user_id uuid, p_metric text, p_genres text[], p_target integer,
  p_from date[], p_to date[], p_since timestamptz[], p_until timestamptz[]
)
returns table (value integer, reached_on date)
language sql
stable
security definer
set search_path = ''
as $$
  with items as (
    select i.item, min(i.at) as at, max(i.seconds) as seconds
    from unnest(p_from, p_to, p_since, p_until) as w (a, b, c, d)
    cross join lateral private.quest_items(p_user_id, p_metric, p_genres, w.a, w.b, w.c, w.d) i
    group by i.item
  ),
  running as (
    select i.at, case when p_metric = 'HOURS' then sum(i.seconds) over w / 3600.0 else row_number() over w end as total
    from items i
    window w as (
      partition by case when p_metric = 'FRANCHISE_GAMES' then split_part(i.item, ':', 1) end order by i.at, i.item)
  )
  select coalesce(floor(max(r.total)), 0)::integer,
         private.user_local_date(p_user_id, min(r.at) filter (where r.total >= p_target))
  from running r;
$$;

-- As etapas de uma recompensa, contadas só no que entrou enquanto ela era a missão escolhida.
create function private.reward_quests(p_user_id uuid, p_reward_id uuid, p_today date)
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  with w as (
    select array_agg(private.user_local_date(p_user_id, p.started_at) order by p.started_at) as a,
           array_agg(coalesce(private.user_local_date(p_user_id, p.ended_at), p_today) order by p.started_at) as b,
           array_agg(p.started_at order by p.started_at) as c,
           array_agg(p.ended_at order by p.started_at) as d
    from public.quest_periods p where p.user_id = p_user_id and p.reward_id = p_reward_id
  )
  select coalesce(jsonb_agg(jsonb_build_object('key', q.key, 'metric', q.metric, 'genres', q.genres, 'target', q.target,
      'value', coalesce(v.value, 0), 'done', coalesce(v.value, 0) >= q.target, 'reached_on', v.reached_on) order by q.sort_order), '[]'::jsonb)
  from public.quests q cross join w
  left join lateral private.quest_progress(p_user_id, q.metric, q.genres, q.target, w.a, w.b, w.c, w.d) v on w.a is not null
  where q.reward_id = p_reward_id;
$$;

-- ---------------------------------------------------------------------------
-- 4. Escolher e resgatar
-- ---------------------------------------------------------------------------

create function private.choose_quest_for(p_user_id uuid, p_reward_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_reward public.rewards;
  v_track text;
begin
  select * into v_reward from public.rewards r where r.id = p_reward_id and r.by_quests;
  if not found then
    raise exception 'esta recompensa não é de missão' using errcode = '22023';
  end if;
  if exists (select 1 from public.user_rewards ur where ur.user_id = p_user_id and ur.reward_id = p_reward_id) then
    raise exception 'você já tem esta recompensa' using errcode = '22023';
  end if;
  if v_reward.requires_reward_id is not null and not exists (
    select 1 from public.user_rewards ur where ur.user_id = p_user_id and ur.reward_id = v_reward.requires_reward_id
  ) then
    raise exception 'resgate antes a etapa anterior da coleção' using errcode = '42501';
  end if;
  if v_reward.min_level > coalesce((select l.level from public.user_levels l where l.user_id = p_user_id), 1) then
    raise exception 'esta missão abre no nível %', v_reward.min_level using errcode = '42501';
  end if;

  -- Uma troca por vez: duas ao mesmo tempo não podem deixar duas missões abertas.
  perform pg_advisory_xact_lock(hashtextextended('quest:' || p_user_id::text, 0));
  v_track := private.quest_track(v_reward.type);
  if exists (
    select 1 from public.quest_periods p
    where p.user_id = p_user_id and p.track = v_track and p.ended_at is null and p.reward_id = p_reward_id
  ) then
    return;
  end if;
  update public.quest_periods set ended_at = now() where user_id = p_user_id and track = v_track and ended_at is null;
  insert into public.quest_periods (user_id, reward_id, track) values (p_user_id, p_reward_id, v_track);
end;
$$;

-- Escolhe a missão de uma trilha. O que já foi feito na anterior fica guardado para quando ela for retomada.
create function public.choose_quest(p_reward_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform private.choose_quest_for(private.require_uid(), p_reward_id);
end;
$$;
revoke all on function public.choose_quest(uuid) from public, anon;
grant execute on function public.choose_quest(uuid) to authenticated, service_role;

create or replace function private.claim_skin_at(p_user_id uuid, p_reward_id uuid, p_today date)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_reward public.rewards;
  v_quests jsonb;
begin
  select * into v_reward from public.rewards r where r.id = p_reward_id and r.by_quests;
  if not found then
    raise exception 'esta recompensa não é de missão' using errcode = '22023';
  end if;
  if exists (select 1 from public.user_rewards ur where ur.user_id = p_user_id and ur.reward_id = p_reward_id) then
    return;
  end if;
  if v_reward.requires_reward_id is not null and not exists (
    select 1 from public.user_rewards ur
    where ur.user_id = p_user_id and ur.reward_id = v_reward.requires_reward_id
  ) then
    raise exception 'resgate antes a etapa anterior da coleção' using errcode = '42501';
  end if;
  v_quests := private.reward_quests(p_user_id, p_reward_id, p_today);
  if v_quests = '[]'::jsonb or exists (select 1 from jsonb_array_elements(v_quests) q where not (q ->> 'done')::boolean) then
    raise exception 'ainda faltam etapas desta missão' using errcode = '42501';
  end if;
  -- O retrato das missões fica com o prêmio e não muda depois (ADR-112).
  insert into public.user_rewards (user_id, reward_id, evidence)
  values (p_user_id, p_reward_id, jsonb_build_object('quests', v_quests))
  on conflict (user_id, reward_id) do nothing;
  update public.quest_periods set ended_at = now()
  where user_id = p_user_id and reward_id = p_reward_id and ended_at is null;
end;
$$;

-- ---------------------------------------------------------------------------
-- 5. Eventos e presentes
-- ---------------------------------------------------------------------------

-- Só nesta edição: o que tem raridade diz por ela; o resto (cartão, banner, decoração), por ser de uma edição só.
create function private.is_unique(p_reward public.rewards)
returns boolean
language sql
immutable
set search_path = ''
as $$
  select coalesce(p_reward.rarity = 'UNIQUE', p_reward.event_edition is not null);
$$;

create or replace function private.event_state(p_user_id uuid, p_event public.events, p_today date)
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  with m as (
    select q.key, q.metric, q.target, q.sort_order, coalesce(v.value, 0) as value
    from public.quests q
    left join lateral private.quest_progress(p_user_id, q.metric, q.genres, q.target,
      array[p_event.starts_on], array[p_event.ends_on], array[null::timestamptz], array[null::timestamptz]) v
      on p_today >= p_event.starts_on
    where q.event_series = p_event.series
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
    'kind', case when p_event.kind = 'QUESTS' then 'QUESTS' else 'GIFT' end,
    'name', p_event.name,
    'starts_on', p_event.starts_on,
    'ends_on', p_event.ends_on,
    'forever', p_event.kind = 'WELCOME',
    'open', p_today between p_event.starts_on and p_event.ends_on,
    'needs', p_event.needs,
    'done', (select count(*) from m where m.value >= m.target),
    'picked', case when p_event.kind = 'QUESTS' then (select p.id from picked p) end,
    'claimed', p_event.kind <> 'QUESTS' and exists (
      select 1 from owned o join private.event_prizes(p_event) r on r.id = o.id),
    'quests', coalesce((
      select jsonb_agg(jsonb_build_object('key', m.key, 'metric', m.metric, 'genres', null,
        'value', m.value, 'target', m.target, 'done', m.value >= m.target) order by m.sort_order) from m
    ), '[]'::jsonb),
    'prizes', coalesce((
      select jsonb_agg(jsonb_build_object('id', r.id, 'type', r.type, 'name', r.name, 'asset_ref', r.asset_ref,
        'rarity', r.rarity, 'owned', o.id is not null, 'unique', private.is_unique(r)) order by r.sort_order)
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
  if not found or v_event.kind <> 'QUESTS' or not exists (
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
  insert into public.user_rewards (user_id, reward_id, evidence)
  values (p_user_id, p_reward_id, jsonb_build_object('quests', (
    select coalesce(jsonb_agg(m || jsonb_build_object('reached_on', (
      select v.reached_on from private.quest_progress(p_user_id, m ->> 'metric', null, (m ->> 'target')::int,
        array[v_event.starts_on], array[v_event.ends_on], array[null::timestamptz], array[null::timestamptz]) v))), '[]'::jsonb)
    from jsonb_array_elements(v_state -> 'quests') m where (m ->> 'done')::boolean
  )));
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
  select * into v_event from public.events e where e.key = p_event_key and e.kind in ('GIFT', 'WELCOME');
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

create or replace function private.retro_gift_item(p_reward public.rewards, p_owned boolean)
returns jsonb
language sql
immutable
set search_path = ''
as $$
  select jsonb_build_object('id', p_reward.id, 'key', p_reward.key, 'type', p_reward.type, 'name', p_reward.name,
    'asset_ref', p_reward.asset_ref, 'rarity', p_reward.rarity, 'tier', p_reward.edition_tier, 'owned', p_owned);
$$;

-- ---------------------------------------------------------------------------
-- 6. O que a pessoa pode vestir
-- ---------------------------------------------------------------------------

create or replace function private.look_allowed(p_user_id uuid, p_look jsonb)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select not exists (
    select 1 from public.rewards r
    where r.type in ('CHARACTER_SKIN', 'CHARACTER_AURA', 'CHARACTER_PET', 'CHARACTER_STAND')
      and (
        r.asset_ref in (
          'skin-' || (p_look ->> 'outfit'), 'skin-' || (p_look ->> 'legs'), 'skin-' || (p_look ->> 'feet'),
          'skin-' || (p_look ->> 'gloves'), 'skin-' || (p_look ->> 'hat'), 'aura-' || (p_look ->> 'aura'),
          'mascote-' || (p_look ->> 'pet'), 'pedestal-' || (p_look ->> 'stand')
        )
        -- Nas mãos, "cristal" e "lanterna" são itens livres com nome de skin, e a abóbora é da skin da lanterna.
        or r.asset_ref in (
          select 'skin-' || case h.item when 'abobora' then 'lanterna' else h.item end
          from (values (p_look ->> 'left'), (p_look ->> 'right')) as h(item)
          where h.item not in ('cristal', 'lanterna')
        )
        -- O pedestal da lendária pede a coleção inteira.
        or r.collection = (
          select s.collection from public.rewards s
          where s.type = 'CHARACTER_SKIN' and s.asset_ref = 'skin-' || (p_look ->> 'stand')
        )
      )
      and not exists (
        select 1 from public.user_rewards ur where ur.user_id = p_user_id and ur.reward_id = r.id
      )
  )
  -- O estágio só importa com a lendária vestida.
  and not exists (
    select 1 from public.rewards r
    join public.user_rewards ur on ur.reward_id = r.id and ur.user_id = p_user_id
    where r.collection is not null and r.rarity = 'LEGENDARY'
      and p_look ->> 'stage' is not null
      and r.asset_ref = 'skin-' || (p_look ->> 'outfit')
      and private.finished_since(p_user_id, ur.unlocked_at) < case p_look ->> 'stage' when 'dois' then 3 else 8 end
  )
  -- Cada traje do mascote e a montaria pedem um nível dele.
  and greatest(
    case p_look ->> 'gear' when 'coleira' then 10 when 'sela' then 20 when 'armadura' then 30 else 1 end,
    case when p_look ->> 'ride' = 'true' then 20 else 1 end
  ) <= private.pet_level_of(p_user_id, p_look ->> 'pet');
$$;

-- ---------------------------------------------------------------------------
-- 7. O guarda-roupa
-- ---------------------------------------------------------------------------

-- Mascote, efeito ou pedestal: o que a pessoa tem e o que falta, com o caminho de cada um. Os que vêm de presente só aparecem ganhos.
create function private.wardrobe_pieces(p_user_id uuid, p_today date, p_types public.reward_type[])
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce(jsonb_agg(jsonb_build_object(
    'id', r.id, 'type', r.type, 'name', r.name, 'asset_ref', r.asset_ref, 'rarity', r.rarity, 'min_level', r.min_level,
    'unlocked_at', ur.unlocked_at, 'chosen', qp.id is not null,
    'quests', case when ur.id is not null then coalesce(ur.evidence -> 'quests', '[]'::jsonb)
      else private.reward_quests(p_user_id, r.id, p_today) end,
    -- O nível do mascote e o XP que o abriu e que abre o próximo.
    'growth', case when r.type = 'CHARACTER_PET' then jsonb_build_object(
      'level', coalesce(up.level, 1), 'xp', coalesce(up.xp, 0),
      'from', private.pet_pace(r.rarity) * (coalesce(up.level, 1) ^ 2 - 1)::integer,
      'to', case when coalesce(up.level, 1) < 30
        then private.pet_pace(r.rarity) * ((coalesce(up.level, 1) + 1) ^ 2 - 1)::integer end
    ) end
  ) order by r.sort_order, r.key), '[]'::jsonb)
  from public.rewards r
  left join public.user_rewards ur on ur.reward_id = r.id and ur.user_id = p_user_id
  left join public.user_pets up on up.reward_id = r.id and up.user_id = p_user_id
  left join public.quest_periods qp on qp.reward_id = r.id and qp.user_id = p_user_id and qp.ended_at is null
  where r.type = any (p_types)
    and (r.by_quests or (ur.id is not null and r.type in ('CHARACTER_PET', 'CHARACTER_STAND')));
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
        'unlock_level', r.unlock_level, 'min_level', r.min_level, 'rarity', r.rarity, 'legendary', r.rarity = 'LEGENDARY',
        'event_series', r.event_series, 'unique', private.is_unique(r),
        'unlocked_at', ur.unlocked_at, 'collection', r.collection, 'chosen', qp.id is not null,
        -- Jogos zerados depois de ganhar a lendária: abrem os estágios dela.
        'finished', case when r.collection is not null and r.rarity = 'LEGENDARY' and ur.id is not null
          then private.finished_since(p_user_id, ur.unlocked_at) end,
        -- Ganha: as missões que a deram, como ficaram no resgate. Por ganhar: o progresso de agora.
        'quests', case when ur.id is not null then coalesce(ur.evidence -> 'quests', '[]'::jsonb)
          when r.by_quests then private.reward_quests(p_user_id, r.id, p_today) else '[]'::jsonb end,
        'requires', r.requires_reward_id
      ) order by r.sort_order, r.key)
      from public.rewards r
      left join public.user_rewards ur on ur.reward_id = r.id and ur.user_id = p_user_id
      left join public.quest_periods qp on qp.reward_id = r.id and qp.user_id = p_user_id and qp.ended_at is null
      where r.type = 'CHARACTER_SKIN'
        -- Presente fechado não conta o que tem dentro; evento só aparece quando é anunciado.
        and (r.by_quests or r.unlock_level is not null or ur.id is not null or exists (
          select 1 from public.events e
          where e.key = r.event_edition and e.kind = 'QUESTS' and e.ends_on >= p_today
            and e.starts_on <= p_today + private.event_notice()
        ))
    ), '[]'::jsonb),
    -- Efeitos de presente, decorações e lembranças que a pessoa já tem.
    'items', coalesce((
      select jsonb_agg(jsonb_build_object(
        'id', r.id, 'type', r.type, 'name', r.name, 'asset_ref', r.asset_ref,
        'unique', private.is_unique(r), 'unlocked_at', ur.unlocked_at,
        'evidence', ur.evidence
      ) order by ur.unlocked_at desc, r.sort_order)
      from public.user_rewards ur join public.rewards r on r.id = ur.reward_id
      where ur.user_id = p_user_id and r.type in ('CHARACTER_AURA', 'ROOM_DECOR', 'KEEPSAKE')
        and not r.by_quests
    ), '[]'::jsonb),
    'pieces', private.wardrobe_pieces(p_user_id, p_today, '{CHARACTER_PET,CHARACTER_AURA}'),
    -- À parte, para a versão anterior do app não tropeçar num tipo que ela não conhece.
    'stands', private.wardrobe_pieces(p_user_id, p_today, '{CHARACTER_STAND}'),
    -- O gênero do último jogo zerado dá a cor da nuvem do Feiticeiro das Tempestades.
    'last_genre', private.last_genre(p_user_id),
    'decor', (
      select r.asset_ref from public.user_settings s join public.rewards r on r.id = s.room_decor_reward_id
      where s.user_id = p_user_id
    ),
    -- Missões: o que está aberto e o que começa em até uma semana. Presente: só quando chega. As boas-vindas somem no dia seguinte
    -- ao da abertura.
    'events', coalesce((
      select jsonb_agg(private.event_state(p_user_id, e, p_today) order by e.kind = 'WELCOME' desc, e.starts_on, e.key)
      from public.events e
      where e.ends_on >= p_today and e.starts_on <= p_today + case e.kind when 'QUESTS' then private.event_notice() else 0 end
        and exists (select 1 from private.event_prizes(e))
        and (e.kind <> 'WELCOME' or not exists (
          select 1 from private.event_prizes(e) r
          join public.user_rewards ur on ur.reward_id = r.id and ur.user_id = p_user_id
          where private.user_local_date(p_user_id, ur.unlocked_at) < private.user_local_date(p_user_id, now())
        ))
    ), '[]'::jsonb)
  );
$$;

revoke all on function
  private.quest_track(public.reward_type), private.quest_items(uuid, text, text[], date, date, timestamptz, timestamptz),
  private.quest_progress(uuid, text, text[], integer, date[], date[], timestamptz[], timestamptz[]),
  private.reward_quests(uuid, uuid, date), private.choose_quest_for(uuid, uuid), private.is_unique(public.rewards),
  private.wardrobe_pieces(uuid, date, public.reward_type[])
from public;

-- ---------------------------------------------------------------------------
-- 8. Catálogo: efeitos, pedestais e as missões de tudo
-- ---------------------------------------------------------------------------

-- O nível deixa de entregar a skin: abre a missão dela.
update public.rewards set min_level = unlock_level, unlock_level = null, by_quests = true
where type = 'CHARACTER_SKIN' and unlock_level is not null;

update public.rewards r set name = p.name, rarity = p.rarity, sort_order = p.ord
from (values
  ('AURA_VENTO', 'Vento Giratório', 'UNCOMMON', 560),
  ('AURA_PETALAS', 'Pétalas ao Vento', 'UNCOMMON', 561),
  ('AURA_ONDAS', 'Dança do Mar', 'RARE', 563),
  ('AURA_ENGRENAGENS', 'Relógio do Tempo', 'RARE', 564),
  ('AURA_NEVOA', 'Névoa Sombria', 'RARE', 565),
  ('AURA_CHAMAS', 'Chamas', 'EPIC', 570),
  ('AURA_RAIOS', 'Raios Azuis', 'EPIC', 571),
  ('AURA_DOURADA', 'Energia Dourada', 'LEGENDARY', 576)
) as p (key, name, rarity, ord)
where r.key = p.key;

insert into public.rewards (key, type, name, asset_ref, by_quests, rarity, sort_order) values
  ('AURA_VAGALUMES', 'CHARACTER_AURA', 'Vagalumes', 'aura-vagalumes', true, 'UNCOMMON', 562),
  ('AURA_PIXELS', 'CHARACTER_AURA', 'Fase Bônus', 'aura-pixels', true, 'RARE', 566),
  ('AURA_DADOS', 'CHARACTER_AURA', 'Dados do Destino', 'aura-dados', true, 'RARE', 567),
  ('AURA_CARTAS', 'CHARACTER_AURA', 'Mão de Mestre', 'aura-cartas', true, 'RARE', 568),
  ('AURA_RUNAS', 'CHARACTER_AURA', 'Círculo Arcano', 'aura-runas', true, 'RARE', 569),
  ('AURA_ALMAS', 'CHARACTER_AURA', 'Almas Errantes', 'aura-almas', true, 'EPIC', 572),
  ('AURA_CRISTAIS', 'CHARACTER_AURA', 'Cristais de Gelo', 'aura-cristais', true, 'EPIC', 573),
  ('AURA_BOREAL', 'CHARACTER_AURA', 'Aurora Boreal', 'aura-boreal', true, 'EPIC', 574),
  ('AURA_LAMINAS', 'CHARACTER_AURA', 'Lâminas Espectrais', 'aura-laminas', true, 'EPIC', 575),
  ('AURA_CONSTELACAO', 'CHARACTER_AURA', 'Constelação', 'aura-constelacao', true, 'LEGENDARY', 577),
  ('AURA_GALAXIA', 'CHARACTER_AURA', 'Galáxia', 'aura-galaxia', true, 'LEGENDARY', 578),
  ('AURA_ECLIPSE', 'CHARACTER_AURA', 'Eclipse', 'aura-eclipse', true, 'LEGENDARY', 579),
  ('STAND_TRONCO', 'CHARACTER_STAND', 'Tronco Encantado', 'pedestal-tronco', true, 'UNCOMMON', 800),
  ('STAND_TABULEIRO', 'CHARACTER_STAND', 'Tabuleiro Real', 'pedestal-tabuleiro', true, 'UNCOMMON', 801),
  ('STAND_FLIPERAMA', 'CHARACTER_STAND', 'Palco Fliperama', 'pedestal-fliperama', true, 'RARE', 802),
  ('STAND_DISCO', 'CHARACTER_STAND', 'Disco e Cartuchos', 'pedestal-disco', true, 'RARE', 803),
  ('STAND_GELO', 'CHARACTER_STAND', 'Lago Congelado', 'pedestal-gelo', true, 'RARE', 804),
  ('STAND_ENGRENAGENS', 'CHARACTER_STAND', 'Casa de Máquinas', 'pedestal-engrenagens', true, 'RARE', 805),
  ('STAND_LAVA', 'CHARACTER_STAND', 'Boca do Vulcão', 'pedestal-lava', true, 'EPIC', 806),
  ('STAND_FOSSIL', 'CHARACTER_STAND', 'Sítio Fóssil', 'pedestal-fossil', true, 'EPIC', 807),
  ('STAND_DRAKKAR', 'CHARACTER_STAND', 'Convés do Drakkar', 'pedestal-drakkar', true, 'EPIC', 808),
  ('STAND_TESOURO', 'CHARACTER_STAND', 'Pilha do Tesouro', 'pedestal-tesouro', true, 'LEGENDARY', 809),
  ('STAND_CASTELO', 'CHARACTER_STAND', 'Torre do Castelo', 'pedestal-castelo', true, 'LEGENDARY', 810),
  ('STAND_SANTUARIO', 'CHARACTER_STAND', 'Santuário das Runas', 'pedestal-santuario', true, 'LEGENDARY', 811);

-- Um passo de incomum pede dias; rara, umas semanas; épica, um mês ou dois; lendária, uma estação. Tudo a partir da escolha.
delete from public.quests where reward_id is not null;
insert into public.quests (key, reward_id, metric, genres, target, sort_order)
select p.key || '_' || p.ord, r.id, p.metric, p.genres::text[], p.target, p.ord
from (values
  ('SKIN_ARCADE', 1, 'RETRO_GAMES', null, 1),
  ('SKIN_ARCADE', 2, 'SESSIONS', null, 5),
  ('SKIN_NEON', 1, 'GAMES', '{racing,sport,shooter}', 2),
  ('SKIN_NEON', 2, 'HOURS', null, 12),
  ('SKIN_CRISTAL', 1, 'GAMES', null, 5),
  ('SKIN_CRISTAL', 2, 'GENRES', null, 4),
  ('SKIN_CRISTAL', 3, 'MEMORIES', null, 6),
  ('SKIN_DRAGAO', 1, 'GAMES', '{role-playing-rpg,adventure}', 6),
  ('SKIN_DRAGAO', 2, 'FULL_GAMES', null, 2),
  ('SKIN_DRAGAO', 3, 'HIGH_RATED', null, 2),
  ('SKIN_DRAGAO', 4, 'HOURS', null, 60),
  ('SKIN_CACADOR', 1, 'GAMES', '{role-playing-rpg}', 2),
  ('SKIN_CACADOR', 2, 'HOURS', null, 12),
  ('SKIN_DETETIVE', 1, 'GAMES', '{puzzle,point-and-click,visual-novel}', 2),
  ('SKIN_DETETIVE', 2, 'STORIES', null, 2),
  ('SKIN_CYBER', 1, 'GAMES', '{shooter}', 2),
  ('SKIN_CYBER', 2, 'SESSIONS', null, 10),
  ('SKIN_LOBISOMEM', 1, 'COOP_GAMES', null, 2),
  ('SKIN_LOBISOMEM', 2, 'LONG_SESSIONS', null, 3),
  ('SKIN_ROBO', 1, 'GAMES', null, 2),
  ('SKIN_ROBO', 2, 'DAYS', null, 12),
  ('SKIN_FERREIRO', 1, 'BACKLOG_GAMES', null, 3),
  ('SKIN_FERREIRO', 2, 'HOURS', null, 10),
  ('SKIN_ALQUIMIA', 1, 'GAMES', '{indie}', 2),
  ('SKIN_ALQUIMIA', 2, 'GENRES', null, 4),
  ('SKIN_GATUNO', 1, 'GAMES', null, 3),
  ('SKIN_GATUNO', 2, 'HIGH_RATED', null, 1),
  ('SKIN_GATUNO', 3, 'MEMORIES', null, 3),
  ('SKIN_CIBORGUE', 1, 'GAMES', '{shooter,racing,sport}', 4),
  ('SKIN_CIBORGUE', 2, 'LONG_SESSIONS', null, 4),
  ('SKIN_CIBORGUE', 3, 'HOURS', null, 25),
  ('SKIN_VAMPIRO', 1, 'GAMES', null, 4),
  ('SKIN_VAMPIRO', 2, 'REPLAYS', null, 2),
  ('SKIN_VAMPIRO', 3, 'LONG_SESSIONS', null, 6),
  ('SKIN_RELOJOEIRA', 1, 'GAMES', '{simulator,strategy,real-time-strategy-rts,turn-based-strategy-tbs,tactical}', 3),
  ('SKIN_RELOJOEIRA', 2, 'GAMES', null, 5),
  ('SKIN_RELOJOEIRA', 3, 'DAYS', null, 20),
  ('SKIN_RASTREADORA', 1, 'GAMES', '{shooter}', 3),
  ('SKIN_RASTREADORA', 2, 'SESSIONS', null, 20),
  ('SKIN_RASTREADORA', 3, 'MEMORIES', null, 6),
  ('SKIN_SOLAR', 1, 'GAMES', null, 8),
  ('SKIN_SOLAR', 2, 'COOP_GAMES', null, 2),
  ('SKIN_SOLAR', 3, 'GENRES', null, 6),
  ('SKIN_SOLAR', 4, 'HIGH_RATED', null, 2),
  ('SKIN_TEMPO', 1, 'RETRO_GAMES', null, 3),
  ('SKIN_TEMPO', 2, 'DECADES', null, 4),
  ('SKIN_TEMPO', 3, 'REPLAYS', null, 1),
  ('SKIN_TEMPO', 4, 'HOURS', null, 50),
  ('SKIN_CREPUSCULO', 1, 'GAMES', '{role-playing-rpg,fighting,hack-and-slash-beat-em-up}', 5),
  ('SKIN_CREPUSCULO', 2, 'LONG_GAMES', null, 1),
  ('SKIN_CREPUSCULO', 3, 'HIGH_RATED', null, 2),
  ('SKIN_CREPUSCULO', 4, 'HOURS', null, 60),
  ('SKIN_VALQUIRIA', 1, 'GAMES', null, 8),
  ('SKIN_VALQUIRIA', 2, 'COOP_GAMES', null, 3),
  ('SKIN_VALQUIRIA', 3, 'MEMORIES', null, 12),
  ('SKIN_VALQUIRIA', 4, 'DAYS', null, 25),
  ('SKIN_COMETA', 1, 'NEW_GAMES', null, 2),
  ('SKIN_COMETA', 2, 'GENRES', null, 7),
  ('SKIN_COMETA', 3, 'PLATFORMS', null, 2),
  ('SKIN_COMETA', 4, 'SESSIONS', null, 40),
  ('SKIN_JARL', 1, 'COOP_GAMES', null, 4),
  ('SKIN_JARL', 2, 'SQUAD', null, 2),
  ('SKIN_JARL', 3, 'BACKLOG_GAMES', null, 4),
  ('SKIN_JARL', 4, 'HOURS', null, 50),
  ('SKIN_MAREANTE', 1, 'GAMES', null, 3),
  ('SKIN_MAREANTE', 2, 'MEMORIES', null, 3),
  ('SKIN_RELAMPAGO', 1, 'GAMES', null, 5),
  ('SKIN_RELAMPAGO', 2, 'HIGH_RATED', null, 2),
  ('SKIN_RELAMPAGO', 3, 'SESSIONS', null, 15),
  ('SKIN_ALVORADA', 1, 'GAMES', null, 8),
  ('SKIN_ALVORADA', 2, 'FULL_GAMES', null, 2),
  ('SKIN_ALVORADA', 3, 'HIGH_RATED', null, 3),
  ('SKIN_ALVORADA', 4, 'MEMORIES', null, 10),
  ('SKIN_CARMESIM', 1, 'GAMES', '{fighting,hack-and-slash-beat-em-up,role-playing-rpg}', 2),
  ('SKIN_CARMESIM', 2, 'LONG_SESSIONS', null, 3),
  ('SKIN_VEU', 1, 'GAMES', null, 5),
  ('SKIN_VEU', 2, 'GENRES', null, 5),
  ('SKIN_VEU', 3, 'HOURS', null, 25),
  ('SKIN_VAZIO', 1, 'GAMES', null, 10),
  ('SKIN_VAZIO', 2, 'BACKLOG_GAMES', null, 6),
  ('SKIN_VAZIO', 3, 'LONG_GAMES', null, 2),
  ('SKIN_VAZIO', 4, 'HOURS', null, 60),
  ('SKIN_CAPITA', 1, 'GAMES', '{adventure}', 2),
  ('SKIN_CAPITA', 2, 'SESSIONS', null, 8),
  ('SKIN_NAVEGADOR', 1, 'GAMES', '{adventure}', 3),
  ('SKIN_NAVEGADOR', 2, 'GENRES', null, 5),
  ('SKIN_NAVEGADOR', 3, 'PLATFORMS', null, 2),
  ('SKIN_CORSARIO', 1, 'GAMES', '{adventure}', 6),
  ('SKIN_CORSARIO', 2, 'FRANCHISE_GAMES', null, 2),
  ('SKIN_CORSARIO', 3, 'MEMORIES', null, 10),
  ('SKIN_CORSARIO', 4, 'HOURS', null, 50),
  ('SKIN_CACADORA', 1, 'GAMES', null, 3),
  ('SKIN_CACADORA', 2, 'HIGH_RATED', null, 1),
  ('SKIN_CACADORA', 3, 'DAYS', null, 8),
  ('SKIN_FANTASMA', 1, 'GAMES', '{fighting,hack-and-slash-beat-em-up,platform}', 3),
  ('SKIN_FANTASMA', 2, 'FULL_GAMES', null, 1),
  ('SKIN_FANTASMA', 3, 'LONG_SESSIONS', null, 5),
  ('SKIN_CEIFADOR', 1, 'GAMES', null, 8),
  ('SKIN_CEIFADOR', 2, 'REPLAYS', null, 2),
  ('SKIN_CEIFADOR', 3, 'RETRO_GAMES', null, 2),
  ('SKIN_CEIFADOR', 4, 'LONG_SESSIONS', null, 12),
  ('SKIN_BRASA', 1, 'GAMES', '{role-playing-rpg,fighting,hack-and-slash-beat-em-up}', 2),
  ('SKIN_BRASA', 2, 'DAYS', null, 10),
  ('SKIN_TAMBOR', 1, 'GAMES', '{fighting,hack-and-slash-beat-em-up,music,arcade}', 2),
  ('SKIN_TAMBOR', 2, 'GAMES', null, 5),
  ('SKIN_TAMBOR', 3, 'SESSIONS', null, 20),
  ('SKIN_MONGE', 1, 'GAMES', null, 8),
  ('SKIN_MONGE', 2, 'HIGH_RATED', null, 2),
  ('SKIN_MONGE', 3, 'STORIES', null, 4),
  ('SKIN_MONGE', 4, 'DAYS', null, 40),
  ('SKIN_PLASMA', 1, 'GAMES', '{shooter}', 2),
  ('SKIN_PLASMA', 2, 'HOURS', null, 12),
  ('SKIN_RONIN', 1, 'GAMES', '{shooter,racing,sport,fighting,hack-and-slash-beat-em-up}', 4),
  ('SKIN_RONIN', 2, 'NEW_GAMES', null, 1),
  ('SKIN_RONIN', 3, 'HOURS', null, 25),
  ('SKIN_ESTELAR', 1, 'GAMES', null, 8),
  ('SKIN_ESTELAR', 2, 'NEW_GAMES', null, 3),
  ('SKIN_ESTELAR', 3, 'DECADES', null, 3),
  ('SKIN_ESTELAR', 4, 'HOURS', null, 50),
  ('SKIN_RUNAS', 1, 'GAMES', '{puzzle,point-and-click,visual-novel}', 2),
  ('SKIN_RUNAS', 2, 'MEMORIES', null, 3),
  ('SKIN_CARTOGRAFO', 1, 'GAMES', '{strategy,real-time-strategy-rts,turn-based-strategy-tbs,tactical}', 2),
  ('SKIN_CARTOGRAFO', 2, 'GENRES', null, 5),
  ('SKIN_CARTOGRAFO', 3, 'STORIES', null, 3),
  ('SKIN_TEMPESTADE', 1, 'GAMES', null, 8),
  ('SKIN_TEMPESTADE', 2, 'GENRES', null, 7),
  ('SKIN_TEMPESTADE', 3, 'COOP_GAMES', null, 2),
  ('SKIN_TEMPESTADE', 4, 'STORIES', null, 4),
  ('SKIN_JADE', 1, 'GAMES', '{platform}', 2),
  ('SKIN_JADE', 2, 'GAMES', null, 3),
  ('SKIN_AURORA', 1, 'GAMES', null, 5),
  ('SKIN_AURORA', 2, 'COOP_GAMES', null, 2),
  ('SKIN_AURORA', 3, 'MEMORIES', null, 6),
  ('SKIN_TROVAO', 1, 'GAMES', null, 8),
  ('SKIN_TROVAO', 2, 'FRANCHISE_GAMES', null, 3),
  ('SKIN_TROVAO', 3, 'HIGH_RATED', null, 2),
  ('SKIN_TROVAO', 4, 'MEMORIES', null, 12),
  ('SKIN_NEANDERTAL', 1, 'RETRO_GAMES', null, 2),
  ('SKIN_NEANDERTAL', 2, 'SESSIONS', null, 6),
  ('SKIN_SELVAGEM', 1, 'GAMES', '{adventure}', 3),
  ('SKIN_SELVAGEM', 2, 'DECADES', null, 3),
  ('SKIN_SELVAGEM', 3, 'MEMORIES', null, 5),
  ('SKIN_PRESAS', 1, 'GAMES', null, 8),
  ('SKIN_PRESAS', 2, 'RETRO_GAMES', null, 4),
  ('SKIN_PRESAS', 3, 'DECADES', null, 4),
  ('SKIN_PRESAS', 4, 'LONG_GAMES', null, 1),
  ('PET_GATO', 1, 'GAMES', '{adventure}', 1),
  ('PET_GATO', 2, 'SESSIONS', null, 3),
  ('PET_LOBO', 1, 'COOP_GAMES', null, 1),
  ('PET_COELHO', 1, 'MEMORIES', null, 4),
  ('PET_CORUJA', 1, 'GAMES', '{puzzle,point-and-click,visual-novel,strategy,real-time-strategy-rts,turn-based-strategy-tbs,tactical}', 2),
  ('PET_CORUJA', 2, 'STORIES', null, 1),
  ('PET_ROBO', 1, 'GAMES', '{simulator,shooter}', 2),
  ('PET_ROBO', 2, 'HOURS', null, 8),
  ('PET_MORCEGO', 1, 'GAMES', null, 2),
  ('PET_MORCEGO', 2, 'LONG_SESSIONS', null, 4),
  ('PET_CARANGUEJO', 1, 'GAMES', '{adventure}', 2),
  ('PET_CARANGUEJO', 2, 'MEMORIES', null, 4),
  ('PET_RAPOSA', 1, 'GAMES', '{role-playing-rpg}', 2),
  ('PET_RAPOSA', 2, 'HIGH_RATED', null, 1),
  ('PET_CAPIVARA', 1, 'GAMES', '{indie}', 2),
  ('PET_CAPIVARA', 2, 'DAYS', null, 10),
  ('PET_JABUTI', 1, 'HOURS', null, 25),
  ('PET_FENIX', 1, 'REPLAYS', null, 2),
  ('PET_FENIX', 2, 'GAMES', null, 4),
  ('PET_CORVO', 1, 'BACKLOG_GAMES', null, 4),
  ('PET_CORVO', 2, 'RETRO_GAMES', null, 1),
  ('PET_RAPTOR', 1, 'GAMES', '{shooter,fighting,hack-and-slash-beat-em-up}', 3),
  ('PET_RAPTOR', 2, 'SESSIONS', null, 20),
  ('PET_SABRE', 1, 'RETRO_GAMES', null, 3),
  ('PET_SABRE', 2, 'DECADES', null, 3),
  ('PET_PANTERA', 1, 'HIGH_RATED', null, 3),
  ('PET_PANTERA', 2, 'GAMES', null, 4),
  ('PET_URSO', 1, 'HOURS', null, 40),
  ('PET_URSO', 2, 'COOP_GAMES', null, 1),
  ('PET_ONCA', 1, 'GAMES', '{adventure}', 5),
  ('PET_ONCA', 2, 'COOP_GAMES', null, 2),
  ('PET_ONCA', 3, 'MEMORIES', null, 10),
  ('PET_CERVO', 1, 'GENRES', null, 6),
  ('PET_CERVO', 2, 'HIGH_RATED', null, 3),
  ('PET_CERVO', 3, 'DAYS', null, 30),
  ('PET_MAMUTE', 1, 'RETRO_GAMES', null, 4),
  ('PET_MAMUTE', 2, 'DECADES', null, 4),
  ('PET_MAMUTE', 3, 'HOURS', null, 40),
  ('PET_DRAGAO', 1, 'GAMES', '{role-playing-rpg}', 5),
  ('PET_DRAGAO', 2, 'LONG_GAMES', null, 2),
  ('PET_DRAGAO', 3, 'HOURS', null, 50),
  ('PET_PEGASO', 1, 'GAMES', null, 10),
  ('PET_PEGASO', 2, 'FULL_GAMES', null, 2),
  ('PET_PEGASO', 3, 'GENRES', null, 5),
  ('AURA_VENTO', 1, 'SESSIONS', null, 6),
  ('AURA_PETALAS', 1, 'MEMORIES', null, 5),
  ('AURA_VAGALUMES', 1, 'DAYS', null, 7),
  ('AURA_ONDAS', 1, 'GAMES', null, 2),
  ('AURA_ONDAS', 2, 'GENRES', null, 3),
  ('AURA_ENGRENAGENS', 1, 'GAMES', null, 2),
  ('AURA_ENGRENAGENS', 2, 'HOURS', null, 15),
  ('AURA_NEVOA', 1, 'BACKLOG_GAMES', null, 2),
  ('AURA_NEVOA', 2, 'LONG_SESSIONS', null, 3),
  ('AURA_PIXELS', 1, 'RETRO_GAMES', null, 2),
  ('AURA_DADOS', 1, 'GAMES', '{role-playing-rpg,strategy,real-time-strategy-rts,turn-based-strategy-tbs,tactical,card-and-board-game,quiz-trivia}', 2),
  ('AURA_DADOS', 2, 'SESSIONS', null, 8),
  ('AURA_CARTAS', 1, 'GAMES', '{card-and-board-game,quiz-trivia,puzzle,point-and-click,visual-novel,indie}', 2),
  ('AURA_CARTAS', 2, 'GENRES', null, 3),
  ('AURA_RUNAS', 1, 'GAMES', '{puzzle,point-and-click,visual-novel,role-playing-rpg}', 2),
  ('AURA_RUNAS', 2, 'STORIES', null, 2),
  ('AURA_CHAMAS', 1, 'GAMES', null, 4),
  ('AURA_CHAMAS', 2, 'HIGH_RATED', null, 1),
  ('AURA_CHAMAS', 3, 'LONG_SESSIONS', null, 5),
  ('AURA_RAIOS', 1, 'GAMES', '{fighting,hack-and-slash-beat-em-up,shooter}', 3),
  ('AURA_RAIOS', 2, 'HOURS', null, 20),
  ('AURA_ALMAS', 1, 'GAMES', null, 4),
  ('AURA_ALMAS', 2, 'REPLAYS', null, 1),
  ('AURA_ALMAS', 3, 'BACKLOG_GAMES', null, 3),
  ('AURA_CRISTAIS', 1, 'GAMES', null, 4),
  ('AURA_CRISTAIS', 2, 'DAYS', null, 20),
  ('AURA_BOREAL', 1, 'MEMORIES', null, 12),
  ('AURA_BOREAL', 2, 'GENRES', null, 4),
  ('AURA_LAMINAS', 1, 'GAMES', '{fighting,hack-and-slash-beat-em-up,role-playing-rpg}', 3),
  ('AURA_LAMINAS', 2, 'FULL_GAMES', null, 1),
  ('AURA_DOURADA', 1, 'GAMES', null, 8),
  ('AURA_DOURADA', 2, 'HIGH_RATED', null, 3),
  ('AURA_DOURADA', 3, 'FULL_GAMES', null, 1),
  ('AURA_CONSTELACAO', 1, 'GENRES', null, 6),
  ('AURA_CONSTELACAO', 2, 'DECADES', null, 3),
  ('AURA_CONSTELACAO', 3, 'MEMORIES', null, 10),
  ('AURA_GALAXIA', 1, 'GAMES', null, 8),
  ('AURA_GALAXIA', 2, 'PLATFORMS', null, 2),
  ('AURA_GALAXIA', 3, 'HOURS', null, 50),
  ('AURA_ECLIPSE', 1, 'GAMES', null, 6),
  ('AURA_ECLIPSE', 2, 'REPLAYS', null, 2),
  ('AURA_ECLIPSE', 3, 'LONG_SESSIONS', null, 12),
  ('STAND_TRONCO', 1, 'GAMES', null, 1),
  ('STAND_TRONCO', 2, 'MEMORIES', null, 3),
  ('STAND_TABULEIRO', 1, 'GAMES', '{strategy,real-time-strategy-rts,turn-based-strategy-tbs,tactical,card-and-board-game,quiz-trivia,puzzle,point-and-click,visual-novel}', 1),
  ('STAND_FLIPERAMA', 1, 'GAMES', null, 3),
  ('STAND_FLIPERAMA', 2, 'RETRO_GAMES', null, 1),
  ('STAND_DISCO', 1, 'FRANCHISE_GAMES', null, 2),
  ('STAND_DISCO', 2, 'HOURS', null, 8),
  ('STAND_GELO', 1, 'BACKLOG_GAMES', null, 3),
  ('STAND_ENGRENAGENS', 1, 'HOURS', null, 20),
  ('STAND_LAVA', 1, 'GAMES', null, 4),
  ('STAND_LAVA', 2, 'LONG_SESSIONS', null, 6),
  ('STAND_FOSSIL', 1, 'RETRO_GAMES', null, 2),
  ('STAND_FOSSIL', 2, 'DECADES', null, 4),
  ('STAND_DRAKKAR', 1, 'COOP_GAMES', null, 2),
  ('STAND_DRAKKAR', 2, 'SQUAD', null, 2),
  ('STAND_DRAKKAR', 3, 'HOURS', null, 15),
  ('STAND_TESOURO', 1, 'GAMES', null, 8),
  ('STAND_TESOURO', 2, 'BACKLOG_GAMES', null, 6),
  ('STAND_TESOURO', 3, 'PLATFORMS', null, 2),
  ('STAND_CASTELO', 1, 'GAMES', null, 8),
  ('STAND_CASTELO', 2, 'FRANCHISE_GAMES', null, 3),
  ('STAND_CASTELO', 3, 'FULL_GAMES', null, 2),
  ('STAND_SANTUARIO', 1, 'GENRES', null, 6),
  ('STAND_SANTUARIO', 2, 'STORIES', null, 5),
  ('STAND_SANTUARIO', 3, 'DAYS', null, 30)
) as p (key, ord, metric, genres, target)
join public.rewards r on r.key = p.key;

-- ---------------------------------------------------------------------------
-- 9. Presentes: Natal e Retrospectiva com itens novos, e as boas-vindas
-- ---------------------------------------------------------------------------

insert into public.events (key, series, name, starts_on, ends_on, needs, kind) values
  ('BOAS_VINDAS', 'BOAS_VINDAS', 'Boas-vindas', '2026-12-31', '9999-12-31', 0, 'WELCOME');

-- O Vira-lata Caramelo, que vinha com o primeiro jogo zerado, agora recebe quem chega.
update public.rewards set by_quests = false, event_series = 'BOAS_VINDAS', event_edition = 'BOAS_VINDAS' where key = 'PET_CARAMELO';
insert into public.rewards (key, type, name, asset_ref, event_series, event_edition, rarity, sort_order) values
  ('SKIN_ESTANDARTE', 'CHARACTER_SKIN', 'Porta-Estandarte', 'skin-estandarte', 'BOAS_VINDAS', 'BOAS_VINDAS', 'LEGENDARY', 548),
  ('PET_RENA_2026', 'CHARACTER_PET', 'Rena do Norte', 'mascote-rena', 'NATAL_2026', 'NATAL_2026', 'UNIQUE', 547),
  ('STAND_VILA_2026', 'CHARACTER_STAND', 'Vila de Neve', 'pedestal-vila', 'NATAL_2026', 'NATAL_2026', 'UNIQUE', 548);
insert into public.rewards (key, type, name, asset_ref, edition_year, edition_tier, rarity, sort_order) values
  ('SKIN_RETRO_2026', 'CHARACTER_SKIN', 'Guardião da Virada', 'skin-virada', 2026, 1, 'UNIQUE', 895),
  ('STAND_RETRO_2026', 'CHARACTER_STAND', 'Palco da Virada', 'pedestal-virada', 2026, 2, 'UNIQUE', 896),
  ('AURA_RETRO_2026', 'CHARACTER_AURA', 'Fogos da Virada', 'aura-fogos', 2026, 3, 'UNIQUE', 897);
update public.rewards set rarity = 'UNIQUE' where key in ('AURA_NATAL_2026', 'AURA_CRIANCAS_2027');
-- O presente recomeça hoje: dá até o fim da Retrospectiva para abrir de novo.
update public.events set ends_on = '2027-01-31' where key = 'NATAL_2026';

alter table public.rewards validate constraint rewards_unlock_rule;

-- ---------------------------------------------------------------------------
-- 10. Recomeço
-- ---------------------------------------------------------------------------

-- Cópia do que cada um tinha. O app não lê: serve para voltar atrás se for preciso e sai numa migration futura.
create table private.rewards_before_reset (
  user_id uuid not null references public.profiles (id) on delete cascade,
  reward_id uuid not null references public.rewards (id) on delete cascade,
  unlocked_at timestamptz not null,
  evidence jsonb,
  primary key (user_id, reward_id)
);
comment on table private.rewards_before_reset is 'Prêmios visuais de antes do recomeço de 31/12/2026 (ADR-125).';
revoke all on table private.rewards_before_reset from public, anon, authenticated;
alter table private.rewards_before_reset enable row level security;

create view private.reset_rewards as
select r.id from public.rewards r
where r.type in ('CHARACTER_SKIN', 'CHARACTER_AURA', 'CHARACTER_PET', 'CHARACTER_STAND', 'ROOM_DECOR', 'KEEPSAKE')
  or r.edition_year = 2026 or r.event_series = 'NATAL_2026';

insert into private.rewards_before_reset (user_id, reward_id, unlocked_at, evidence)
select ur.user_id, ur.reward_id, ur.unlocked_at, ur.evidence
from public.user_rewards ur where ur.reward_id in (select id from private.reset_rewards);

-- O que está em uso sai primeiro: ninguém fica com um prêmio que não tem mais.
update public.profiles set equipped_title_reward_id = null where equipped_title_reward_id in (select id from private.reset_rewards);
update public.profiles set equipped_border_reward_id = null where equipped_border_reward_id in (select id from private.reset_rewards);
delete from public.profile_banners where reward_id in (select id from private.reset_rewards);
update public.user_settings set room_decor_reward_id = null where room_decor_reward_id is not null;

-- user_rewards é só de acréscimo; o recomeço, pedido pelo dono, é a exceção.
alter table public.user_rewards disable trigger user_rewards_immutable;
delete from public.user_rewards where reward_id in (select id from private.reset_rewards);
alter table public.user_rewards enable trigger user_rewards_immutable;
delete from public.user_pets;
delete from public.pet_periods;
drop view private.reset_rewards;

-- Os personagens guardados voltam para as peças livres: sai o que era de skin, o mascote, o efeito, o estágio e o pedestal.
create function private.undress(p_look jsonb)
returns jsonb
language sql
stable
set search_path = ''
as $$
  with skins as (select substr(r.asset_ref, 6) as name from public.rewards r where r.type = 'CHARACTER_SKIN'),
  gone as (
    -- a parte, o que entra no lugar e o nome dela nas cores
    select p.slot, p.instead, p.paint
    from (values
      ('outfit', '"guardiao"'::jsonb, 'roupa'), ('legs', 'null', 'calca'), ('feet', 'null', 'pes'), ('gloves', 'null', 'luvas'),
      ('hat', 'null', 'chapeu'), ('left', '"traje"', 'esq'), ('right', '"traje"', 'dir')
    ) as p (slot, instead, paint)
    where p_look ->> p.slot in (select s.name from skins s)
        and not (p.slot in ('left', 'right') and p_look ->> p.slot in ('cristal', 'lanterna'))
      or (p.slot in ('left', 'right') and p_look ->> p.slot = 'abobora')
    union all
    select p.slot, 'null'::jsonb, p.paint
    from (values ('pet', 'mascote'), ('gear', 'arreio'), ('aura', '-'), ('stage', '-'), ('stand', '-')) as p (slot, paint)
    where p_look ->> p.slot is not null
  )
  select (p_look - 'petLevel' - 'ride')
    || coalesce((select jsonb_object_agg(g.slot, g.instead) from gone g), '{}'::jsonb)
    || case when jsonb_typeof(p_look -> 'paints') = 'object' then jsonb_build_object('paints', coalesce((
         select jsonb_object_agg(e.key, e.value) from jsonb_each(p_look -> 'paints') e
         where split_part(e.key, '.', 1) not in (select g.paint from gone g)
       ), '{}'::jsonb)) else '{}'::jsonb end;
$$;
update public.user_settings set character_look = private.undress(character_look)
where character_look is not null and character_look <> private.undress(character_look);
update public.companions set character_look = private.undress(character_look)
where character_look is not null and character_look <> private.undress(character_look);
update public.character_versions set look = private.undress(look) where look <> private.undress(look);
drop function private.undress(jsonb);
