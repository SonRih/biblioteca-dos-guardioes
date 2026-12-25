-- Fase 15.3 (ADR-094): guarda-roupa — skins completas por nível marcante, por missão e por evento.
--
-- - Skin = recompensa CHARACTER_SKIN; asset_ref `skin-<nome>` libera a roupa e o chapéu `<nome>` no
--   personagem (ADR-092). O que já era livre continua livre.
-- - Nível: 10, 20, 30 e 50, pela mesma private.unlock_rewards dos títulos.
-- - Missão: etapas em `quests`. As de gênero contam a história toda (o passado conta, ADR-073); as
--   lendárias contam só o que aconteceu a partir de `quest_from` e não veio de importação.
-- - Evento: `events` tem as datas; quem cumpre `needs` missões dentro delas, com registros feitos por
--   ela, abre o baú e escolhe UM prêmio. O evento volta em outro ano (mesma `series`) e dá outra
--   escolha.
-- - O servidor decide tudo; o cliente só pede. Sem XP, sorteio, moeda ou loja (ADR-028).

-- ---------------------------------------------------------------------------
-- Catálogo
-- ---------------------------------------------------------------------------

create table public.events (
  key text primary key,
  series text not null,
  name text not null,
  starts_on date not null,
  ends_on date not null,
  needs smallint not null,
  created_at timestamptz not null default now(),
  constraint events_key check (key ~ '^[A-Z][A-Z0-9_]{1,40}$'),
  constraint events_series check (series ~ '^[A-Z][A-Z_]{1,30}$'),
  constraint events_name check (char_length(name) between 1 and 60),
  constraint events_period check (ends_on >= starts_on and ends_on - starts_on <= 60),
  constraint events_needs check (needs between 1 and 6)
);
comment on table public.events is
  'Eventos com data (ADR-094). `series` junta as edições do mesmo evento, que dividem missões e prêmios.';
create index events_series_idx on public.events (series, starts_on);

alter table public.rewards add column by_quests boolean not null default false;
alter table public.rewards add column quest_from date;
alter table public.rewards add column event_series text;

comment on column public.rewards.by_quests is 'Ganha cumprindo todas as etapas em quests (ADR-094).';
comment on column public.rewards.quest_from is
  'Missão que só conta o que aconteceu desta data em diante e não foi importado; nulo = a história toda.';
comment on column public.rewards.event_series is 'Prêmio do baú de um evento (ADR-094).';

alter table public.rewards drop constraint rewards_unlock_rule;
alter table public.rewards add constraint rewards_unlock_rule check (
  num_nonnulls(unlock_level, unlock_achievement_id, edition_year, event_series)
    + case when by_quests then 1 else 0 end = 1
  and (unlock_achievement_id is null) = (unlock_tier is null)
  and (quest_from is null or by_quests)
);
alter table public.rewards add constraint rewards_skin_asset check (
  type <> 'CHARACTER_SKIN' or (asset_ref is not null and asset_ref ~ '^skin-[a-z]{2,20}$')
);
create unique index rewards_skin_asset_idx on public.rewards (asset_ref) where type = 'CHARACTER_SKIN';
create index rewards_event_series_idx on public.rewards (event_series) where event_series is not null;

create table public.quests (
  key text primary key,
  reward_id uuid references public.rewards (id) on delete cascade,
  event_series text,
  metric text not null,
  genres text[],
  target integer not null,
  sort_order smallint not null,
  created_at timestamptz not null default now(),
  constraint quests_key check (key ~ '^[A-Z][A-Z0-9_]{1,40}$'),
  constraint quests_owner check (num_nonnulls(reward_id, event_series) = 1),
  constraint quests_metric check (
    metric in ('GAMES', 'COOP_GAMES', 'GENRES', 'HIGH_RATED', 'REPLAYS', 'DECADES', 'MEMORIES', 'SESSIONS', 'HOURS')
  ),
  constraint quests_genres check (genres is null or metric = 'GAMES'),
  constraint quests_target check (target between 1 and 10000)
);
comment on table public.quests is
  'Etapas de missão (ADR-094): de uma recompensa ou de uma série de eventos. O que cada métrica conta: doc 18, regra 39.';
