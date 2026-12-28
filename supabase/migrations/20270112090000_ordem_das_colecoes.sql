-- ADR-112 — As coleções do guarda-roupa viram uma sequência (Rara, Épica, Lendária) e cada recompensa de
-- missão guarda o retrato das missões que a deram.
--
-- A trava está no resgate (`claim_skin_at`), não só na tela. Quem já tem uma skin continua com ela, mesmo
-- sem a anterior. O retrato fica em `user_rewards.evidence` e não muda se as missões mudarem depois.

-- ---------------------------------------------------------------------------
-- 1. O que conta para cada missão, item por item (base do valor e da data)
-- ---------------------------------------------------------------------------

-- Uma linha por fato que conta. `item` é o que se conta sem repetir (jogo, gênero, década, momento…);
-- `at` é quando o fato entrou aqui; `seconds` só vale para HOURS. Mesmas regras de antes (doc 18, regra 39).
create function private.quest_items(p_user_id uuid, p_metric text, p_genres text[], p_from date, p_to date)
returns table (item text, at timestamptz, seconds integer)
language sql
stable
security definer
set search_path = ''
as $$
  with c as (
    select k.id, k.user_game_id, ug.game_id, k.mode, k.created_at, coalesce(k.rating, ug.rating) as rating
    from public.game_completions k
    join public.user_games ug on ug.id = k.user_game_id and ug.deleted_at is null
    where p_metric in ('GAMES', 'COOP_GAMES', 'GENRES', 'HIGH_RATED', 'REPLAYS', 'DECADES')
      and k.user_id = p_user_id and k.deleted_at is null
      and (p_from is null
        or (k.origin <> 'IMPORT' and private.fits_period(k.completed_on, k.date_precision, p_from, p_to)))
  )
  select c.user_game_id::text, c.created_at, null::integer from c
  where p_metric = 'GAMES' and (p_genres is null or exists (
    select 1 from public.game_genres gg join public.genres g on g.id = gg.genre_id
    where gg.game_id = c.game_id and g.slug = any (p_genres)))
  union all
  select c.user_game_id::text, c.created_at, null from c where p_metric = 'COOP_GAMES' and c.mode <> 'SOLO'
  union all
  select gg.genre_id::text, c.created_at, null
  from c join public.game_genres gg on gg.game_id = c.game_id where p_metric = 'GENRES'
  union all
  select c.user_game_id::text, c.created_at, null from c where p_metric = 'HIGH_RATED' and c.rating >= 9
  union all
  -- Rejogar = concluir de novo um jogo que já tinha outra conclusão registrada antes (ADR-050).
  select c.user_game_id::text, c.created_at, null from c
  where p_metric = 'REPLAYS' and exists (
    select 1 from public.game_completions o
    where o.user_game_id = c.user_game_id and o.deleted_at is null and o.id <> c.id
      and (o.created_at, o.id) < (c.created_at, c.id))
  union all
  select (extract(year from g.first_release_on)::int / 10)::text, c.created_at, null
  from c join public.games g on g.id = c.game_id
  where p_metric = 'DECADES' and g.first_release_on is not null
  union all
  select m.id::text, m.created_at, null from public.game_moments m
  join public.user_games ug on ug.id = m.user_game_id and ug.deleted_at is null
  where p_metric = 'MEMORIES' and m.user_id = p_user_id and m.deleted_at is null
    and (p_from is null
      or (m.origin <> 'IMPORT' and private.fits_period(m.occurred_on, m.date_precision, p_from, p_to)))
  union all
  select k.id::text, k.created_at, null from public.captures k
  join public.user_games ug on ug.id = k.user_game_id and ug.deleted_at is null
  where p_metric = 'MEMORIES' and k.user_id = p_user_id and k.deleted_at is null
    and (p_from is null
      or (k.origin <> 'IMPORT' and private.fits_period(k.taken_on, k.date_precision, p_from, p_to)))
  union all
  -- Como no XP, sessão curta demais (menos de 15 min) não conta como sessão.
  select s.id::text, s.created_at, s.duration_seconds from public.game_sessions s
  join public.user_games ug on ug.id = s.user_game_id and ug.deleted_at is null
  where p_metric in ('SESSIONS', 'HOURS') and s.user_id = p_user_id and s.deleted_at is null
    and (p_metric = 'HOURS' or s.duration_seconds >= 900)
    and (p_from is null or (s.origin <> 'IMPORT' and s.local_date between p_from and p_to));
