-- Fase 14.3D — ideias do painel do amigo nas Estatísticas (ADR-078, doc 18 regras 33 e 34).
--
-- - stats_completion_years: anos lado a lado (conclusões, jogos, tempo para zerar, co-op e 100% por ano;
--   as sem data à parte).
-- - stats_completions_platforms: + tempo para zerar somado, slug e família do console (ícone genérico).
-- - stats_completion_games: grupo 'year' (cada cartão abre a lista).
-- SECURITY INVOKER, como as demais estatísticas: a RLS e private.stats_owner decidem o que se vê.

-- Anos lado a lado (14.3D, doc 18 regra 33): um cartão por ano com conclusões, do mais recente ao mais
-- antigo, e as sem data à parte. Dia, mês ou só o ano entram no ano. Respeita os filtros (plataforma,
-- gênero, status, modelo, importados) e a visibilidade, como stats_completions; não tem período (é a
-- vida toda, ano a ano).
create function public.stats_completion_years(
  p_user_id uuid default null,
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
  with c as (
    select x.*,
           case when x.date_precision = 'UNKNOWN' then null
                else pg_catalog.date_part('year', x.completed_on)::int end as y
    from private.stats_completions_base(v_owner, p_platform_id, p_genre_id, p_status, p_tracking_mode, p_include_imports) x
  ),
  per_year as (
    select c.y,
           count(*) as completions,
           count(distinct c.user_game_id) as games,
           coalesce(sum(c.duration_seconds), 0) as duration,
           count(c.duration_seconds) as with_duration,
           count(*) filter (where c.mode <> 'SOLO') as coop,
           count(*) filter (where c.kind = 'FULL') as full_count
    from c group by c.y
  )
  select jsonb_build_object(
    'years', (
      select coalesce(jsonb_agg(jsonb_build_object(
        'year', y, 'completions', completions, 'games', games, 'duration_seconds', duration,
        'with_duration', with_duration, 'coop', coop, 'full', full_count
      ) order by y desc), '[]'::jsonb)
      from (select * from per_year where y is not null order by y desc limit 100) t
    ),
    'undated', (
      select jsonb_build_object(
        'completions', completions, 'games', games, 'duration_seconds', duration,
        'with_duration', with_duration, 'coop', coop, 'full', full_count
      )
      from per_year where y is null
    )
  ) into v_result;
  return v_result;
end;
$$;

revoke all on function public.stats_completion_years(uuid, uuid, uuid, public.user_game_status, public.tracking_mode, boolean) from public, anon;
grant execute on function public.stats_completion_years(uuid, uuid, uuid, public.user_game_status, public.tracking_mode, boolean) to authenticated, service_role;

create or replace function public.stats_completions_platforms(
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

  -- 14.3D: também o tempo para zerar somado e a família (pc, playstation, xbox, nintendo, other) para o
  -- ícone genérico; o slug do console escolhe entre ícone de mesa e portátil.
  select coalesce(jsonb_agg(jsonb_build_object(
           'platform_id', x.pid, 'name', p.name, 'count', x.n,
           'duration_seconds', x.duration, 'with_duration', x.with_duration,
           'slug', case when p.owner_user_id is null then p.slug end,
           'family', case when p.id is null then null
                          when p.owner_user_id is not null then 'other'
                          else coalesce(f.slug, p.slug) end
         ) order by x.n desc, p.name nulls last), '[]'::jsonb)
  into v_result
  from (
    select case when p_detail = 'family' then c.platform_family
                else coalesce(gc.platform_id, private.stats_game_platform(ug.id, ug.primary_platform_id))
           end as pid,
           count(*) as n,
           coalesce(sum(c.duration_seconds), 0) as duration,
           count(c.duration_seconds) as with_duration
    from private.stats_completions_base(v_owner, p_platform_id, p_genre_id, p_status, p_tracking_mode, p_include_imports) c
    join public.game_completions gc on gc.id = c.id
    join public.user_games ug on ug.id = c.user_game_id
    where private.fits_period(c.completed_on, c.date_precision, p_from, p_to)
    group by 1
  ) x
  left join public.platforms p on p.id = x.pid
  left join public.platforms f on f.id = p.parent_id;

  return v_result;
end;
$$;

revoke all on function public.stats_completions_platforms(text, uuid, date, date, uuid, uuid, public.user_game_status, public.tracking_mode, boolean) from public, anon;
grant execute on function public.stats_completions_platforms(text, uuid, date, date, uuid, uuid, public.user_game_status, public.tracking_mode, boolean) to authenticated, service_role;

create or replace function public.stats_completion_games(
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
  if p_group = 'year' and nullif(p_key, '') is not null and p_key !~ '^[0-9]{4}
     ('total', 'first', 'replays', 'coop', 'kind', 'mode', 'platform', 'platform_family', 'companion', 'difficulty', 'year') then
    raise exception 'grupo inválido' using errcode = '22023';
  end if;
  perform private.stats_check_period(p_from, p_to, 36600);

  with c as (
    select x.*, gc.platform_id as specific_platform, gc.difficulty, ug.primary_platform_id, ug.id as ugid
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
      -- Dificuldade (14.3A): a chave sem maiúsculas e acentos; vazia = conclusões sem dificuldade.
      when 'difficulty' then private.difficulty_key(c.difficulty) is not distinct from nullif(p_key, '')
      -- Ano (14.3D): dia, mês ou só o ano entram no ano; a chave vazia lista as sem data.
      when 'year' then
        case when nullif(p_key, '') is null then c.date_precision = 'UNKNOWN'
             else c.date_precision <> 'UNKNOWN'
                  and pg_catalog.date_part('year', c.completed_on)::int = (p_key)::int end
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
$$; then
    raise exception 'ano inválido' using errcode = '22023';
  end if;
  if p_group is null or p_group not in
     ('total', 'first', 'replays', 'coop', 'kind', 'mode', 'platform', 'platform_family', 'companion', 'difficulty', 'year') then
    raise exception 'grupo inválido' using errcode = '22023';
  end if;
  perform private.stats_check_period(p_from, p_to, 36600);

  with c as (
    select x.*, gc.platform_id as specific_platform, gc.difficulty, ug.primary_platform_id, ug.id as ugid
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
      -- Dificuldade (14.3A): a chave sem maiúsculas e acentos; vazia = conclusões sem dificuldade.
      when 'difficulty' then private.difficulty_key(c.difficulty) is not distinct from nullif(p_key, '')
      -- Ano (14.3D): dia, mês ou só o ano entram no ano; a chave vazia lista as sem data.
      when 'year' then
        case when nullif(p_key, '') is null then c.date_precision = 'UNKNOWN'
             else c.date_precision <> 'UNKNOWN'
                  and pg_catalog.date_part('year', c.completed_on)::int = (p_key)::int end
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

revoke all on function public.stats_completion_games(text, text, uuid, date, date, uuid, uuid, public.user_game_status, public.tracking_mode, boolean) from public, anon;
grant execute on function public.stats_completion_games(text, text, uuid, date, date, uuid, uuid, public.user_game_status, public.tracking_mode, boolean) to authenticated, service_role;