create index quests_reward_id_idx on public.quests (reward_id);
create index quests_event_series_idx on public.quests (event_series);

insert into public.rewards (key, type, name, asset_ref, unlock_level, sort_order) values
  ('SKIN_ARCADE', 'CHARACTER_SKIN', 'Rei do Fliperama', 'skin-arcade', 10, 500),
  ('SKIN_NEON', 'CHARACTER_SKIN', 'Piloto Neon', 'skin-neon', 20, 501),
  ('SKIN_CRISTAL', 'CHARACTER_SKIN', 'Guardião de Cristal', 'skin-cristal', 30, 502),
  ('SKIN_DRAGAO', 'CHARACTER_SKIN', 'Cavaleiro Dragão', 'skin-dragao', 50, 503);
insert into public.rewards (key, type, name, asset_ref, by_quests, quest_from, sort_order) values
  ('SKIN_CACADOR', 'CHARACTER_SKIN', 'Caçador de Feras', 'skin-cacador', true, null, 510),
  ('SKIN_DETETIVE', 'CHARACTER_SKIN', 'Detetive da Névoa', 'skin-detetive', true, null, 511),
  ('SKIN_CYBER', 'CHARACTER_SKIN', 'Mercenário Cromado', 'skin-cyber', true, null, 512),
  ('SKIN_SOLAR', 'CHARACTER_SKIN', 'Guardião Solar', 'skin-solar', true, '2026-12-26', 520),
  ('SKIN_TEMPO', 'CHARACTER_SKIN', 'Viajante do Tempo', 'skin-tempo', true, '2026-12-26', 521);
insert into public.rewards (key, type, name, asset_ref, event_series, sort_order) values
  ('SKIN_LANTERNAS', 'CHARACTER_SKIN', 'Mestre das Lanternas', 'skin-lanternas', 'ANO_NOVO_CHINES', 530),
  ('BANNER_LANTERNAS', 'PROFILE_BANNER', 'Banner Noite das Lanternas', 'banner-lanternas', 'ANO_NOVO_CHINES', 531),
  ('BORDER_LANTERNAS', 'AVATAR_BORDER', 'Moldura Lanternas', 'border-lanternas', 'ANO_NOVO_CHINES', 532);

insert into public.events (key, series, name, starts_on, ends_on, needs) values
  ('LANTERNAS_2027', 'ANO_NOVO_CHINES', 'Ano Novo Chinês 2027', '2027-02-06', '2027-02-21', 2);

insert into public.quests (key, reward_id, metric, genres, target, sort_order)
select q.key, r.id, q.metric, q.genres, q.target, q.ord
from (values
  ('CACADOR_RPG', 'SKIN_CACADOR', 'GAMES', array['role-playing-rpg'], 5, 1),
  ('DETETIVE_ENIGMAS', 'SKIN_DETETIVE', 'GAMES', array['puzzle', 'point-and-click', 'visual-novel'], 5, 1),
  ('CYBER_TIRO', 'SKIN_CYBER', 'GAMES', array['shooter'], 5, 1),
  ('SOLAR_JOGOS', 'SKIN_SOLAR', 'GAMES', null, 12, 1),
  ('SOLAR_COOP', 'SKIN_SOLAR', 'COOP_GAMES', null, 3, 2),
  ('SOLAR_GENEROS', 'SKIN_SOLAR', 'GENRES', null, 6, 3),
  ('SOLAR_NOTA', 'SKIN_SOLAR', 'HIGH_RATED', null, 1, 4),
  ('TEMPO_REPLAYS', 'SKIN_TEMPO', 'REPLAYS', null, 2, 1),
  ('TEMPO_DECADAS', 'SKIN_TEMPO', 'DECADES', null, 3, 2),
  ('TEMPO_MEMORIAS', 'SKIN_TEMPO', 'MEMORIES', null, 15, 3),
  ('TEMPO_HORAS', 'SKIN_TEMPO', 'HOURS', null, 100, 4)
) as q (key, reward_key, metric, genres, target, ord)
join public.rewards r on r.key = q.reward_key;
insert into public.quests (key, event_series, metric, target, sort_order) values
  ('LANTERNAS_SESSOES', 'ANO_NOVO_CHINES', 'SESSIONS', 5, 1),
  ('LANTERNAS_ZERAR', 'ANO_NOVO_CHINES', 'GAMES', 1, 2),
  ('LANTERNAS_MEMORIAS', 'ANO_NOVO_CHINES', 'MEMORIES', 3, 3);