$$;

create or replace function private.quest_value(
  p_user_id uuid, p_metric text, p_genres text[], p_from date, p_to date
)
returns integer
language sql
stable
security definer
set search_path = ''
as $$
  select (case when p_metric = 'HOURS' then floor(coalesce(sum(i.seconds), 0) / 3600.0)
               else count(distinct i.item) end)::integer
  from private.quest_items(p_user_id, p_metric, p_genres, p_from, p_to) i;
$$;

-- O dia (no fuso da pessoa) em que a meta foi alcançada, pela ordem em que os fatos entraram aqui.
create function private.quest_reached(
  p_user_id uuid, p_metric text, p_genres text[], p_from date, p_to date, p_target integer
)
returns date
language sql
stable
security definer
set search_path = ''
as $$
  with first_seen as (
    select i.item, min(i.at) as at, max(i.seconds) as seconds
    from private.quest_items(p_user_id, p_metric, p_genres, p_from, p_to) i group by i.item
  ),
  running as (
    select f.at, case when p_metric = 'HOURS' then sum(f.seconds) over w / 3600.0
                      else row_number() over w end as total
    from first_seen f window w as (order by f.at, f.item)
  )
  select private.user_local_date(p_user_id, min(r.at)) from running r where r.total >= p_target;
$$;

-- ---------------------------------------------------------------------------
-- 2. O retrato no resgate
-- ---------------------------------------------------------------------------

create function private.quest_snapshot(p_user_id uuid, p_reward public.rewards, p_today date)
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select jsonb_build_object('quests', coalesce(jsonb_agg(jsonb_build_object(
      'key', q.key, 'metric', q.metric, 'genres', q.genres, 'target', q.target, 'done', true,
      'value', greatest(q.target, private.quest_value(p_user_id, q.metric, q.genres, p_reward.quest_from, p_today)),
      'reached_on', private.quest_reached(p_user_id, q.metric, q.genres, p_reward.quest_from, p_today, q.target)
    ) order by q.sort_order), '[]'::jsonb))
  from public.quests q where q.reward_id = p_reward.id;
$$;

comment on column public.user_rewards.evidence is
  'Como a recompensa foi ganha: o retrato da jornada (KEEPSAKE) ou as missões cumpridas (`quests`, ADR-112). Só o dono lê. Não é recalculado.';

-- Quem já resgatou: as missões daquele momento ainda são as de agora, então o retrato sai antes de mudá-las.
-- `user_rewards` é imutável por trigger; só este preenchimento, dentro da migration, passa.
alter table public.user_rewards disable trigger user_rewards_immutable;
update public.user_rewards ur
set evidence = private.quest_snapshot(ur.user_id, r, private.user_local_date(ur.user_id, ur.unlocked_at))
from public.rewards r
where r.id = ur.reward_id and r.by_quests and ur.evidence is null;
alter table public.user_rewards enable trigger user_rewards_immutable;

-- ---------------------------------------------------------------------------
-- 3. Rara, Épica, Lendária
-- ---------------------------------------------------------------------------

alter table public.rewards add column requires_reward_id uuid references public.rewards (id) on delete restrict;
alter table public.rewards add constraint rewards_requires_other check (requires_reward_id <> id);
create index rewards_requires_idx on public.rewards (requires_reward_id);
comment on column public.rewards.requires_reward_id is
  'Só pode ser resgatada por quem já resgatou esta outra (ADR-112).';

with steps as (
  select r.id, lag(r.id) over w as previous, row_number() over w as step
  from public.rewards r where r.collection is not null
  window w as (partition by r.collection order by r.sort_order)
)
update public.rewards r
set requires_reward_id = s.previous,
    rarity = case s.step when 1 then 'RARE' when 2 then 'EPIC' else 'LEGENDARY' end
from steps s where s.id = r.id;

-- As épicas pedem mais que as raras. Como elas, contam a história toda.
update public.quests q set target = v.target
from (values
  ('NAVEGADOR_1', 6), ('FANTASMA_1', 7), ('TAMBOR_1', 7), ('RONIN_1', 7), ('CARTOGRAFO_1', 8), ('AURORA_1', 6)
) as v (key, target)
where q.key = v.key;

