-- Fase 9.1B (doc 18): "Com quem mais zerou" passa a contar também amigos que confirmaram
-- a participação. Só amigos com participação ACEITA, em conclusões que quem consulta pode ler,
-- sem bloqueio, e só para quem está autenticado (anônimo continua sem nomes de terceiros).
-- Pendente e recusado nunca entram. Mesma assinatura e grants de stats_completions.

create function private.confirmed_companions(p_completion_ids uuid[])
returns table (completion_id uuid, display_name text)
language sql
stable
security definer
set search_path = ''
as $$
  select p.completion_id, pr.display_name
  from public.completion_participants p
  join public.game_completions c on c.id = p.completion_id and c.deleted_at is null
  join public.profiles pr on pr.id = p.participant_user_id
  where p.completion_id = any (coalesce(p_completion_ids, '{}'::uuid[]))
    and p.kind = 'USER'
    and p.invite_status = 'ACCEPTED'
    and p.deleted_at is null
    and (select auth.uid()) is not null
    and private.can_view_user_game(c.user_game_id, c.visibility)
    and not private.is_blocked((select auth.uid()), pr.id);
$$;

grant execute on function private.confirmed_companions(uuid[]) to authenticated;
revoke execute on all functions in schema private from public;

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
    select date_trunc(p_bucket, inp.completed_on)::date as start, inp.ordinal, inp.mode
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
        'coop', x.coop
      ) order by x.start), '[]'::jsonb)
      from (select start, count(*) as total, count(*) filter (where ordinal = 1) as first,
                  count(*) filter (where mode <> 'SOLO') as coop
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
    'avg_rating', (select round(avg(rating), 1) from inp where rating is not null),
    'outside', jsonb_build_object(
      -- Sem data: fora de qualquer período (na vida toda, entram no total).
      'unknown', case when p_from is null then 0
                 else (select count(*) from c where date_precision = 'UNKNOWN') end,
      'partial', (select count(*) from c where private.overlaps_period(completed_on, date_precision, p_from, p_to)),
      -- Entraram no total, mas não cabem na série (só o ano, numa série mensal).
      'not_in_series', (select count(*) from inp where date_precision = 'UNKNOWN'
                          or (p_bucket = 'month' and date_precision = 'YEAR'))
    ),
    -- Com quem mais concluiu (9.1B): nomes soltos (GUEST, só do dono, por RLS) somados aos
    -- amigos que confirmaram a participação (doc 18, §companheiros). A mesma pessoa conta uma
    -- vez por conclusão, mesmo que apareça como nome solto e como amigo.
    'companions', (
      select coalesce(jsonb_agg(jsonb_build_object('name', x.name, 'count', x.n) order by x.n desc, x.name), '[]'::jsonb)
      from (
        select min(u.name) as name, count(distinct u.completion_id) as n
        from (
          select p.completion_id, p.display_name as name
          from public.completion_participants p
          join inp on inp.id = p.completion_id
          where p.deleted_at is null and p.kind = 'GUEST'
          union all
          select cp.completion_id, cp.display_name
          from private.confirmed_companions((select array_agg(inp.id) from inp)) cp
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
