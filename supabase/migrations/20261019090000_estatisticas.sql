-- Fase 6 / Etapa 6A — fundação de dados das estatísticas (doc 18, ADR-031, ADR-043).
--
-- Tudo é derivado das tabelas-fonte da jornada, na hora: nada é armazenado.
-- - v_journey_events: stream virtual (security_invoker) de sessões, conclusões,
--   mudanças de status, momentos, capturas e conquistas do jogo.
-- - RPCs SECURITY INVOKER: a RLS decide o que o visitante enxerga (regra 12).
--   Devolvem agregados em JSON, validam parâmetros e limitam o intervalo.
--   O statement_timeout é o do papel (anon 3 s, authenticated 8 s).
--
-- Convenções (ADR-043):
-- - período = [p_from, p_to], ambos ou nenhum; nenhum = toda a vida.
-- - um fato com data parcial entra no período só se o intervalo inteiro da
--   data couber nele (MONTH = o mês todo; YEAR = o ano todo); UNKNOWN só na
--   vida toda. O que ficou de fora é contado e devolvido.
-- - plataforma do fato: a da sessão/conclusão; senão a principal do jogo;
--   senão a primeira plataforma do jogo (regra 8). Filtro por família inclui
--   as plataformas filhas.
-- - tempo no período = sessões (precisas) + deltas entre snapshots
--   consecutivos da mesma fonte incluída, na data do snapshot mais novo
--   ("aproximado"). Total manual e primeiro snapshot: só na vida toda (regra 4).

-- ---------------------------------------------------------------------------
-- Auxiliares
-- ---------------------------------------------------------------------------

-- Funções puras de data, sem `SET search_path` de propósito: assim o
-- planejador as expande (inline) em vez de chamar uma vez por linha. Só usam
-- tipos e operadores de pg_catalog, que vem sempre primeiro na resolução.

-- Último dia coberto por uma data parcial.
create function private.partial_end(p_date date, p_precision public.date_precision)
returns date
language sql
immutable
as $$
  select case p_precision
    when 'DAY' then p_date
    when 'MONTH' then (p_date + interval '1 month' - interval '1 day')::date
    when 'YEAR' then (p_date + interval '1 year' - interval '1 day')::date
  end;
$$;

-- O fato cabe no período? Sem período (vida toda), tudo cabe, inclusive UNKNOWN.
create function private.fits_period(
  p_date date, p_precision public.date_precision, p_from date, p_to date
)
returns boolean
language sql
immutable
as $$
  select case
    when p_from is null and p_to is null then true
    when p_date is null or p_precision = 'UNKNOWN' then false
    else p_date >= p_from and private.partial_end(p_date, p_precision) <= p_to
  end;
$$;

-- Data parcial que cruza o período sem caber nele (ex.: "2024" num filtro de março).
create function private.overlaps_period(
  p_date date, p_precision public.date_precision, p_from date, p_to date
)
returns boolean
language sql
immutable
as $$
  select p_from is not null and p_date is not null and p_precision <> 'UNKNOWN'
    and p_date <= p_to and private.partial_end(p_date, p_precision) >= p_from
    and not private.fits_period(p_date, p_precision, p_from, p_to);
$$;

-- Visibilidade da seção "estatísticas" (user_settings é só do dono).
create function private.stats_visibility(p_user_id uuid)
returns public.visibility
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce(
    (select s.stats_visibility from public.user_settings s where s.user_id = p_user_id),
    'PRIVATE'::public.visibility
  );
$$;

-- Dono das estatísticas pedidas: o próprio usuário, ou outra pessoa cuja seção
-- "estatísticas" o visitante possa ver. Senão, 42501 (sem revelar mais nada).
create function private.stats_owner(p_user_id uuid)
returns uuid
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_viewer uuid := (select auth.uid());
  v_owner uuid := coalesce(p_user_id, v_viewer);
begin
  if v_owner is null then
    raise exception 'autenticação necessária' using errcode = '42501';
  end if;
  if v_viewer is distinct from v_owner
     and not private.can_view(v_owner, private.stats_visibility(v_owner), v_viewer) then
    raise exception 'estatísticas não disponíveis' using errcode = '42501';
  end if;
  return v_owner;
end;
$$;

-- Período válido: ambos ou nenhum, início ≤ fim, dentro do máximo de dias.
create function private.stats_check_period(p_from date, p_to date, p_max_days integer)
returns void
language plpgsql
immutable
set search_path = ''
as $$
begin
  if (p_from is null) <> (p_to is null) then
    raise exception 'informe início e fim do período, ou nenhum' using errcode = '22023';
  end if;
  if p_from is not null and p_from > p_to then
    raise exception 'início depois do fim' using errcode = '22023';
  end if;
  if p_from is not null and p_to - p_from + 1 > p_max_days then
    raise exception 'período longo demais (máximo % dias)', p_max_days using errcode = '22023';
  end if;
end;
$$;