insert into public.quests (key, reward_id, metric, genres, target, sort_order)
select v.key, r.id, v.metric, null, v.target, 2
from (values
  ('NAVEGADOR_2', 'SKIN_NAVEGADOR', 'GAMES', 15),
  ('FANTASMA_2', 'SKIN_FANTASMA', 'HIGH_RATED', 5),
  ('TAMBOR_2', 'SKIN_TAMBOR', 'SESSIONS', 10),
  ('RONIN_2', 'SKIN_RONIN', 'DECADES', 3),
  ('CARTOGRAFO_2', 'SKIN_CARTOGRAFO', 'HOURS', 20),
  ('AURORA_2', 'SKIN_AURORA', 'MEMORIES', 5)
) as v (key, reward_key, metric, target)
join public.rewards r on r.key = v.reward_key;

-- ---------------------------------------------------------------------------
-- 4. Resgate e guarda-roupa
-- ---------------------------------------------------------------------------

create or replace function private.claim_skin_at(p_user_id uuid, p_reward_id uuid, p_today date)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_reward public.rewards;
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
  if exists (
    select 1 from jsonb_array_elements(private.reward_quests(p_user_id, v_reward, p_today)) q
    where not (q ->> 'done')::boolean
  ) or not exists (select 1 from public.quests q where q.reward_id = p_reward_id) then
    raise exception 'ainda faltam etapas desta missão' using errcode = '42501';
  end if;
  insert into public.user_rewards (user_id, reward_id, evidence)
  values (p_user_id, p_reward_id, private.quest_snapshot(p_user_id, v_reward, p_today))
  on conflict (user_id, reward_id) do nothing;
end;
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
  insert into public.user_rewards (user_id, reward_id, evidence)
  values (p_user_id, p_reward_id, jsonb_build_object('quests', (
    select coalesce(jsonb_agg(m || jsonb_build_object('reached_on', private.quest_reached(
        p_user_id, m ->> 'metric', null, v_event.starts_on, v_event.ends_on, (m ->> 'target')::int))), '[]'::jsonb)
    from jsonb_array_elements(v_state -> 'quests') m where (m ->> 'done')::boolean
  )));
end;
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
        'unlock_level', r.unlock_level, 'rarity', r.rarity, 'legendary', r.quest_from is not null,
        'event_series', r.event_series, 'unique', r.event_edition is not null,
        'unlocked_at', ur.unlocked_at, 'collection', r.collection,
        -- Jogos zerados depois de ganhar a lendária: abrem os estágios dela.
        'finished', case when r.collection is not null and r.quest_from is not null and ur.id is not null
          then private.finished_since(p_user_id, ur.unlocked_at) end,
        -- Ganha: as missões que a deram, como ficaram no resgate. Por ganhar: o progresso de agora.
        'quests', case when ur.id is not null then coalesce(ur.evidence -> 'quests', '[]'::jsonb)
          when r.by_quests then private.reward_quests(p_user_id, r, p_today) else '[]'::jsonb end,
        'requires', r.requires_reward_id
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
        'unique', r.event_edition is not null, 'unlocked_at', ur.unlocked_at,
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
          then private.reward_quests(p_user_id, r, p_today) else coalesce(ur.evidence -> 'quests', '[]'::jsonb) end
      ) order by r.sort_order)
      from public.rewards r
      left join public.user_rewards ur on ur.reward_id = r.id and ur.user_id = p_user_id
      where r.type in ('CHARACTER_PET', 'CHARACTER_AURA') and r.by_quests
    ), '[]'::jsonb),
    -- O gênero do último jogo zerado dá a cor da nuvem do Feiticeiro das Tempestades.
    'last_genre', private.last_genre(p_user_id),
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

revoke all on function
  private.quest_items(uuid, text, text[], date, date),
  private.quest_reached(uuid, text, text[], date, date, integer),
  private.quest_snapshot(uuid, public.rewards, date)
from public, anon, authenticated;
grant execute on function
  private.quest_items(uuid, text, text[], date, date),
  private.quest_reached(uuid, text, text[], date, date, integer),
  private.quest_snapshot(uuid, public.rewards, date)
to service_role;