alter table public.events enable row level security;
alter table public.quests enable row level security;
revoke all on table public.events, public.quests from anon, authenticated;
grant select on table public.events, public.quests to authenticated;
create policy events_select on public.events for select to authenticated using (true);
create policy quests_select on public.quests for select to authenticated using (true);

-- ---------------------------------------------------------------------------
-- Progresso das missões
-- ---------------------------------------------------------------------------

-- p_from nulo: a história toda, com importados. Com p_from: só o que aconteceu de p_from a p_to e não
-- veio de importação.
create function private.quest_value(
  p_user_id uuid, p_metric text, p_genres text[], p_from date, p_to date
)
returns integer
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
  select (case p_metric
    when 'GAMES' then (
      select count(distinct c.user_game_id) from c
      where p_genres is null or exists (
        select 1 from public.game_genres gg join public.genres g on g.id = gg.genre_id
        where gg.game_id = c.game_id and g.slug = any (p_genres)
      ))
    when 'COOP_GAMES' then (select count(distinct c.user_game_id) from c where c.mode <> 'SOLO')
    when 'GENRES' then (
      select count(distinct gg.genre_id) from c join public.game_genres gg on gg.game_id = c.game_id)
    when 'HIGH_RATED' then (select count(distinct c.user_game_id) from c where c.rating >= 9)
    -- Rejogar = concluir de novo um jogo que já tinha outra conclusão registrada antes (ADR-050).
    when 'REPLAYS' then (
      select count(distinct c.user_game_id) from c
      where exists (
        select 1 from public.game_completions o
        where o.user_game_id = c.user_game_id and o.deleted_at is null and o.id <> c.id
          and (o.created_at, o.id) < (c.created_at, c.id)
      ))
    when 'DECADES' then (
      select count(distinct extract(year from g.first_release_on)::int / 10)
      from c join public.games g on g.id = c.game_id where g.first_release_on is not null)
    when 'MEMORIES' then (
      (select count(*) from public.game_moments m
        join public.user_games ug on ug.id = m.user_game_id and ug.deleted_at is null
        where m.user_id = p_user_id and m.deleted_at is null
          and (p_from is null
            or (m.origin <> 'IMPORT' and private.fits_period(m.occurred_on, m.date_precision, p_from, p_to))))
      + (select count(*) from public.captures k
        join public.user_games ug on ug.id = k.user_game_id and ug.deleted_at is null
        where k.user_id = p_user_id and k.deleted_at is null
          and (p_from is null
            or (k.origin <> 'IMPORT' and private.fits_period(k.taken_on, k.date_precision, p_from, p_to)))))
    -- Como no XP, sessão curta demais (menos de 15 min) não conta.
    when 'SESSIONS' then (
      select count(*) from public.game_sessions s
      join public.user_games ug on ug.id = s.user_game_id and ug.deleted_at is null
      where s.user_id = p_user_id and s.deleted_at is null and s.duration_seconds >= 900
        and (p_from is null or (s.origin <> 'IMPORT' and s.local_date between p_from and p_to)))
    when 'HOURS' then (
      select floor(coalesce(sum(s.duration_seconds), 0) / 3600.0)::bigint from public.game_sessions s
      join public.user_games ug on ug.id = s.user_game_id and ug.deleted_at is null
      where s.user_id = p_user_id and s.deleted_at is null
        and (p_from is null or (s.origin <> 'IMPORT' and s.local_date between p_from and p_to)))
  end)::integer;
