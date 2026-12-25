-- Fase 15.1 (ADR-091, emenda à ADR-087): o presente do ano vira um baú.
--
-- - O QUE vem no baú depende do estilo de jogador do ano (mesma regra 36 do doc 18, agora também no
--   servidor): título, moldura e banner próprios de cada estilo.
-- - QUANTO vem depende das metas do ano (oito, transparentes): quatro de jogar e quatro de registrar.
--   Baú 1 (madeira) 1 prêmio; 2 (prata) 2; 3 (ouro) 3; 4 (lendário) os 3 + o kit Eclipse.
-- - Dá para abrir de novo até 31/01: quem cumpre mais metas leva só o que falta. O estilo fica o da
--   primeira abertura (derivado do que a pessoa já ganhou), então ninguém junta os cinco.
-- - Quem já tinha resgatado o kit Eclipse de 2026 fica com ele (user_rewards nunca é revogado) e
--   também abre o baú.
-- - O cliente continua só pedindo "abrir"; estilo, metas, tamanho e itens são do servidor. Sem XP,
--   moeda ou loja (ADR-028).

alter table public.rewards add column edition_style text;
alter table public.rewards add column edition_tier smallint;

-- Kit Eclipse: passa a ser a parte lendária.
update public.rewards set edition_tier = 4 where edition_year = 2026;

insert into public.rewards (key, type, name, asset_ref, edition_year, edition_style, edition_tier, sort_order) values
  ('TITLE_RETRO_2026_EXPLORADOR', 'TITLE', 'Explorador de 2026', null, 2026, 'EXPLORADOR', 1, 880),
  ('BORDER_RETRO_2026_EXPLORADOR', 'AVATAR_BORDER', 'Moldura Rosa dos Ventos 2026', 'border-2026-explorador', 2026, 'EXPLORADOR', 2, 881),
  ('BANNER_RETRO_2026_EXPLORADOR', 'PROFILE_BANNER', 'Banner Ilhas do Céu 2026', 'banner-2026-explorador', 2026, 'EXPLORADOR', 3, 882),
  ('TITLE_RETRO_2026_ESPECIALISTA', 'TITLE', 'Especialista de 2026', null, 2026, 'ESPECIALISTA', 1, 883),
  ('BORDER_RETRO_2026_ESPECIALISTA', 'AVATAR_BORDER', 'Moldura Mostrador Solar 2026', 'border-2026-especialista', 2026, 'ESPECIALISTA', 2, 884),
  ('BANNER_RETRO_2026_ESPECIALISTA', 'PROFILE_BANNER', 'Banner Grande Ampulheta 2026', 'banner-2026-especialista', 2026, 'ESPECIALISTA', 3, 885),
  ('TITLE_RETRO_2026_CONQUISTADOR', 'TITLE', 'Conquistador de 2026', null, 2026, 'CONQUISTADOR', 1, 886),
  ('BORDER_RETRO_2026_CONQUISTADOR', 'AVATAR_BORDER', 'Moldura Louros 2026', 'border-2026-conquistador', 2026, 'CONQUISTADOR', 2, 887),
  ('BANNER_RETRO_2026_CONQUISTADOR', 'PROFILE_BANNER', 'Banner Monte dos Campeões 2026', 'banner-2026-conquistador', 2026, 'CONQUISTADOR', 3, 888),
  ('TITLE_RETRO_2026_COMPANHEIRO', 'TITLE', 'Companheiro de 2026', null, 2026, 'COMPANHEIRO', 1, 889),
  ('BORDER_RETRO_2026_COMPANHEIRO', 'AVATAR_BORDER', 'Moldura Laço de Amizade 2026', 'border-2026-companheiro', 2026, 'COMPANHEIRO', 2, 890),
  ('BANNER_RETRO_2026_COMPANHEIRO', 'PROFILE_BANNER', 'Banner Roda de Fogueira 2026', 'banner-2026-companheiro', 2026, 'COMPANHEIRO', 3, 891),
  ('TITLE_RETRO_2026_GUARDIAO', 'TITLE', 'Guardião completo de 2026', null, 2026, 'GUARDIAO', 1, 892),
  ('BORDER_RETRO_2026_GUARDIAO', 'AVATAR_BORDER', 'Moldura Muralha 2026', 'border-2026-guardiao', 2026, 'GUARDIAO', 2, 893),
  ('BANNER_RETRO_2026_GUARDIAO', 'PROFILE_BANNER', 'Banner Cidadela 2026', 'banner-2026-guardiao', 2026, 'GUARDIAO', 3, 894);

