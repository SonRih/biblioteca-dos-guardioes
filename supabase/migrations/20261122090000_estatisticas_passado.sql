-- Fase 14.2C — o passado conta (ADR-073, doc 18 regras 29–31).
-- - activity_heatmap: conclusão com data de DIA conta como registro daquele dia em qualquer origem
--   (inclusive importada) e o dia traz os títulos zerados (tooltip "Zerou Alan Wake").
-- - stats_completions: a série ganha `duration_seconds`/`with_duration` por mês (soma do tempo para zerar
--   das conclusões do mês; nunca distribuído por dia).
-- - stats_completion_games: a lista de jogos por trás de cada número das conclusões.

create or replace function public.activity_heatmap(
  p_year integer,
  p_user_id uuid default null,
  p_include_imports boolean default false
)
returns jsonb
language plpgsql
stable
set search_path = ''
as $$
declare
  v_owner uuid := private.stats_owner(p_user_id);
  v_from date;
  v_to date;
  v_result jsonb;
begin
  if p_year is null or p_year < 1970 or p_year > extract(year from current_date)::int + 1 then
    raise exception 'ano inválido' using errcode = '22023';
  end if;
  v_from := make_date(p_year, 1, 1);
  v_to := make_date(p_year, 12, 31);

  with e as (
    select v.* from public.v_journey_events v
    where v.user_id = v_owner and v.local_date between v_from and v_to
  ),
  -- Dia ativo: fato com precisão DAY dos tipos da jornada (status só para PLAYING).
  active as (
    select * from e
    where e.date_precision = 'DAY'
      and (e.event_type <> 'STATUS_CHANGE' or e.to_status = 'PLAYING')
      -- Conclusão com dia exato conta de qualquer origem (14.2C): o passado importado tem data real.
      and (p_include_imports or e.origin <> 'IMPORT' or e.event_type = 'COMPLETION')
  ),
  titles as (
    select a.local_date,
           (array_agg(jsonb_build_object('user_game_id', a.user_game_id, 'title', gm.title)
                      order by gm.title))[1:5] as completed
    from active a
    join public.user_games ug on ug.id = a.user_game_id
    join public.games gm on gm.id = ug.game_id
    where a.event_type = 'COMPLETION'
    group by a.local_date
  ),
  per_type as (
    select local_date, event_type, count(*) as n,
           coalesce(sum(duration_seconds), 0) as seconds
    from active group by local_date, event_type
  ),
  days as (
    select local_date as day, sum(n) as events,
           sum(seconds) filter (where event_type = 'SESSION') / 60 as minutes,
           jsonb_object_agg(event_type, n) as by_type
    from per_type group by local_date
  ),
  streaks as (
    select count(*) as len
    from (select day, day - (row_number() over (order by day))::int as grp from days) x
    group by grp
  )
  select jsonb_build_object(
    'year', p_year,
    'days', (select coalesce(jsonb_agg(jsonb_build_object(
               'date', d.day, 'events', d.events, 'minutes', d.minutes, 'by_type', d.by_type,
               'completed', coalesce(to_jsonb(t.completed), '[]'::jsonb)
             ) order by d.day), '[]'::jsonb) from days d left join titles t on t.local_date = d.day),
    'active_days', (select count(*) from days),
    'total_minutes', (select coalesce(sum(minutes), 0) from days),
    'longest_streak', (select coalesce(max(len), 0) from streaks),
    'excluded', jsonb_build_object(
      'imports', case when p_include_imports then 0
                 else (select count(*) from e where e.origin = 'IMPORT' and e.date_precision = 'DAY' and e.event_type <> 'COMPLETION') end,
      'partial', (select count(*) from e where e.date_precision in ('MONTH', 'YEAR'))
    )
  ) into v_result;

  return v_result;
end;
$$;