-- Jogos do dono no escopo dos filtros de jogo (gênero, status, modo). A RLS
-- (invoker) tira o que o visitante não pode ver.
create function private.stats_scope(
  p_owner uuid,
  p_genre_id uuid,
  p_status public.user_game_status,
  p_tracking_mode public.tracking_mode
)
returns setof public.user_games
language sql
stable
set search_path = ''
as $$
  select ug.*
  from public.user_games ug
  where ug.user_id = p_owner
    and ug.deleted_at is null
    and (p_status is null or ug.status = p_status)
    and (p_tracking_mode is null or ug.tracking_mode = p_tracking_mode)
    and (p_genre_id is null or exists (
      select 1 from public.game_genres gg where gg.game_id = ug.game_id and gg.genre_id = p_genre_id
    ));
$$;

-- Plataforma padrão do jogo (regra 8): principal; senão a primeira cadastrada.
create function private.stats_game_platform(p_user_game_id uuid, p_primary uuid)
returns uuid
language sql
stable
set search_path = ''
as $$
  select coalesce(
    p_primary,
    (select p.platform_id from public.user_game_platforms p
     where p.user_game_id = p_user_game_id and p.deleted_at is null
     order by p.created_at limit 1)
  );
$$;

-- Família da plataforma (as filhas do IGDB contam na família).
create function private.platform_family(p_platform_id uuid)
returns uuid
language sql
stable
set search_path = ''
as $$
  select coalesce(p.parent_id, p.id) from public.platforms p where p.id = p_platform_id;
$$;

-- O jogo está na plataforma (qualquer plataforma dele, por família)?
create function private.stats_game_on_platform(p_user_game_id uuid, p_primary uuid, p_platform uuid)
returns boolean
language sql
stable
set search_path = ''
as $$
  select p_platform is null
    or private.platform_family(p_primary) = p_platform
    or p_primary = p_platform
    or exists (
      select 1 from public.user_game_platforms p
      where p.user_game_id = p_user_game_id and p.deleted_at is null
        and (p.platform_id = p_platform or private.platform_family(p.platform_id) = p_platform)
    );
$$;

-- ---------------------------------------------------------------------------
-- Stream virtual de eventos (doc 18 §5)
-- ---------------------------------------------------------------------------

create view public.v_journey_events
with (security_invoker = true)
as
  select s.user_id, s.user_game_id, 'SESSION'::text as event_type, s.local_date,
         'DAY'::public.date_precision as date_precision, s.origin, s.id as source_id,
         s.duration_seconds, s.platform_id, null::public.user_game_status as to_status,
         private.effective_visibility(ug.visibility, private.library_visibility(ug.user_id)) as effective_visibility
  from public.game_sessions s
  join public.user_games ug on ug.id = s.user_game_id and ug.deleted_at is null
  where s.deleted_at is null
  union all
  select c.user_id, c.user_game_id, 'COMPLETION', c.completed_on, c.date_precision, c.origin, c.id,
         c.duration_seconds, c.platform_id, null,
         private.effective_visibility(ug.visibility, private.library_visibility(ug.user_id), c.visibility)
  from public.game_completions c
  join public.user_games ug on ug.id = c.user_game_id and ug.deleted_at is null
  where c.deleted_at is null
  union all
  select e.user_id, e.user_game_id, 'STATUS_CHANGE', e.local_date, e.date_precision, e.origin, e.id,
         null, null, e.to_status,
         private.effective_visibility(ug.visibility, private.library_visibility(ug.user_id))
  from public.user_game_status_events e
  join public.user_games ug on ug.id = e.user_game_id and ug.deleted_at is null
  union all
  select m.user_id, m.user_game_id, 'MOMENT', m.occurred_on, m.date_precision, m.origin, m.id,
         null, null, null,
         private.effective_visibility(ug.visibility, private.library_visibility(ug.user_id), m.visibility)
  from public.game_moments m
  join public.user_games ug on ug.id = m.user_game_id and ug.deleted_at is null
  where m.deleted_at is null
  union all
  select k.user_id, k.user_game_id, 'CAPTURE', k.taken_on, k.date_precision, k.origin, k.id,
         null, null, null,
         private.effective_visibility(ug.visibility, private.library_visibility(ug.user_id), k.visibility)
  from public.captures k
  join public.user_games ug on ug.id = k.user_game_id and ug.deleted_at is null
  where k.deleted_at is null
  union all
  select a.user_id, a.user_game_id, 'GAME_ACHIEVEMENT', a.unlocked_on, a.date_precision, a.origin, a.id,
         null, null, null,
         private.effective_visibility(ug.visibility, private.library_visibility(ug.user_id))
  from public.user_game_achievements a
  join public.user_games ug on ug.id = a.user_game_id and ug.deleted_at is null
  where a.deleted_at is null;

comment on view public.v_journey_events is
  'Stream virtual da jornada (doc 18 §5). security_invoker: a RLS das fontes vale para quem consulta.';

revoke all on public.v_journey_events from public, anon, authenticated;
grant select on public.v_journey_events to authenticated;