$$;

create function private.reward_quests(p_user_id uuid, p_reward public.rewards, p_today date)
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce(jsonb_agg(jsonb_build_object('key', q.key, 'metric', q.metric, 'genres', q.genres,
      'value', v.value, 'target', q.target, 'done', v.value >= q.target) order by q.sort_order), '[]'::jsonb)
  from public.quests q
  cross join lateral (
    select private.quest_value(p_user_id, q.metric, q.genres, p_reward.quest_from, p_today) as value
  ) v
  where q.reward_id = p_reward.id;
$$;

-- Um evento para a pessoa: missões, se o baú está pronto e o que ela já escolheu nesta edição.
create function private.event_state(p_user_id uuid, p_event public.events, p_today date)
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
  picked as (
    select r.id
    from public.user_rewards ur join public.rewards r on r.id = ur.reward_id
    where ur.user_id = p_user_id and r.event_series = p_event.series
      and private.user_local_date(p_user_id, ur.unlocked_at) between p_event.starts_on and p_event.ends_on
    limit 1
  )
  select jsonb_build_object(
    'key', p_event.key,
    'series', p_event.series,
    'name', p_event.name,
    'starts_on', p_event.starts_on,
    'ends_on', p_event.ends_on,
    'open', p_today between p_event.starts_on and p_event.ends_on,
    'needs', p_event.needs,
    'done', (select count(*) from m where m.value >= m.target),
    'picked', (select p.id from picked p),
    'quests', coalesce((
      select jsonb_agg(jsonb_build_object('key', m.key, 'metric', m.metric, 'genres', null,
        'value', m.value, 'target', m.target, 'done', m.value >= m.target) order by m.sort_order) from m
    ), '[]'::jsonb),
    'prizes', coalesce((
      select jsonb_agg(jsonb_build_object('id', r.id, 'type', r.type, 'name', r.name,
        'asset_ref', r.asset_ref, 'owned', ur.id is not null) order by r.sort_order)
      from public.rewards r
      left join public.user_rewards ur on ur.reward_id = r.id and ur.user_id = p_user_id
      where r.event_series = p_event.series
    ), '[]'::jsonb)
  );
$$;

create function private.wardrobe_at(p_user_id uuid, p_today date)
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
        'event_series', r.event_series, 'unlocked_at', ur.unlocked_at,
        'quests', case when r.by_quests and ur.id is null
          then private.reward_quests(p_user_id, r, p_today) else '[]'::jsonb end
      ) order by r.sort_order)
      from public.rewards r
      left join public.user_rewards ur on ur.reward_id = r.id and ur.user_id = p_user_id
      where r.type = 'CHARACTER_SKIN'
    ), '[]'::jsonb),
    -- O evento de agora ou o próximo dos próximos três meses.
    'event', (
      select private.event_state(p_user_id, e, p_today)
      from public.events e
      where e.ends_on >= p_today and e.starts_on <= p_today + 90
      order by e.starts_on limit 1
    )
  );
$$;

create function public.my_wardrobe()
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_uid uuid := private.require_uid();
begin
  return private.wardrobe_at(v_uid, private.user_local_date(v_uid, now()));
end;
$$;

-- ---------------------------------------------------------------------------
-- Resgatar
-- ---------------------------------------------------------------------------

create function private.claim_skin_at(p_user_id uuid, p_reward_id uuid, p_today date)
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
  if exists (
    select 1 from jsonb_array_elements(private.reward_quests(p_user_id, v_reward, p_today)) q
    where not (q ->> 'done')::boolean
  ) or not exists (select 1 from public.quests q where q.reward_id = p_reward_id) then
    raise exception 'ainda faltam etapas desta missão' using errcode = '42501';
  end if;
  insert into public.user_rewards (user_id, reward_id) values (p_user_id, p_reward_id)
  on conflict (user_id, reward_id) do nothing;
