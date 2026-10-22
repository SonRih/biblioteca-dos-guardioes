-- Fase 6B: stats_backlog trata a repetição do mesmo status como continuação,
-- não como fato novo (ADR-045 §6). "Desde quando" de pausa e backlog vem da
-- data do fato do início da sequência atual, não do registro (doc 18 regra 1).


create or replace function public.stats_backlog(
  p_user_id uuid default null,
  p_from date default null,
  p_to date default null,
  p_platform_id uuid default null,
  p_genre_id uuid default null,
  p_tracking_mode public.tracking_mode default null
)
returns jsonb
language plpgsql
stable
set search_path = ''
as $$
declare
  v_owner uuid := private.stats_owner(p_user_id);
  v_from date := coalesce(p_from, (date_trunc('month', current_date) - interval '23 months')::date);
  v_to date := coalesce(p_to, current_date);
  v_result jsonb;
begin
  perform private.stats_check_period(p_from, p_to, 3660);

  with g as (
    select x.* from private.stats_scope(v_owner, p_genre_id, null, p_tracking_mode) x
    where private.stats_game_on_platform(x.id, x.primary_platform_id, p_platform_id)
  ),
  -- Data do evento: a data do fato; "não lembro" usa o dia do registro.
  ev0 as (
    select e.user_game_id, e.to_status, e.hold_reason,
           coalesce(case when e.date_precision <> 'UNKNOWN' then e.local_date end, (e.occurred_at at time zone 'UTC')::date) as on_date,
           e.occurred_at
    from public.user_game_status_events e
    join g on g.id = e.user_game_id
  ),
  -- Início de sequência: o status muda em relação ao evento anterior (pela
  -- data do fato). Declarar de novo o mesmo status não é pausa/abandono novo.
  ev as (
    select ev0.*,
           lag(ev0.to_status) over (
             partition by ev0.user_game_id order by ev0.on_date, ev0.occurred_at
           ) is distinct from ev0.to_status as run_start
    from ev0
  ),
  -- Desde quando cada jogo está no status atual: início da sequência mais recente.
  since as (
    select ev.user_game_id, max(ev.on_date) as since
    from ev join g on g.id = ev.user_game_id and ev.to_status = g.status
    where ev.run_start
    group by ev.user_game_id
  ),
  month_ends as (
    select (date_trunc('month', m) + interval '1 month' - interval '1 day')::date as at_date
    from generate_series(date_trunc('month', v_from), date_trunc('month', v_to), interval '1 month') m
  )
  select jsonb_build_object(
    'period', jsonb_build_object('from', v_from, 'to', v_to),
    -- Tamanho do backlog no fim de cada mês, pelo último evento até a data.
    'series', (
      select coalesce(jsonb_agg(jsonb_build_object('at', me.at_date, 'backlog', (
        select count(*) from (
          select distinct on (ev.user_game_id) ev.to_status
          from ev where ev.on_date <= me.at_date
          order by ev.user_game_id, ev.on_date desc, ev.occurred_at desc
        ) last_status where last_status.to_status = 'BACKLOG'
      )) order by me.at_date), '[]'::jsonb)
      from month_ends me
    ),
    'backlog_now', (select count(*) from g where g.status = 'BACKLOG'),
    'backlog_avg_age_days', (
      select round(avg(current_date - x.since))
      from (
        select g.id, s.since
        from g left join since s on s.user_game_id = g.id
        where g.status = 'BACKLOG'
      ) x where x.since is not null
    ),
    'paused', (
      select coalesce(jsonb_agg(jsonb_build_object(
        'reason', x.hold_reason, 'count', x.n, 'avg_days', x.avg_days
      ) order by x.n desc), '[]'::jsonb)
      from (
        select g.hold_reason, count(*) as n,
               round(avg(current_date - coalesce(s.since, (g.status_changed_at at time zone 'UTC')::date))) as avg_days
        from g left join since s on s.user_game_id = g.id
        where g.status = 'ON_HOLD' group by g.hold_reason
      ) x
    ),
    'paused_games', (
      select coalesce(jsonb_agg(jsonb_build_object(
        'user_game_id', x.id, 'title', x.title, 'reason', x.hold_reason, 'since', x.since
      ) order by x.since), '[]'::jsonb)
      from (
        select g.id, gm.title, g.hold_reason,
               coalesce(s.since, (g.status_changed_at at time zone 'UTC')::date) as since
        from g join public.games gm on gm.id = g.game_id
        left join since s on s.user_game_id = g.id
        where g.status = 'ON_HOLD' order by 4 limit 20
      ) x
    ),
    'dropped', (
      select coalesce(jsonb_agg(jsonb_build_object('month', x.month, 'count', x.n) order by x.month), '[]'::jsonb)
      from (
        select date_trunc('month', ev.on_date)::date as month, count(*) as n
        from ev where ev.to_status = 'DROPPED' and ev.run_start and ev.on_date between v_from and v_to
        group by 1
      ) x
    ),
    -- Funil declarado: jogos que já passaram por cada status.
    'funnel', jsonb_build_object(
      'backlog', (select count(distinct user_game_id) from ev where to_status = 'BACKLOG'),
      'playing', (select count(distinct user_game_id) from ev where to_status = 'PLAYING'),
      'completed', (select count(distinct user_game_id) from ev where to_status = 'COMPLETED')
    )
  ) into v_result;

  return v_result;
end;
$$;