-- Deltas de snapshots (regra 4): por fonte incluída (ADR-016), entre snapshots
-- consecutivos, na data do mais novo. O primeiro snapshot e o MANUAL não entram.
create function private.stats_snapshot_deltas(p_user_game_ids uuid[], p_include_imports boolean)
returns table (user_game_id uuid, as_of_date date, delta_seconds bigint)
language sql
stable
set search_path = ''
as $$
  with included as (
    select b.user_game_id, b.source
    from public.playtime_breakdown(p_user_game_ids) b
    where b.included and b.source not in ('SESSIONS', 'MANUAL')
  ),
  ordered as (
    select s.user_game_id, s.as_of_date, s.origin,
           s.total_seconds - lag(s.total_seconds) over (
             partition by s.user_game_id, s.source order by s.as_of, s.created_at
           ) as delta
    from public.playtime_snapshots s
    join included i on i.user_game_id = s.user_game_id and i.source = s.source::text
  )
  select o.user_game_id, o.as_of_date, o.delta
  from ordered o
  where o.delta > 0 and (p_include_imports or o.origin <> 'IMPORT');
$$;

-- ---------------------------------------------------------------------------
-- Fatos filtrados, base das RPCs (sessões e conclusões com jogo e plataforma).
-- ---------------------------------------------------------------------------

create function private.stats_sessions(
  p_owner uuid, p_platform_id uuid, p_genre_id uuid, p_status public.user_game_status,
  p_tracking_mode public.tracking_mode, p_include_imports boolean
)
returns table (
  id uuid, user_game_id uuid, local_date date, started_at timestamptz, tz text,
  duration_seconds integer, platform_family uuid
)
language sql
stable
set search_path = ''
as $$
  -- Plataforma padrão calculada uma vez por jogo, não por sessão.
  with g as (
    select x.id, private.platform_family(private.stats_game_platform(x.id, x.primary_platform_id)) as default_family
    from private.stats_scope(p_owner, p_genre_id, p_status, p_tracking_mode) x
  ),
  f as (
    select s.id, s.user_game_id, s.local_date, s.started_at, s.tz, s.duration_seconds,
           coalesce(coalesce(p.parent_id, p.id), g.default_family) as platform_family
    from g
    join public.game_sessions s on s.user_game_id = g.id and s.deleted_at is null
    left join public.platforms p on p.id = s.platform_id
    where (p_include_imports or s.origin <> 'IMPORT')
  )
  select * from f where p_platform_id is null or f.platform_family = p_platform_id;
$$;

-- Conclusões com ordinal derivado sobre TODAS as conclusões ativas do jogo
-- (regra 5): primeira = menor data do fato, sem data por último, desempate
-- pelo registro. Filtros não mudam o ordinal.
create function private.stats_completions_base(
  p_owner uuid, p_platform_id uuid, p_genre_id uuid, p_status public.user_game_status,
  p_tracking_mode public.tracking_mode, p_include_imports boolean
)
returns table (
  id uuid, user_game_id uuid, completed_on date, date_precision public.date_precision,
  kind public.completion_kind, mode public.play_mode, duration_seconds integer,
  rating smallint, platform_family uuid, ordinal bigint
)
language sql
stable
set search_path = ''
as $$
  with g as (
    select x.id, private.platform_family(private.stats_game_platform(x.id, x.primary_platform_id)) as default_family
    from private.stats_scope(p_owner, p_genre_id, p_status, p_tracking_mode) x
  ),
  all_completions as (
    select c.id, c.user_game_id, c.completed_on, c.date_precision, c.kind, c.mode,
           c.duration_seconds, c.rating, c.origin,
           coalesce(coalesce(p.parent_id, p.id), g.default_family) as platform_family,
           row_number() over (
             partition by c.user_game_id order by c.completed_on nulls last, c.created_at
           ) as ordinal
    from g
    join public.game_completions c on c.user_game_id = g.id and c.deleted_at is null
    left join public.platforms p on p.id = c.platform_id
  )
  select a.id, a.user_game_id, a.completed_on, a.date_precision, a.kind, a.mode,
         a.duration_seconds, a.rating, a.platform_family, a.ordinal
  from all_completions a
  where (p_include_imports or a.origin <> 'IMPORT')
    and (p_platform_id is null or a.platform_family = p_platform_id);
$$;

-- ---------------------------------------------------------------------------
-- stats_overview — panorama (doc 18 §3.2)
-- ---------------------------------------------------------------------------

