-- Fase 13B — estatísticas por plataforma mostram o console/loja específico (ADR-067, doc 18).
--
-- - stats_distribution: a dimensão 'platform' agora é a plataforma EXATA do fato ("PS2: 12 zerados");
--   'platform_family' mantém o agrupamento antigo por família. Mesma assinatura e grants.
--   As plataformas do usuário (personalizadas) contam como plataforma própria.
-- - stats_completions_platforms: contagem de conclusões por plataforma, exata ou por família,
--   para a aba Conclusões (a stats_completions continua igual).

create or replace function public.stats_distribution(
  p_dimension text,
  p_measure text,
  p_user_id uuid default null,
  p_from date default null,
  p_to date default null,
  p_platform_id uuid default null,
  p_genre_id uuid default null,
  p_status public.user_game_status default null,
  p_tracking_mode public.tracking_mode default null,
  p_include_imports boolean default true,
  p_primary_genre_only boolean default false
)
returns jsonb
language plpgsql
stable
set search_path = ''
as $$
declare
  v_owner uuid := private.stats_owner(p_user_id);
  v_result jsonb;
begin
  if p_dimension is null or p_dimension not in ('genre', 'platform', 'platform_family', 'release_decade', 'status', 'tracking_mode') then
    raise exception 'dimensão inválida' using errcode = '22023';
  end if;
  if p_measure is null or p_measure not in ('games', 'played', 'completions', 'playtime') then
    raise exception 'medida inválida' using errcode = '22023';
  end if;
  perform private.stats_check_period(p_from, p_to, 36600);

  with g as (
    select x.* from private.stats_scope(v_owner, p_genre_id, p_status, p_tracking_mode) x
    where private.stats_game_on_platform(x.id, x.primary_platform_id, p_platform_id)
  ),
  -- Plataforma do fato: o console/loja exato (13B) ou, em 'platform_family', a família (como antes).
  -- Sem plataforma no fato, vale a padrão do jogo (regra 8).
  s as (
    select x.id, x.user_game_id, x.local_date, x.duration_seconds,
           case when p_dimension = 'platform_family' then x.platform_family
                else coalesce(gs.platform_id, private.stats_game_platform(ug.id, ug.primary_platform_id))
           end as platform_family
    from private.stats_sessions(v_owner, p_platform_id, p_genre_id, p_status, p_tracking_mode, p_include_imports) x
    join public.game_sessions gs on gs.id = x.id
    join public.user_games ug on ug.id = x.user_game_id
    where private.fits_period(x.local_date, 'DAY', p_from, p_to)
  ),
  c as (
    select x.id, x.user_game_id, x.completed_on, x.date_precision,
           case when p_dimension = 'platform_family' then x.platform_family
                else coalesce(gc.platform_id, private.stats_game_platform(ug.id, ug.primary_platform_id))
           end as platform_family
    from private.stats_completions_base(v_owner, p_platform_id, p_genre_id, p_status, p_tracking_mode, p_include_imports) x
    join public.game_completions gc on gc.id = x.id
    join public.user_games ug on ug.id = x.user_game_id
    where private.fits_period(x.completed_on, x.date_precision, p_from, p_to)
  ),
  -- Fatos medidos: (jogo, plataforma do fato, valor).
  facts as (
    select g.id as user_game_id, null::uuid as platform_family, 1::bigint as value
    from g where p_measure = 'games'
    union all
    select distinct s.user_game_id, s.platform_family, 1 from s where p_measure = 'played'
    union all
    select c.user_game_id, c.platform_family, 1 from c where p_measure = 'completions'
    union all
    -- Tempo agregado por jogo e plataforma antes de expandir nas dimensões.
    select s.user_game_id, s.platform_family, sum(s.duration_seconds)::bigint
    from s where p_measure = 'playtime' group by s.user_game_id, s.platform_family
  ),
  -- Chave da dimensão (N:N em gênero e plataforma: um fato conta em cada uma).
  keyed as (
    select f.value, f.user_game_id, k.key, k.label
    from facts f
    join g on g.id = f.user_game_id
    join public.games gm on gm.id = g.game_id
    cross join lateral (
      select gg.genre_id::text as key, ge.name as label
      from public.game_genres gg join public.genres ge on ge.id = gg.genre_id
      where p_dimension = 'genre' and gg.game_id = g.game_id and (not p_primary_genre_only or gg.is_primary)
      union all
      select null, null
      where p_dimension = 'genre' and not exists (
        select 1 from public.game_genres gg
        where gg.game_id = g.game_id and (not p_primary_genre_only or gg.is_primary)
      )
      union all
      -- Plataforma: a do fato; para "games", todas as do jogo (exatas, ou por família em 'platform_family').
      select pf.id::text, pf.name
      from public.platforms pf
      where p_dimension in ('platform', 'platform_family') and (
        (f.platform_family is not null and pf.id = f.platform_family)
        or (f.platform_family is null and pf.id in (
          select case when p_dimension = 'platform_family' then private.platform_family(up.platform_id) else up.platform_id end
          from public.user_game_platforms up
          where up.user_game_id = g.id and up.deleted_at is null
          union
          select case when p_dimension = 'platform_family' then private.platform_family(g.primary_platform_id) else g.primary_platform_id end
        ))
      )
      union all
      select null, null
      where p_dimension in ('platform', 'platform_family') and f.platform_family is null and not exists (
        select 1 from public.user_game_platforms up where up.user_game_id = g.id and up.deleted_at is null
      ) and g.primary_platform_id is null
      union all
      select (extract(year from gm.first_release_on)::int / 10 * 10)::text,
             (extract(year from gm.first_release_on)::int / 10 * 10)::text || 's'
      where p_dimension = 'release_decade' and gm.first_release_on is not null
        and gm.first_release_precision <> 'UNKNOWN'
      union all
      select null, null
      where p_dimension = 'release_decade' and (gm.first_release_on is null or gm.first_release_precision = 'UNKNOWN')
      union all
      select g.status::text, g.status::text where p_dimension = 'status'
      union all
      select g.tracking_mode::text, g.tracking_mode::text where p_dimension = 'tracking_mode'
    ) k
  )
  select jsonb_build_object(
    'dimension', p_dimension,
    'measure', p_measure,
    'games', (select count(distinct user_game_id) from facts),
    'total', (select coalesce(sum(value), 0) from facts),
    -- Gênero e plataforma são N:N: a soma das fatias pode passar do total.
    'multi_membership', p_dimension in ('genre', 'platform', 'platform_family'),
    'items', (
      select coalesce(jsonb_agg(jsonb_build_object('key', x.key, 'label', x.label, 'value', x.value, 'games', x.games)
                                order by x.value desc, x.label nulls last), '[]'::jsonb)
      from (select key, min(label) as label, sum(value) as value, count(distinct user_game_id) as games
            from keyed group by key) x
    )
  ) into v_result;

  return v_result;
