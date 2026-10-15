-- Fase 4.5 / Etapa 4.5B — importação sob demanda do IGDB (ADR-041, ADR-011 item 7).
--
-- 1. catalog_import_game: cria o jogo de catálogo a partir da fonte numa
--    transação (jogo, referência externa, gêneros, plataformas e relações com
--    jogos já no catálogo). Idempotente pela referência: se já existe, devolve
--    o jogo existente. Só a service role (Edge Function catalog-import).
-- 2. search_games: ordena pela relevância (a 4A ordenava pela coluna errada,
--    `related`, e não por `score`). Mesma assinatura e retorno.

-- ---------------------------------------------------------------------------
-- 1. Importação
-- ---------------------------------------------------------------------------

create function public.catalog_import_game(
  p_source public.external_source,
  p_external_id text,
  p_title text,
  p_first_release_precision public.date_precision,
  p_genre_ids uuid[],
  p_platform_ids uuid[],
  p_relations jsonb,
  p_url text default null,
  p_first_release_on date default null,
  p_cover_url text default null,
  p_banner_url text default null,
  p_tracking_hint public.tracking_mode default null
)
returns table (game_id uuid, created boolean)
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_game_id uuid;
  v_other uuid;
  v_primary_genre uuid;
  v_relation record;
begin
  if p_external_id is null or p_external_id !~ '^[1-9][0-9]{0,11}$' then
    raise exception 'referência externa inválida' using errcode = '22023';
  end if;
  if p_relations is not null and pg_catalog.jsonb_typeof(p_relations) <> 'array' then
    raise exception 'relações inválidas' using errcode = '22023';
  end if;

  -- Duas importações do mesmo jogo ao mesmo tempo: uma cria, a outra reaproveita.
  perform pg_catalog.pg_advisory_xact_lock(
    pg_catalog.hashtextextended('catalog_import:' || p_source::text || ':' || p_external_id, 0)
  );

  select r.game_id into v_game_id
  from public.game_external_refs r
  where r.source = p_source and r.external_id = p_external_id;
  if v_game_id is not null then
    return query select v_game_id, false;
    return;
  end if;

  -- Catálogo (owner nulo); created_by nulo: o catálogo não guarda quem importou.
  insert into public.games (
    title, first_release_on, first_release_precision, cover_url, banner_url, tracking_hint
  ) values (
    p_title, p_first_release_on, coalesce(p_first_release_precision, 'UNKNOWN'),
    p_cover_url, p_banner_url, p_tracking_hint
  )
  returning id into v_game_id;

  insert into public.game_external_refs (game_id, source, external_id, url)
  values (v_game_id, p_source, p_external_id, p_url);

  -- Gêneros na ordem da fonte (o primeiro é o principal); ids desconhecidos são ignorados.
  select g.id into v_primary_genre
  from unnest(coalesce(p_genre_ids, '{}')) with ordinality u (id, ordinality)
  join public.genres g on g.id = u.id
  order by u.ordinality
  limit 1;

  insert into public.game_genres (game_id, genre_id, is_primary)
  select distinct v_game_id, g.id, g.id = v_primary_genre
  from unnest(coalesce(p_genre_ids, '{}')) u (id)
  join public.genres g on g.id = u.id
  on conflict do nothing;

  insert into public.game_platforms (game_id, platform_id)
  select distinct v_game_id, p.id
  from unnest(coalesce(p_platform_ids, '{}')) u (id)
  join public.platforms p on p.id = u.id
  on conflict do nothing;

  -- Relações só com jogos que já estão no catálogo (pela referência da mesma fonte).
  for v_relation in
    select x.relation, x.direction, x.external_id
    from pg_catalog.jsonb_to_recordset(coalesce(p_relations, '[]'::jsonb))
      as x (relation text, direction text, external_id text)
    limit 50
  loop
    if v_relation.relation not in ('REMAKE_OF', 'REMASTER_OF', 'PORT_OF', 'EDITION_OF')
      or v_relation.direction not in ('to', 'from') then
      raise exception 'relação inválida' using errcode = '22023';
    end if;
    select r.game_id into v_other
    from public.game_external_refs r
    join public.games g on g.id = r.game_id and g.owner_user_id is null
    where r.source = p_source and r.external_id = v_relation.external_id;
    if v_other is not null and v_other <> v_game_id then
      insert into public.game_relations (from_game_id, to_game_id, relation_type)
      values (
        case when v_relation.direction = 'to' then v_game_id else v_other end,
        case when v_relation.direction = 'to' then v_other else v_game_id end,
        v_relation.relation::public.game_relation_type
      )
      on conflict do nothing;
    end if;
  end loop;

  return query select v_game_id, true;
end;
$$;

revoke all on function public.catalog_import_game(
  public.external_source, text, text, public.date_precision, uuid[], uuid[], jsonb,
  text, date, text, text, public.tracking_mode
) from public, anon, authenticated;

grant execute on function public.catalog_import_game(
  public.external_source, text, text, public.date_precision, uuid[], uuid[], jsonb,
  text, date, text, text, public.tracking_mode
) to service_role;

-- ---------------------------------------------------------------------------
-- 2. search_games: mais relevantes primeiro (score), depois o título.
-- ---------------------------------------------------------------------------

create or replace function public.search_games(p_query text, p_limit integer default 20)
returns table (
  id uuid,
  title text,
  first_release_on date,
  first_release_precision public.date_precision,
  cover_url text,
  tracking_hint public.tracking_mode,
  is_manual boolean,
  user_game_id uuid,
  related jsonb,
  score real
)
language sql
stable
security invoker
set search_path = ''
as $$
  with q as (
    select private.normalize_title(p_query) as term
  ),
  matches as (
    select g.*, extensions.word_similarity(q.term, g.normalized_title) as sim
    from public.games g, q
    where q.term <> ''
      and g.merged_into_game_id is null
      and (
        g.normalized_title like '%' || q.term || '%'
        or extensions.word_similarity(q.term, g.normalized_title) > 0.45
      )
  ),
  scored as (
    select
      m.*,
      (case when m.normalized_title = (select term from q) then 2 else 0 end
        + case when m.normalized_title like (select term from q) || '%' then 1 else 0 end
        + m.sim)::real as relevance
    from matches m
  )
  select
    s.id,
    s.title,
    s.first_release_on,
    s.first_release_precision,
    s.cover_url,
    s.tracking_hint,
    s.owner_user_id is not null,
    (select ug.id from public.user_games ug
      where ug.game_id = s.id and ug.user_id = (select auth.uid()) and ug.deleted_at is null),
    coalesce((
      select pg_catalog.jsonb_agg(pg_catalog.jsonb_build_object(
        'id', o.id, 'title', o.title, 'relation', r.relation_type,
        'direction', case when r.from_game_id = s.id then 'to' else 'from' end
      ) order by o.title)
      from public.game_relations r
      join public.games o on o.id = case when r.from_game_id = s.id then r.to_game_id else r.from_game_id end
      where r.from_game_id = s.id or r.to_game_id = s.id
    ), '[]'::jsonb),
    s.relevance
  from scored s
  order by s.relevance desc, s.title
  limit least(greatest(coalesce(p_limit, 20), 1), 50);
$$;