create function public.stats_overview(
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
  v_lifetime boolean := p_from is null;
  v_result jsonb;
begin
  perform private.stats_check_period(p_from, p_to, 36600);

  with g as (
    select * from private.stats_scope(v_owner, p_genre_id, p_status, p_tracking_mode) x
    where private.stats_game_on_platform(x.id, x.primary_platform_id, p_platform_id)
  ),
  s as (
    select * from private.stats_sessions(v_owner, p_platform_id, p_genre_id, p_status, p_tracking_mode, p_include_imports)
  ),
  c as (
    select * from private.stats_completions_base(v_owner, p_platform_id, p_genre_id, p_status, p_tracking_mode, p_include_imports)
  ),
  d as (
    select * from private.stats_snapshot_deltas(array(select id from g), p_include_imports)
  ),
  lifetime as (
    select coalesce(sum(b.total_seconds) filter (where b.included), 0)::bigint as total,
           coalesce(sum(b.total_seconds) filter (where b.included and b.source = 'MANUAL'), 0)::bigint as declared
    from public.playtime_breakdown(array(select id from g)) b
  )
  select jsonb_build_object(
    'period', jsonb_build_object('from', p_from, 'to', p_to),
    'library', jsonb_build_object(
      'total', (select count(*) from g),
      'by_status', (select coalesce(jsonb_object_agg(x.status::text, x.n), '{}'::jsonb)
                    from (select g.status, count(*) as n from g group by g.status) x),
      'added_in_period', (select count(*) from g
                          where private.fits_period(g.added_on, g.added_precision, p_from, p_to))
    ),
    'playtime', jsonb_build_object(
      'sessions_seconds', (select coalesce(sum(s.duration_seconds), 0)
                           from s where private.fits_period(s.local_date, 'DAY', p_from, p_to)),
      'session_count', (select count(*) from s where private.fits_period(s.local_date, 'DAY', p_from, p_to)),
      'approx_seconds', (select coalesce(sum(d.delta_seconds), 0)
                         from d where private.fits_period(d.as_of_date, 'DAY', p_from, p_to)),
      -- Total da vida pela política da ADR-016 (inclui o declarado à mão).
      'lifetime_seconds', case when v_lifetime then (select total from lifetime) end,
      'declared_seconds', case when v_lifetime then (select declared from lifetime) end
    ),
    'completions', (
      select jsonb_build_object(
        'total', count(*) filter (where f),
        'unique_games', count(distinct c2.user_game_id) filter (where f),
        'first', count(*) filter (where f and c2.ordinal = 1),
        'replays', count(*) filter (where f and c2.ordinal > 1),
        'coop', count(*) filter (where f and c2.mode <> 'SOLO'),
        'outside', jsonb_build_object(
          'unknown', case when v_lifetime then 0 else count(*) filter (where c2.date_precision = 'UNKNOWN') end,
          'partial', count(*) filter (where private.overlaps_period(c2.completed_on, c2.date_precision, p_from, p_to))
        )
      )
      from (select c.*, private.fits_period(c.completed_on, c.date_precision, p_from, p_to) as f from c) c2
    )
  ) into v_result;

  return v_result;
end;
$$;

-- ---------------------------------------------------------------------------
-- stats_playtime — série de tempo, dia da semana e horário (só fatos datados)
-- ---------------------------------------------------------------------------

create function public.stats_playtime(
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
  v_from date := p_from;
  v_to date := p_to;
  v_result jsonb;
begin
  if p_bucket is null or p_bucket not in ('day', 'week', 'month', 'year') then
    raise exception 'bucket inválido' using errcode = '22023';
  end if;
  -- Dia: até 1 ano; semana: até 3 anos; mês e ano: até 100 anos (e vida toda).
  perform private.stats_check_period(
    p_from, p_to, case p_bucket when 'day' then 366 when 'week' then 1100 else 36600 end
  );
  if p_from is null and p_bucket in ('day', 'week') then
    raise exception 'série por dia ou semana exige período' using errcode = '22023';
  end if;

  -- Vida toda: a série vai da primeira à última sessão.
  if v_from is null then
    select min(x.local_date), max(x.local_date) into v_from, v_to
    from private.stats_sessions(v_owner, p_platform_id, p_genre_id, p_status, p_tracking_mode, p_include_imports) x;
  end if;

  with s as (
    select x.* from private.stats_sessions(v_owner, p_platform_id, p_genre_id, p_status, p_tracking_mode, p_include_imports) x
    where private.fits_period(x.local_date, 'DAY', p_from, p_to)
  ),
  d as (
    select x.* from private.stats_snapshot_deltas(
      array(select g.id from private.stats_scope(v_owner, p_genre_id, p_status, p_tracking_mode) g
            where private.stats_game_on_platform(g.id, g.primary_platform_id, p_platform_id)),
      p_include_imports
    ) x
    where private.fits_period(x.as_of_date, 'DAY', p_from, p_to)
  ),
  buckets as (
    select b::date as start
    from generate_series(
      date_trunc(p_bucket, coalesce(v_from, current_date)),
      date_trunc(p_bucket, coalesce(v_to, current_date)),
      ('1 ' || p_bucket)::interval
    ) b
  ),
  -- Agrega uma vez por bucket (em vez de varrer as sessões a cada bucket).
  s_by as (
    select date_trunc(p_bucket, s.local_date)::date as start,
           sum(s.duration_seconds) as seconds, count(*) as sessions
    from s group by 1
  ),
  d_by as (
    select date_trunc(p_bucket, d.as_of_date)::date as start, sum(d.delta_seconds) as seconds
    from d group by 1
  )
  select jsonb_build_object(
    'bucket', p_bucket,
    'period', jsonb_build_object('from', p_from, 'to', p_to),
    'series', (
      select coalesce(jsonb_agg(jsonb_build_object(
        'start', b.start,
        'seconds', coalesce(sb.seconds, 0),
        'sessions', coalesce(sb.sessions, 0),
        'approx_seconds', coalesce(db.seconds, 0)
      ) order by b.start), '[]'::jsonb)
      from buckets b
      left join s_by sb on sb.start = b.start
      left join d_by db on db.start = b.start
      where v_from is not null
    ),
    'total_seconds', (select coalesce(sum(duration_seconds), 0) from s),
    'approx_seconds', (select coalesce(sum(delta_seconds), 0) from d),
    'session_count', (select count(*) from s),
    'avg_session_seconds', (select coalesce(round(avg(duration_seconds)), 0) from s),
    'longest_session_seconds', (select coalesce(max(duration_seconds), 0) from s),
    -- ISO: 1 = segunda … 7 = domingo; pela data local da jogada.
    'by_weekday', (
      select jsonb_agg(jsonb_build_object('weekday', w, 'seconds', coalesce(x.seconds, 0)) order by w)
      from generate_series(1, 7) w
      left join (
        select extract(isodow from s.local_date)::int as weekday, sum(s.duration_seconds) as seconds
        from s group by 1
      ) x on x.weekday = w
    ),
    -- Hora local do início, só para sessões com início registrado.
    'by_hour', (
      select coalesce(jsonb_agg(jsonb_build_object('hour', h.hour, 'seconds', h.seconds) order by h.hour), '[]'::jsonb)
      from (
        select extract(hour from s.started_at at time zone s.tz)::int as hour, sum(s.duration_seconds) as seconds
        from s where s.started_at is not null group by 1
      ) h
    ),
    'sessions_without_start', (select count(*) from s where started_at is null)
  ) into v_result;

  return v_result;
end;
$$;

-- ---------------------------------------------------------------------------
-- stats_completions — série e quebras (regras 2 e 5)
-- ---------------------------------------------------------------------------

create function public.stats_completions(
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
    select date_trunc(p_bucket, inp.completed_on)::date as start, inp.ordinal
    from inp
    where inp.date_precision <> 'UNKNOWN'
      and (p_bucket = 'year' or inp.date_precision in ('DAY', 'MONTH'))
  )
  select jsonb_build_object(
    'bucket', p_bucket,
    'period', jsonb_build_object('from', p_from, 'to', p_to),
    'series', (
      select coalesce(jsonb_agg(jsonb_build_object(
        'start', x.start, 'total', x.total, 'first', x.first, 'replays', x.total - x.first
      ) order by x.start), '[]'::jsonb)
      from (select start, count(*) as total, count(*) filter (where ordinal = 1) as first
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
    -- Com quem mais concluiu (nomes são só do dono: RLS de completion_participants).
    'companions', (
      select coalesce(jsonb_agg(jsonb_build_object('name', x.name, 'count', x.n) order by x.n desc, x.name), '[]'::jsonb)
      from (
        select min(p.display_name) as name, count(distinct p.completion_id) as n
        from public.completion_participants p
        join inp on inp.id = p.completion_id
        where p.deleted_at is null and p.kind = 'GUEST'
        group by lower(p.display_name)
        order by count(distinct p.completion_id) desc, lower(p.display_name)
        limit 10
      ) x
    )
  ) into v_result;

  return v_result;
end;
$$;

-- ---------------------------------------------------------------------------
-- stats_distribution — gêneros, plataformas, lançamentos, status, modo
-- ---------------------------------------------------------------------------

create function public.stats_distribution(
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
  if p_dimension is null or p_dimension not in ('genre', 'platform', 'release_decade', 'status', 'tracking_mode') then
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
  s as (
    select x.* from private.stats_sessions(v_owner, p_platform_id, p_genre_id, p_status, p_tracking_mode, p_include_imports) x
    where private.fits_period(x.local_date, 'DAY', p_from, p_to)
  ),
  c as (
    select x.* from private.stats_completions_base(v_owner, p_platform_id, p_genre_id, p_status, p_tracking_mode, p_include_imports) x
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
      -- Plataforma: a do fato; para "games", todas as famílias do jogo.
      select pf.id::text, pf.name
      from public.platforms pf
      where p_dimension = 'platform' and (
        (f.platform_family is not null and pf.id = f.platform_family)
        or (f.platform_family is null and pf.id in (
          select private.platform_family(up.platform_id) from public.user_game_platforms up
          where up.user_game_id = g.id and up.deleted_at is null
          union
          select private.platform_family(g.primary_platform_id)
        ))
      )
      union all
      select null, null
      where p_dimension = 'platform' and f.platform_family is null and not exists (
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
    'multi_membership', p_dimension in ('genre', 'platform'),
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

-- ---------------------------------------------------------------------------
-- stats_rankings — top jogos/gêneros/plataformas por tempo, companhia, replays
-- ---------------------------------------------------------------------------

create function public.stats_rankings(
  p_kind text,
  p_user_id uuid default null,
  p_from date default null,
  p_to date default null,
  p_platform_id uuid default null,
  p_genre_id uuid default null,
  p_status public.user_game_status default null,
  p_tracking_mode public.tracking_mode default null,
  p_include_imports boolean default true,
  p_limit integer default 10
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
  if p_kind is null or p_kind not in (
    'top_games_by_time', 'top_genres_by_time', 'top_platforms_by_time', 'top_companions', 'most_replayed'
  ) then
    raise exception 'ranking inválido' using errcode = '22023';
  end if;
  if p_limit is null or p_limit < 1 or p_limit > 50 then
    raise exception 'limite entre 1 e 50' using errcode = '22023';
  end if;
  perform private.stats_check_period(p_from, p_to, 36600);

  if p_kind = 'top_games_by_time' then
    with g as (
      select x.* from private.stats_scope(v_owner, p_genre_id, p_status, p_tracking_mode) x
      where private.stats_game_on_platform(x.id, x.primary_platform_id, p_platform_id)
    ),
    t as (
      -- Vida toda: total da ADR-016. Período: sessões + deltas datados.
      select b.user_game_id, sum(b.total_seconds) filter (where b.included) as seconds
      from public.playtime_breakdown(array(select id from g)) b
      where p_from is null and p_platform_id is null
      group by b.user_game_id
      union all
      select s.user_game_id, sum(s.duration_seconds)
      from private.stats_sessions(v_owner, p_platform_id, p_genre_id, p_status, p_tracking_mode, p_include_imports) s
      where (p_from is not null or p_platform_id is not null)
        and private.fits_period(s.local_date, 'DAY', p_from, p_to)
      group by s.user_game_id
      union all
      select d.user_game_id, sum(d.delta_seconds)
      from private.stats_snapshot_deltas(array(select id from g), p_include_imports) d
      where p_from is not null and private.fits_period(d.as_of_date, 'DAY', p_from, p_to)
      group by d.user_game_id
    )
    select coalesce(jsonb_agg(jsonb_build_object(
      'user_game_id', x.user_game_id, 'title', gm.title, 'cover_url', gm.cover_url, 'value', x.seconds
    ) order by x.seconds desc, gm.title), '[]'::jsonb)
    into v_result
    from (select user_game_id, sum(seconds) as seconds from t group by user_game_id
          having sum(seconds) > 0 order by sum(seconds) desc limit p_limit) x
    join public.user_games ug on ug.id = x.user_game_id
    join public.games gm on gm.id = ug.game_id;

  elsif p_kind in ('top_genres_by_time', 'top_platforms_by_time') then
    select coalesce(jsonb_agg(jsonb_build_object('key', i ->> 'key', 'label', i ->> 'label', 'value', (i ->> 'value')::bigint)), '[]'::jsonb)
    into v_result
    from (
      select i from jsonb_array_elements(
        public.stats_distribution(
          case p_kind when 'top_genres_by_time' then 'genre' else 'platform' end, 'playtime',
          v_owner, p_from, p_to, p_platform_id, p_genre_id, p_status, p_tracking_mode, p_include_imports
        ) -> 'items'
      ) i
      limit p_limit
    ) x;

  elsif p_kind = 'top_companions' then
    select coalesce(
      (public.stats_completions('year', v_owner, p_from, p_to, p_platform_id, p_genre_id, p_status,
                                p_tracking_mode, p_include_imports) -> 'companions'),
      '[]'::jsonb
    ) into v_result;
    select coalesce(jsonb_agg(e), '[]'::jsonb) into v_result
    from (select e from jsonb_array_elements(v_result) e limit p_limit) x;

  else -- most_replayed
    select coalesce(jsonb_agg(jsonb_build_object(
      'user_game_id', x.user_game_id, 'title', gm.title, 'cover_url', gm.cover_url, 'value', x.n
    ) order by x.n desc, gm.title), '[]'::jsonb)
    into v_result
    from (
      select c.user_game_id, count(*) as n
      from private.stats_completions_base(v_owner, p_platform_id, p_genre_id, p_status, p_tracking_mode, p_include_imports) c
      where private.fits_period(c.completed_on, c.date_precision, p_from, p_to)
      group by c.user_game_id having count(*) > 1
      order by count(*) desc limit p_limit
    ) x
    join public.user_games ug on ug.id = x.user_game_id
    join public.games gm on gm.id = ug.game_id;
  end if;

  return jsonb_build_object('kind', p_kind, 'items', v_result);
end;
$$;

-- ---------------------------------------------------------------------------
-- stats_backlog — backlog ao longo do tempo, pausas e abandonos (regra 6)
-- ---------------------------------------------------------------------------

create function public.stats_backlog(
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
  ev as (
    select e.user_game_id, e.to_status, e.hold_reason,
           coalesce(case when e.date_precision <> 'UNKNOWN' then e.local_date end, (e.occurred_at at time zone 'UTC')::date) as on_date,
           e.occurred_at
    from public.user_game_status_events e
    join g on g.id = e.user_game_id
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
        select g.id, max(ev.on_date) filter (where ev.to_status = 'BACKLOG') as since
        from g left join ev on ev.user_game_id = g.id
        where g.status = 'BACKLOG' group by g.id
      ) x where x.since is not null
    ),
    'paused', (
      select coalesce(jsonb_agg(jsonb_build_object(
        'reason', x.hold_reason, 'count', x.n, 'avg_days', x.avg_days
      ) order by x.n desc), '[]'::jsonb)
      from (
        select g.hold_reason, count(*) as n,
               round(avg(current_date - (g.status_changed_at at time zone 'UTC')::date)) as avg_days
        from g where g.status = 'ON_HOLD' group by g.hold_reason
      ) x
    ),
    'paused_games', (
      select coalesce(jsonb_agg(jsonb_build_object(
        'user_game_id', x.id, 'title', x.title, 'reason', x.hold_reason, 'since', x.since
      ) order by x.since), '[]'::jsonb)
      from (
        select g.id, gm.title, g.hold_reason, (g.status_changed_at at time zone 'UTC')::date as since
        from g join public.games gm on gm.id = g.game_id
        where g.status = 'ON_HOLD' order by g.status_changed_at limit 20
      ) x
    ),
    'dropped', (
      select coalesce(jsonb_agg(jsonb_build_object('month', x.month, 'count', x.n) order by x.month), '[]'::jsonb)
      from (
        select date_trunc('month', ev.on_date)::date as month, count(*) as n
        from ev where ev.to_status = 'DROPPED' and ev.on_date between v_from and v_to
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

-- ---------------------------------------------------------------------------
-- activity_heatmap — dias ativos do ano (doc 18 §5)
-- ---------------------------------------------------------------------------

create function public.activity_heatmap(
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
      and (p_include_imports or e.origin <> 'IMPORT')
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
               'date', d.day, 'events', d.events, 'minutes', d.minutes, 'by_type', d.by_type
             ) order by d.day), '[]'::jsonb) from days d),
    'active_days', (select count(*) from days),
    'total_minutes', (select coalesce(sum(minutes), 0) from days),
    'longest_streak', (select coalesce(max(len), 0) from streaks),
    'excluded', jsonb_build_object(
      'imports', case when p_include_imports then 0
                 else (select count(*) from e where e.origin = 'IMPORT' and e.date_precision = 'DAY') end,
      'partial', (select count(*) from e where e.date_precision in ('MONTH', 'YEAR'))
    )
  ) into v_result;

  return v_result;
end;
$$;

-- ---------------------------------------------------------------------------
-- journey_milestones — marcos derivados (doc 18 §3.2)
-- ---------------------------------------------------------------------------

create function public.journey_milestones(p_user_id uuid default null)
returns jsonb
language plpgsql
stable
set search_path = ''
as $$
declare
  v_owner uuid := private.stats_owner(p_user_id);
  v_result jsonb;
begin
  with c as (
    select x.*, gm.title, gm.cover_url,
           row_number() over (order by x.completed_on nulls last, x.id) as n
    from private.stats_completions_base(v_owner, null, null, null, null, true) x
    join public.user_games ug on ug.id = x.user_game_id
    join public.games gm on gm.id = ug.game_id
  ),
  s as (
    select x.*, gm.title
    from private.stats_sessions(v_owner, null, null, null, null, true) x
    join public.user_games ug on ug.id = x.user_game_id
    join public.games gm on gm.id = ug.game_id
  )
  select jsonb_build_object(
    'completion_counts', (
      select coalesce(jsonb_agg(jsonb_build_object(
        'number', c.n, 'title', c.title, 'cover_url', c.cover_url,
        'date', c.completed_on, 'precision', c.date_precision
      ) order by c.n), '[]'::jsonb)
      from c where c.n in (1, 10, 25, 50, 100, 250, 500)
    ),
    'first_coop', (
      select jsonb_build_object('title', c.title, 'date', c.completed_on, 'precision', c.date_precision)
      from c where c.mode <> 'SOLO' order by c.n limit 1
    ),
    'longest_session', (
      select jsonb_build_object('title', s.title, 'date', s.local_date, 'seconds', s.duration_seconds)
      from s order by s.duration_seconds desc, s.local_date limit 1
    ),
    'first_per_platform', (
      select coalesce(jsonb_agg(jsonb_build_object(
        'platform', p.name, 'title', x.title, 'date', x.day
      ) order by x.day), '[]'::jsonb)
      from (
        select distinct on (platform_family) platform_family, title, local_date as day
        from s where platform_family is not null
        order by platform_family, local_date, id
      ) x join public.platforms p on p.id = x.platform_family
    ),
    'game_milestones', (
      select coalesce(jsonb_agg(jsonb_build_object(
        'title', x.game_title, 'moment', x.title, 'date', x.occurred_on, 'precision', x.date_precision
      ) order by x.occurred_on desc nulls last), '[]'::jsonb)
      from (
        select gm.title as game_title, m.title, m.occurred_on, m.date_precision
        from private.stats_scope(v_owner, null, null, null) g
        join public.game_moments m on m.user_game_id = g.id and m.deleted_at is null and m.type = 'MILESTONE'
        join public.games gm on gm.id = g.game_id
        order by m.occurred_on desc nulls last limit 20
      ) x
    )
  ) into v_result;
  return v_result;
end;
$$;

-- ---------------------------------------------------------------------------
-- year_recap — resumo do ano + comparação com o anterior (doc 18 §3.2)
-- ---------------------------------------------------------------------------

create function public.year_recap(p_year integer, p_user_id uuid default null)
returns jsonb
language plpgsql
stable
set search_path = ''
as $$
declare
  v_owner uuid := private.stats_owner(p_user_id);
  v_from date;
  v_to date;
begin
  if p_year is null or p_year < 1970 or p_year > extract(year from current_date)::int then
    raise exception 'ano inválido' using errcode = '22023';
  end if;
  v_from := make_date(p_year, 1, 1);
  v_to := make_date(p_year, 12, 31);

  return jsonb_build_object(
    'year', p_year,
    'overview', public.stats_overview(v_owner, v_from, v_to),
    'previous', public.stats_overview(v_owner, make_date(p_year - 1, 1, 1), make_date(p_year - 1, 12, 31)),
    'completions', public.stats_completions('month', v_owner, v_from, v_to),
    'playtime', public.stats_playtime('month', v_owner, v_from, v_to),
    'top_games', public.stats_rankings('top_games_by_time', v_owner, v_from, v_to, p_limit => 5) -> 'items',
    'top_genres', public.stats_rankings('top_genres_by_time', v_owner, v_from, v_to, p_limit => 5) -> 'items',
    'activity', public.activity_heatmap(p_year, v_owner) - 'days'
  );
end;
$$;

-- ---------------------------------------------------------------------------
-- Grants (ADR-038): auxiliares para quem as RPCs invoker usam; RPCs só para
-- authenticated (o perfil público decide anônimos na Etapa 6C).
-- ---------------------------------------------------------------------------

revoke execute on all functions in schema private from public;

grant execute on function
  private.partial_end(date, public.date_precision),
  private.fits_period(date, public.date_precision, date, date),
  private.overlaps_period(date, public.date_precision, date, date),
  private.stats_visibility(uuid),
  private.stats_owner(uuid),
  private.stats_check_period(date, date, integer),
  private.stats_scope(uuid, uuid, public.user_game_status, public.tracking_mode),
  private.stats_game_platform(uuid, uuid),
  private.platform_family(uuid),
  private.stats_game_on_platform(uuid, uuid, uuid),
  private.stats_snapshot_deltas(uuid[], boolean),
  private.stats_sessions(uuid, uuid, uuid, public.user_game_status, public.tracking_mode, boolean),
  private.stats_completions_base(uuid, uuid, uuid, public.user_game_status, public.tracking_mode, boolean)
to authenticated, service_role;

revoke all on function
  public.stats_overview(uuid, date, date, uuid, uuid, public.user_game_status, public.tracking_mode, boolean),
  public.stats_playtime(text, uuid, date, date, uuid, uuid, public.user_game_status, public.tracking_mode, boolean),
  public.stats_completions(text, uuid, date, date, uuid, uuid, public.user_game_status, public.tracking_mode, boolean),
  public.stats_distribution(text, text, uuid, date, date, uuid, uuid, public.user_game_status, public.tracking_mode, boolean, boolean),
  public.stats_rankings(text, uuid, date, date, uuid, uuid, public.user_game_status, public.tracking_mode, boolean, integer),
  public.stats_backlog(uuid, date, date, uuid, uuid, public.tracking_mode),
  public.activity_heatmap(integer, uuid, boolean),
  public.journey_milestones(uuid),
  public.year_recap(integer, uuid)
from public, anon;

grant execute on function
  public.stats_overview(uuid, date, date, uuid, uuid, public.user_game_status, public.tracking_mode, boolean),
  public.stats_playtime(text, uuid, date, date, uuid, uuid, public.user_game_status, public.tracking_mode, boolean),
  public.stats_completions(text, uuid, date, date, uuid, uuid, public.user_game_status, public.tracking_mode, boolean),
  public.stats_distribution(text, text, uuid, date, date, uuid, uuid, public.user_game_status, public.tracking_mode, boolean, boolean),
  public.stats_rankings(text, uuid, date, date, uuid, uuid, public.user_game_status, public.tracking_mode, boolean, integer),
  public.stats_backlog(uuid, date, date, uuid, uuid, public.tracking_mode),
  public.activity_heatmap(integer, uuid, boolean),
  public.journey_milestones(uuid),
  public.year_recap(integer, uuid)
to authenticated;