create or replace function public.stats_completions(
  p_bucket text,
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
  if p_bucket is null or p_bucket not in ('month', 'year') then
    raise exception 'bucket inválido' using errcode = '22023';
  end if;
  perform private.stats_check_period(p_from, p_to, 36600);

  with c as (
    select x.*, private.fits_period(x.completed_on, x.date_precision, p_from, p_to) as f
    from private.stats_completions_base(v_owner, p_platform_id, p_genre_id, p_status, p_tracking_mode, p_include_imports) x
  ),
  inp as (select * from c where f),
  -- Na série mensal, só DAY/MONTH; na anual, DAY/MONTH/YEAR (regra 2).
  series_src as (
    select date_trunc(p_bucket, inp.completed_on)::date as start, inp.ordinal, inp.mode,
           inp.duration_seconds
    from inp
    where inp.date_precision <> 'UNKNOWN'
      and (p_bucket = 'year' or inp.date_precision in ('DAY', 'MONTH'))
  )
  select jsonb_build_object(
    'bucket', p_bucket,
    'period', jsonb_build_object('from', p_from, 'to', p_to),
    'series', (
      select coalesce(jsonb_agg(jsonb_build_object(
        'start', x.start, 'total', x.total, 'first', x.first, 'replays', x.total - x.first,
        'coop', x.coop, 'duration_seconds', x.duration, 'with_duration', x.with_duration
      ) order by x.start), '[]'::jsonb)
      from (select start, count(*) as total, count(*) filter (where ordinal = 1) as first,
                  count(*) filter (where mode <> 'SOLO') as coop,
                  coalesce(sum(duration_seconds), 0) as duration,
                  count(duration_seconds) as with_duration
            from series_src group by start) x
    ),
    'total', (select count(*) from inp),
    'unique_games', (select count(distinct user_game_id) from inp),
    'first', (select count(*) from inp where ordinal = 1),
    'replays', (select count(*) from inp where ordinal > 1),
    'by_kind', (select coalesce(jsonb_object_agg(k::text, n), '{}'::jsonb)
                from (select kind as k, count(*) as n from inp group by kind) x),
    'by_mode', (select coalesce(jsonb_object_agg(k::text, n), '{}'::jsonb)
                from (select mode as k, count(*) as n from inp group by mode) x),
    'by_platform', (
      select coalesce(jsonb_agg(jsonb_build_object('platform_id', x.pid, 'name', p.name, 'count', x.n)
                                order by x.n desc, p.name nulls last), '[]'::jsonb)
      from (select platform_family as pid, count(*) as n from inp group by platform_family) x
      left join public.platforms p on p.id = x.pid
    ),
    'avg_duration_seconds', (select round(avg(duration_seconds)) from inp where duration_seconds is not null),
    'with_duration', (select count(*) from inp where duration_seconds is not null),
    -- Nota média por jogo (14.2B): cada jogo conta uma vez, com a nota do jogo ou, sem ela, a média das
    -- notas das conclusões do período. Nada é contado duas vezes.
    'avg_rating', (
      select round(avg(x.r), 1) from (
        select coalesce(ug.rating, avg(inp.rating)) as r
        from inp
        join public.user_games ug on ug.id = inp.user_game_id
        group by inp.user_game_id, ug.rating
        having coalesce(ug.rating, avg(inp.rating)) is not null
      ) x
    ),
    'outside', jsonb_build_object(
      -- Sem data: fora de qualquer período (na vida toda, entram no total).
      'unknown', case when p_from is null then 0
                 else (select count(*) from c where date_precision = 'UNKNOWN') end,
      'partial', (select count(*) from c where private.overlaps_period(completed_on, date_precision, p_from, p_to)),
      -- Entraram no total, mas não cabem na série (só o ano, numa série mensal).
      'not_in_series', (select count(*) from inp where date_precision = 'UNKNOWN'
                          or (p_bucket = 'month' and date_precision = 'YEAR'))
    ),
    -- Com quem mais concluiu (14.2A): por companheiro (nomes soltos, só do dono, por RLS), somando o
    -- amigo ligado ao companheiro que confirmou a participação. Quem é amigo sem companheiro
    -- ligado entra pelo nome. A mesma pessoa conta uma vez por conclusão, mesmo como nome solto e como amigo.
    'companions', (
      select coalesce(jsonb_agg(jsonb_build_object('name', x.name, 'count', x.n, 'companion_id', x.cid)
                                order by x.n desc, x.name), '[]'::jsonb)
      from (
        select min(u.name) as name, count(distinct u.completion_id) as n, min(u.cid::text)::uuid as cid
        from (
          select p.completion_id, coalesce(cm.name, p.display_name) as name, cm.id as cid
          from public.completion_participants p
          join inp on inp.id = p.completion_id
          left join public.companions cm on cm.id = p.companion_id and cm.deleted_at is null
          where p.deleted_at is null and p.kind = 'GUEST'
          union all
          select cp.completion_id, coalesce(cm.name, cp.display_name), cm.id
          from private.confirmed_companion_users((select array_agg(inp.id) from inp)) cp
          left join public.companions cm
            on cm.linked_user_id = cp.participant_user_id and cm.user_id = v_owner and cm.deleted_at is null
        ) u
        group by lower(u.name)
        order by count(distinct u.completion_id) desc, lower(u.name)
        limit 10
      ) x
    )
  ) into v_result;

  return v_result;
end;
$$;

create function public.stats_completion_games(
  p_group text,
  p_key text default null,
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
  if p_group is null or p_group not in
     ('total', 'first', 'replays', 'coop', 'kind', 'mode', 'platform', 'platform_family', 'companion') then
    raise exception 'grupo inválido' using errcode = '22023';
  end if;
  perform private.stats_check_period(p_from, p_to, 36600);

  with c as (
    select x.*, gc.platform_id as specific_platform, ug.primary_platform_id, ug.id as ugid
    from private.stats_completions_base(v_owner, p_platform_id, p_genre_id, p_status, p_tracking_mode, p_include_imports) x
    join public.game_completions gc on gc.id = x.id
    join public.user_games ug on ug.id = x.user_game_id
    where private.fits_period(x.completed_on, x.date_precision, p_from, p_to)
  ),
  picked as (
    select c.* from c
    where case p_group
      when 'total' then true
      when 'first' then c.ordinal = 1
      when 'replays' then c.ordinal > 1
      when 'coop' then c.mode <> 'SOLO'
      when 'kind' then c.kind::text = p_key
      when 'mode' then c.mode::text = p_key
      when 'platform_family' then c.platform_family is not distinct from nullif(p_key, '')::uuid
      when 'platform' then
        coalesce(c.specific_platform, private.stats_game_platform(c.ugid, c.primary_platform_id))
          is not distinct from nullif(p_key, '')::uuid
      when 'companion' then
        exists (
          select 1 from public.completion_participants p
          where p.completion_id = c.id and p.deleted_at is null and p.kind = 'GUEST'
            and p.companion_id = nullif(p_key, '')::uuid
        ) or exists (
          select 1
          from private.confirmed_companion_users(array[c.id]) cp
          join public.companions cm on cm.linked_user_id = cp.participant_user_id
            and cm.user_id = v_owner and cm.deleted_at is null
          where cm.id = nullif(p_key, '')::uuid
        )
      else false end
  ),
  per_game as (
    select p.user_game_id, count(*) as n, max(p.completed_on) as last_on
    from picked p group by p.user_game_id
  )
  select jsonb_build_object(
    'group', p_group,
    'key', p_key,
    'completions', (select count(*) from picked),
    'games', (select count(*) from per_game),
    'items', (
      select coalesce(jsonb_agg(jsonb_build_object(
        'user_game_id', x.user_game_id, 'title', x.title, 'cover_url', x.cover_url,
        'count', x.n, 'last_on', x.last_on
      ) order by x.last_on desc nulls last, x.title), '[]'::jsonb)
      from (
        select g.user_game_id, gm.title, gm.cover_url, g.n, g.last_on
        from per_game g
        join public.user_games ug on ug.id = g.user_game_id
        join public.games gm on gm.id = ug.game_id
        order by g.last_on desc nulls last, gm.title
        limit 500
      ) x
    )
  ) into v_result;

  return v_result;
end;
$$;

revoke all on function
  public.stats_completion_games(text, text, uuid, date, date, uuid, uuid, public.user_game_status, public.tracking_mode, boolean)
from public, anon;
grant execute on function
  public.stats_completion_games(text, text, uuid, date, date, uuid, uuid, public.user_game_status, public.tracking_mode, boolean)
to authenticated, service_role;