alter table public.rewards add constraint rewards_edition_tier check (
  (edition_year is null and edition_tier is null and edition_style is null)
  or (edition_year is not null and edition_tier between 1 and 4 and edition_tier is not null)
);
alter table public.rewards add constraint rewards_edition_style check (
  edition_style is null or edition_style in ('EXPLORADOR', 'ESPECIALISTA', 'CONQUISTADOR', 'COMPANHEIRO', 'GUARDIAO')
);

comment on column public.rewards.edition_style is
  'Estilo de jogador que recebe este presente (ADR-091); nulo = vale para qualquer estilo.';
comment on column public.rewards.edition_tier is
  'Menor baú que traz este presente (ADR-091): 1 madeira, 2 prata, 3 ouro, 4 lendário.';

-- ---------------------------------------------------------------------------
-- Estilo do ano: espelho de yearStyle (src/domain/stats/player-style.ts, doc 18 regra 36).
-- Recebe o resumo do ano já calculado (year_recap).
-- ---------------------------------------------------------------------------

create function private.retro_style(p_recap jsonb)
returns text
language sql
immutable
set search_path = ''
as $$
  with n as (
    select (p_recap #>> '{overview,completions,total}')::numeric as total,
           (p_recap #>> '{overview,completions,coop}')::numeric as coop,
           (p_recap #>> '{overview,completions,unique_games}')::numeric as games,
           (p_recap #>> '{overview,playtime,sessions_seconds}')::numeric
             + (p_recap #>> '{overview,playtime,approx_seconds}')::numeric as seconds,
           p_recap #>> '{top_games,0,title}' as top_title,
           coalesce((p_recap #>> '{top_games,0,value}')::numeric, 0) as top_seconds
  ),
  genres as (
    select count(*) as n, sum(v.value) as total, (array_agg(v.value order by v.ord))[1] as first
    from (
      select (e ->> 'value')::numeric as value, ord
      from jsonb_array_elements(p_recap -> 'top_genres') with ordinality t(e, ord)
      where e ->> 'key' is not null and (e ->> 'value')::numeric > 0
    ) v
  ),
  signals as (
    select 1 as ord, 'COMPANHEIRO' as style, n.coop / n.total / 0.5 as strength from n where n.total >= 3
    union all
    select 2, 'ESPECIALISTA', least(1, n.top_seconds / n.seconds) / 0.4 from n
      where n.seconds >= 36000 and n.top_title <> ''
    union all
    select 3, 'CONQUISTADOR', n.games / 12 from n
    union all
    select 4, 'EXPLORADOR', 0.35 / greatest(genres.first / genres.total, 0.01) from genres where genres.n >= 5
  )
  select coalesce((select s.style from signals s where s.strength >= 1 order by s.strength desc, s.ord limit 1), 'GUARDIAO');
$$;

-- ---------------------------------------------------------------------------
-- Metas do ano. Jogar conta tudo o que o ano tem (inclusive integrações); registrar conta só o que a
-- pessoa registrou aqui (origem diferente de IMPORT).
-- ---------------------------------------------------------------------------

create function private.retro_goals(p_user_id uuid, p_year integer, p_recap jsonb)
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  with y as (select make_date(p_year, 1, 1) as a, make_date(p_year, 12, 31) as b),
  c as (
    select c.user_game_id, c.duration_seconds, coalesce(c.rating, ug.rating) as rating
    from public.game_completions c
    join public.user_games ug on ug.id = c.user_game_id and ug.deleted_at is null
    cross join y
    where c.user_id = p_user_id and c.deleted_at is null
      and private.fits_period(c.completed_on, c.date_precision, y.a, y.b)
  ),
  v as (
    select
      (select count(distinct c.user_game_id) from c) as games,
      -- Sessões e integrações, ou o tempo anotado nas conclusões: o maior dos dois (sem somar duas vezes).
      floor(greatest(
        (p_recap #>> '{overview,playtime,sessions_seconds}')::numeric
          + (p_recap #>> '{overview,playtime,approx_seconds}')::numeric,
        (select coalesce(sum(c.duration_seconds), 0) from c)
      ) / 3600)::bigint as hours,
      (select count(*) from public.game_sessions s
        join public.user_games ug on ug.id = s.user_game_id and ug.deleted_at is null
        where s.user_id = p_user_id and s.deleted_at is null and s.origin <> 'IMPORT'
          and s.local_date between y.a and y.b) as sessions,
      (select count(distinct c.user_game_id) from c where c.rating is not null) as ratings,
      (select count(*) from public.game_moments m
        join public.user_games ug on ug.id = m.user_game_id and ug.deleted_at is null
        where m.user_id = p_user_id and m.deleted_at is null and m.origin <> 'IMPORT'
          and private.fits_period(m.occurred_on, m.date_precision, y.a, y.b)) as moments,
      (select count(*) from public.captures k
        join public.user_games ug on ug.id = k.user_game_id and ug.deleted_at is null
        where k.user_id = p_user_id and k.deleted_at is null and k.origin <> 'IMPORT'
          and private.fits_period(k.taken_on, k.date_precision, y.a, y.b)) as captures
    from y
  )
  select jsonb_agg(jsonb_build_object('key', g.key, 'kind', g.kind, 'value', g.value, 'target', g.target,
                                      'done', g.value >= g.target) order by g.ord)
  from v cross join lateral (values
    (1, 'GAMES_3', 'PLAY', v.games, 3),
    (2, 'GAMES_10', 'PLAY', v.games, 10),
    (3, 'HOURS_50', 'PLAY', v.hours, 50),
    (4, 'HOURS_150', 'PLAY', v.hours, 150),
    (5, 'SESSIONS_10', 'LOG', v.sessions, 10),
    (6, 'RATINGS_3', 'LOG', v.ratings, 3),
    (7, 'MOMENTS_3', 'LOG', v.moments, 3),
    (8, 'CAPTURES_3', 'LOG', v.captures, 3)
  ) as g(ord, key, kind, value, target);
$$;

-- Metas para cada baú: 0, 3, 5 e 7 de 8.
create function private.retro_tier(p_goals_done integer)
returns smallint
language sql
immutable
set search_path = ''
as $$
  select (case when p_goals_done >= 7 then 4 when p_goals_done >= 5 then 3
               when p_goals_done >= 3 then 2 else 1 end)::smallint;
$$;

-- ---------------------------------------------------------------------------
-- Estado do baú e abertura
-- ---------------------------------------------------------------------------

drop function private.retro_gift_state(uuid, integer, date);

create function private.retro_gift_state(
  p_user_id uuid, p_year integer, p_today date, p_recap jsonb default null
)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_recap jsonb;
  v_goals jsonb := '[]'::jsonb;
  v_done integer := 0;
  v_style text;
  v_locked_style text;
  v_owned_tier smallint;
  v_tier smallint;
  v_edition boolean := exists (select 1 from public.rewards r where r.edition_year = p_year);
begin
  if v_edition then
    v_recap := coalesce(p_recap, public.year_recap(p_year, p_user_id));
    v_goals := private.retro_goals(p_user_id, p_year, v_recap);
    v_done := (select count(*) from jsonb_array_elements(v_goals) e where (e ->> 'done')::boolean);
    -- O estilo da primeira abertura vale até o fim; prêmio ganho não some se um registro for apagado.
    select max(r.edition_style), max(r.edition_tier) into v_locked_style, v_owned_tier
    from public.user_rewards ur join public.rewards r on r.id = ur.reward_id
    where ur.user_id = p_user_id and r.edition_year = p_year and r.edition_style is not null;
    v_style := coalesce(v_locked_style, private.retro_style(v_recap));
    v_tier := greatest(private.retro_tier(v_done), v_owned_tier);
  end if;

  return jsonb_build_object(
    'year', p_year,
    'opens_on', make_date(p_year, 12, 15),
    'closes_on', make_date(p_year + 1, 1, 31),
    'window_open', private.retro_window_open(p_year, p_today),
    'eligible', private.retro_eligible(p_user_id, p_year),
    'claimed', v_locked_style is not null,
    'style', v_style,
    'tier', v_tier,
    'tier_goals', jsonb_build_array(0, 3, 5, 7),
    'goals', v_goals,
    -- O que este baú traz (com o que já foi ganho marcado) e o que os maiores trariam.
    'items', coalesce((
      select jsonb_agg(private.retro_gift_item(r, ur.id is not null) order by r.edition_tier, r.sort_order)
      from public.rewards r
      left join public.user_rewards ur on ur.reward_id = r.id and ur.user_id = p_user_id
      where r.edition_year = p_year and (r.edition_style = v_style or r.edition_style is null)
        and r.edition_tier <= v_tier
    ), '[]'::jsonb),
    'locked', coalesce((
      select jsonb_agg(private.retro_gift_item(r, ur.id is not null) order by r.edition_tier, r.sort_order)
      from public.rewards r
      left join public.user_rewards ur on ur.reward_id = r.id and ur.user_id = p_user_id
      where r.edition_year = p_year and (r.edition_style = v_style or r.edition_style is null)
        and r.edition_tier > v_tier
    ), '[]'::jsonb)
  );
end;
$$;

create function private.retro_gift_item(p_reward public.rewards, p_owned boolean)
returns jsonb
language sql
immutable
set search_path = ''
as $$
  select jsonb_build_object('id', p_reward.id, 'key', p_reward.key, 'type', p_reward.type, 'name', p_reward.name,
    'asset_ref', p_reward.asset_ref, 'tier', p_reward.edition_tier, 'owned', p_owned);
$$;

create or replace function private.claim_year_gift_at(p_user_id uuid, p_year integer, p_today date)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_state jsonb;
begin
  if p_year is null or not exists (select 1 from public.rewards r where r.edition_year = p_year) then
    raise exception 'não há presente para este ano' using errcode = '22023';
  end if;
  if not private.retro_window_open(p_year, p_today) then
    raise exception 'o presente de % só pode ser resgatado de 15/12 a 31/01', p_year using errcode = '22023';
  end if;
  if not private.retro_eligible(p_user_id, p_year) then
    raise exception 'o presente de % é de quem zerou pelo menos 1 jogo no ano', p_year using errcode = '42501';
  end if;

  -- Uma abertura por vez: duas ao mesmo tempo não podem fixar estilos diferentes.
  perform pg_advisory_xact_lock(hashtextextended('retro_gift:' || p_user_id::text, p_year));
  v_state := private.retro_gift_state(p_user_id, p_year, p_today);

  insert into public.user_rewards (user_id, reward_id)
  select p_user_id, (e ->> 'id')::uuid from jsonb_array_elements(v_state -> 'items') e
  on conflict (user_id, reward_id) do nothing;

  return private.retro_gift_state(p_user_id, p_year, p_today);
end;
$$;

-- Igual à da ADR-087; só passa o resumo já calculado para o baú.
create or replace function public.year_retrospective(p_year integer)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_uid uuid := private.require_uid();
  v_from date;
  v_to date;
  v_recap jsonb;
begin
  if p_year is null or p_year < 1970 or p_year > extract(year from private.user_local_date(v_uid, now()))::int then
    raise exception 'ano inválido' using errcode = '22023';
  end if;
  v_from := make_date(p_year, 1, 1);
  v_to := make_date(p_year, 12, 31);

  v_recap := public.year_recap(p_year);

  return jsonb_build_object(
    'recap', v_recap,
    -- Maior jogo com final: a conclusão do ano com mais tempo para zerar.
    'longest_completion', (
      select jsonb_build_object('user_game_id', ug.id, 'title', gm.title, 'cover_url', gm.cover_url,
        'seconds', c.duration_seconds, 'completed_on', c.completed_on, 'date_precision', c.date_precision)
      from public.game_completions c
      join public.user_games ug on ug.id = c.user_game_id
      join public.games gm on gm.id = ug.game_id
      where c.user_id = v_uid and c.deleted_at is null and ug.deleted_at is null
        and c.duration_seconds > 0
        and private.fits_period(c.completed_on, c.date_precision, v_from, v_to)
      order by c.duration_seconds desc, gm.title
      limit 1
    ),
    -- Maior jogo contínuo: o jogo sem final (tracking_mode OPEN_ENDED) mais jogado no ano.
    'longest_open_ended', public.stats_rankings('top_games_by_time', null, v_from, v_to,
      p_tracking_mode => 'OPEN_ENDED', p_limit => 1) -> 'items' -> 0,
    -- Maiores notas: jogos zerados no ano, 10+ primeiro.
    'best_rated', coalesce((
      select jsonb_agg(t.item order by t.masterpiece desc, t.rating desc, t.title)
      from (
        select x.item, x.masterpiece, x.rating, x.title
        from (
          select distinct on (ug.id) ug.masterpiece, ug.rating, gm.title,
            jsonb_build_object('user_game_id', ug.id, 'title', gm.title, 'cover_url', gm.cover_url,
              'rating', ug.rating, 'masterpiece', ug.masterpiece) as item
          from public.game_completions c
          join public.user_games ug on ug.id = c.user_game_id
          join public.games gm on gm.id = ug.game_id
          where c.user_id = v_uid and c.deleted_at is null and ug.deleted_at is null
            and ug.rating is not null
            and private.fits_period(c.completed_on, c.date_precision, v_from, v_to)
          order by ug.id
        ) x
        order by x.masterpiece desc, x.rating desc, x.title
        limit 3
      ) t
    ), '[]'::jsonb),
    'captures', jsonb_build_object(
      'total', (
        select count(*) from public.captures k
        where k.user_id = v_uid and k.deleted_at is null
          and private.fits_period(k.taken_on, k.date_precision, v_from, v_to)
      ),
      'items', coalesce((
        select jsonb_agg(jsonb_build_object('id', y.id, 'storage_path', y.storage_path,
          'thumb_path', case when y.has_thumbnail then y.thumb_path end,
          'caption', y.caption, 'title', y.title, 'taken_on', y.taken_on) order by y.taken_on desc)
        from (
          select k.id, k.storage_path, k.thumb_path, k.has_thumbnail, k.caption, k.taken_on, gm.title
          from public.captures k
          join public.user_games ug on ug.id = k.user_game_id
          join public.games gm on gm.id = ug.game_id
          where k.user_id = v_uid and k.deleted_at is null
            and private.fits_period(k.taken_on, k.date_precision, v_from, v_to)
          order by k.taken_on desc, k.id
          limit 6
        ) y
      ), '[]'::jsonb)
    ),
    'gift', private.retro_gift_state(v_uid, p_year, private.user_local_date(v_uid, now()), v_recap)
  );
end;
$$;

revoke all on function private.retro_style(jsonb) from public;
revoke all on function private.retro_goals(uuid, integer, jsonb) from public;
revoke all on function private.retro_tier(integer) from public;
revoke all on function private.retro_gift_item(public.rewards, boolean) from public;
revoke all on function private.retro_gift_state(uuid, integer, date, jsonb) from public;
grant execute on function private.retro_style(jsonb) to service_role;
grant execute on function private.retro_goals(uuid, integer, jsonb) to service_role;
grant execute on function private.retro_tier(integer) to service_role;
grant execute on function private.retro_gift_item(public.rewards, boolean) to service_role;
grant execute on function private.retro_gift_state(uuid, integer, date, jsonb) to service_role;
