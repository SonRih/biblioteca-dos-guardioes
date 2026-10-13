-- Fase 4 / Etapa 4B — biblioteca (doc 07, ADR-012, ADR-016, ADR-027).
--
-- - playtime_breakdown: tempo por fonte com a política de total da ADR-016
--   (derivado, nunca armazenado; SECURITY INVOKER: RLS aplicada).
-- - my_library: a biblioteca do usuário numa consulta (filtros e ordenação no
--   cliente; bibliotecas pessoais têm centenas de itens).
-- - set_featured: jogo principal e secundários (featured_slot 1–4), troca atômica.

-- ---------------------------------------------------------------------------
-- Tempo de jogo por fonte (ADR-016)
--   total = Σ sessões + Σ (snapshot mais recente de cada fonte incluída)
--   - fonte agregadora (PLAYNITE) fica de fora quando há fonte específica,
--     salvo se o usuário forçar (forced_playtime_sources);
--   - o usuário pode excluir qualquer fonte (excluded_playtime_sources).
-- ---------------------------------------------------------------------------

create function public.playtime_breakdown(p_user_game_ids uuid[])
returns table (
  user_game_id uuid,
  source text,
  total_seconds bigint,
  as_of timestamptz,
  included boolean,
  auto_excluded boolean
)
language sql
stable
security invoker
set search_path = ''
as $$
  with ugs as (
    select ug.id, ug.excluded_playtime_sources, ug.forced_playtime_sources
    from public.user_games ug
    where ug.id = any (p_user_game_ids)
  ),
  latest as (
    select distinct on (s.user_game_id, s.source)
      s.user_game_id, s.source::text as source, s.total_seconds, s.as_of
    from public.playtime_snapshots s
    join ugs on ugs.id = s.user_game_id
    order by s.user_game_id, s.source, s.as_of desc, s.created_at desc
  ),
  snapshot_rows as (
    select
      l.user_game_id,
      l.source,
      l.total_seconds,
      l.as_of,
      -- Agregadora com fonte específica presente (e não forçada): fora por padrão.
      (l.source = 'PLAYNITE'
        and not ('PLAYNITE'::public.playtime_source = any (ugs.forced_playtime_sources))
        and exists (
          select 1 from latest o
          where o.user_game_id = l.user_game_id and o.source not in ('PLAYNITE', 'MANUAL')
        )) as auto_excluded,
      (l.source::public.playtime_source = any (ugs.excluded_playtime_sources)) as user_excluded
    from latest l
    join ugs on ugs.id = l.user_game_id
  ),
  sessions as (
    select gs.user_game_id, sum(gs.duration_seconds)::bigint as total_seconds, max(gs.ended_at) as as_of
    from public.game_sessions gs
    join ugs on ugs.id = gs.user_game_id
    where gs.deleted_at is null
    group by gs.user_game_id
  )
  select r.user_game_id, r.source, r.total_seconds, r.as_of,
         not r.auto_excluded and not r.user_excluded, r.auto_excluded
  from snapshot_rows r
  union all
  select s.user_game_id, 'SESSIONS', s.total_seconds, s.as_of, true, false
  from sessions s;
$$;

-- ---------------------------------------------------------------------------
-- Biblioteca do usuário
-- ---------------------------------------------------------------------------

create function public.my_library()
returns table (
  user_game_id uuid,
  game_id uuid,
  title text,
  cover_url text,
  banner_url text,
  first_release_on date,
  first_release_precision public.date_precision,
  is_manual boolean,
  status public.user_game_status,
  hold_reason public.hold_reason,
  status_note text,
  status_changed_at timestamptz,
  tracking_mode public.tracking_mode,
  featured_slot smallint,
  favorite boolean,
  rating smallint,
  progress_percent smallint,
  visibility public.visibility,
  added_on date,
  platform_ids uuid[],
  genre_ids uuid[],
  completion_count integer,
  playtime_seconds bigint,
  last_session_on date,
  last_activity_at timestamptz,
  created_at timestamptz
)
language sql
stable
security invoker
set search_path = ''
as $$
  with mine as (
    select ug.* from public.user_games ug
    where ug.user_id = (select auth.uid()) and ug.deleted_at is null
  ),
  playtime as (
    select b.user_game_id, sum(b.total_seconds) filter (where b.included)::bigint as seconds
    from public.playtime_breakdown(array(select id from mine)) b
    group by b.user_game_id
  )
  select
    m.id, g.id, g.title, g.cover_url, g.banner_url, g.first_release_on, g.first_release_precision,
    g.owner_user_id is not null,
    m.status, m.hold_reason, m.status_note, m.status_changed_at, m.tracking_mode, m.featured_slot,
    m.favorite, m.rating, m.progress_percent, m.visibility, m.added_on,
    array(select p.platform_id from public.user_game_platforms p
          where p.user_game_id = m.id and p.deleted_at is null order by p.created_at),
    array(select gg.genre_id from public.game_genres gg where gg.game_id = g.id
          order by gg.is_primary desc, gg.genre_id),
    (select count(*) from public.game_completions c where c.user_game_id = m.id and c.deleted_at is null)::integer,
    coalesce(pt.seconds, 0),
    (select max(s.local_date) from public.game_sessions s where s.user_game_id = m.id and s.deleted_at is null),
    greatest(
      m.status_changed_at,
      m.updated_at,
      (select max(s.created_at) from public.game_sessions s where s.user_game_id = m.id and s.deleted_at is null),
      (select max(c.created_at) from public.game_completions c where c.user_game_id = m.id and c.deleted_at is null)
    ),
    m.created_at
  from mine m
  join public.games g on g.id = m.game_id
  left join playtime pt on pt.user_game_id = m.id;
$$;

-- ---------------------------------------------------------------------------
-- Destaques (doc 07: 1 = jogo principal; 2–4 = secundários)
-- ---------------------------------------------------------------------------

-- p_slot nulo remove o destaque. Quem ocupava a posição perde o destaque.
create function public.set_featured(p_user_game_id uuid, p_slot smallint default null)
returns void
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_uid uuid := (select auth.uid());
begin
  if v_uid is null then
    raise exception 'autenticação necessária' using errcode = '42501';
  end if;
  if p_slot is not null and p_slot not between 1 and 4 then
    raise exception 'posição de destaque entre 1 e 4' using errcode = '22023';
  end if;
  if not exists (
    select 1 from public.user_games ug
    where ug.id = p_user_game_id and ug.user_id = v_uid and ug.deleted_at is null
  ) then
    raise exception 'jogo não encontrado na biblioteca' using errcode = 'P0002';
  end if;

  if p_slot is not null then
    update public.user_games set featured_slot = null
    where user_id = v_uid and featured_slot = p_slot and id <> p_user_game_id and deleted_at is null;
  end if;
  update public.user_games set featured_slot = p_slot where id = p_user_game_id;
end;
$$;

revoke all on function
  public.playtime_breakdown(uuid[]),
  public.my_library(),
  public.set_featured(uuid, smallint)
from public, anon, authenticated;

grant execute on function
  public.playtime_breakdown(uuid[]),
  public.my_library(),
  public.set_featured(uuid, smallint)
to authenticated;