end;
$$;


-- Conclusões por plataforma (exata ou por família), com os mesmos filtros e a mesma base das
-- demais estatísticas (regra 5: o ordinal e os filtros não mudam).
create function public.stats_completions_platforms(
  p_detail text default 'specific',
  p_user_id uuid default null,
  p_from date default null,
  p_to date default null,
  p_platform_id uuid default null,
  p_genre_id uuid default null,
  p_status public.user_game_status default null,
  p_tracking_mode public.tracking_mode default null,
  p_include_imports boolean default true
)
returns jsonb
language plpgsql
stable
set search_path = ''
as $$
declare
  v_owner uuid := private.stats_owner(p_user_id);
  v_result jsonb;
begin
  if p_detail is null or p_detail not in ('specific', 'family') then
    raise exception 'nível de plataforma inválido' using errcode = '22023';
  end if;
  perform private.stats_check_period(p_from, p_to, 36600);

  select coalesce(jsonb_agg(jsonb_build_object('platform_id', x.pid, 'name', p.name, 'count', x.n)
                            order by x.n desc, p.name nulls last), '[]'::jsonb)
  into v_result
  from (
    select case when p_detail = 'family' then c.platform_family
                else coalesce(gc.platform_id, private.stats_game_platform(ug.id, ug.primary_platform_id))
           end as pid,
           count(*) as n
    from private.stats_completions_base(v_owner, p_platform_id, p_genre_id, p_status, p_tracking_mode, p_include_imports) c
    join public.game_completions gc on gc.id = c.id
    join public.user_games ug on ug.id = c.user_game_id
    where private.fits_period(c.completed_on, c.date_precision, p_from, p_to)
    group by 1
  ) x
  left join public.platforms p on p.id = x.pid;

  return v_result;
end;
$$;

revoke all on function
  public.stats_completions_platforms(text, uuid, date, date, uuid, uuid, public.user_game_status, public.tracking_mode, boolean)
from public, anon;
grant execute on function
  public.stats_completions_platforms(text, uuid, date, date, uuid, uuid, public.user_game_status, public.tracking_mode, boolean)
to authenticated, service_role;