end;
$$;

create function public.claim_skin(p_reward_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := private.require_uid();
begin
  perform private.claim_skin_at(v_uid, p_reward_id, private.user_local_date(v_uid, now()));
end;
$$;

create function private.claim_event_prize_at(p_user_id uuid, p_event_key text, p_reward_id uuid, p_today date)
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
    select 1 from public.rewards r where r.id = p_reward_id and r.event_series = v_event.series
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

create function public.claim_event_prize(p_event_key text, p_reward_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := private.require_uid();
begin
  perform private.claim_event_prize_at(v_uid, p_event_key, p_reward_id, private.user_local_date(v_uid, now()));
end;
$$;

-- ---------------------------------------------------------------------------
-- O personagem só veste a skin que o dono ganhou (o dele e o dos companheiros).
-- ---------------------------------------------------------------------------

create function private.look_allowed(p_user_id uuid, p_look jsonb)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select not exists (
    select 1 from public.rewards r
    where r.type = 'CHARACTER_SKIN'
      and r.asset_ref in ('skin-' || (p_look ->> 'outfit'), 'skin-' || (p_look ->> 'hat'))
      and not exists (
        select 1 from public.user_rewards ur where ur.user_id = p_user_id and ur.reward_id = r.id
      )
  );
$$;

create or replace function public.set_character(p_companion_id uuid default null, p_look jsonb default null)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := private.require_uid();
begin
  if not private.character_look_ok(p_look) then
    raise exception 'personagem inválido' using errcode = '22023';
  end if;
  if not private.look_allowed(v_uid, p_look) then
    raise exception 'esta skin ainda não foi conquistada' using errcode = '42501';
  end if;
  if p_companion_id is null then
    update public.user_settings set character_look = p_look where user_id = v_uid;
  else
    update public.companions set character_look = p_look
    where id = p_companion_id and user_id = v_uid and deleted_at is null;
  end if;
  if not found then
    raise exception 'personagem não encontrado' using errcode = 'P0002';
  end if;
end;
$$;

-- Títulos, molduras e banners: as skins ficam no guarda-roupa, e o prêmio de evento só aparece para
-- quem ganhou (como o da Retrospectiva).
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
    and r.type <> 'CHARACTER_SKIN'
    and (r.unlock_achievement_id is null or a.active)
    and ((r.edition_year is null and r.event_series is null) or ur.id is not null);
$$;

-- ---------------------------------------------------------------------------
-- Grants e quem já passou dos níveis
-- ---------------------------------------------------------------------------

revoke all on function
  private.quest_value(uuid, text, text[], date, date),
  private.reward_quests(uuid, public.rewards, date),
  private.event_state(uuid, public.events, date),
  private.wardrobe_at(uuid, date),
  private.claim_skin_at(uuid, uuid, date),
  private.claim_event_prize_at(uuid, text, uuid, date),
  private.look_allowed(uuid, jsonb)
from public;
grant execute on function
  private.quest_value(uuid, text, text[], date, date),
  private.reward_quests(uuid, public.rewards, date),
  private.event_state(uuid, public.events, date),
  private.wardrobe_at(uuid, date),
  private.claim_skin_at(uuid, uuid, date),
  private.claim_event_prize_at(uuid, text, uuid, date),
  private.look_allowed(uuid, jsonb)
to service_role;
revoke all on function public.my_wardrobe(), public.claim_skin(uuid), public.claim_event_prize(text, uuid)
  from public, anon;
grant execute on function public.my_wardrobe(), public.claim_skin(uuid), public.claim_event_prize(text, uuid)
  to authenticated, service_role;

select private.unlock_rewards(p.id) from public.profiles p;
