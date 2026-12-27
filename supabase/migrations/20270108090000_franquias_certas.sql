-- ADR-109: a franquia certa de cada jogo.
--
-- - A franquia passa a ser a mais específica que aparece no título ("Batman: Arkham", e não "Batman"). Quem
--   decide é o servidor, com os dados do IGDB; aqui, os jogos já consultados voltam para a fila.
-- - game_franchises.base_igdb_id: quando a biblioteca tem uma edição (GOTY, Deluxe), o jogo da lista da
--   franquia que ela representa. Antes a edição contava como um jogo a mais e o original como "Não tenho".
-- - A busca de franquias sai da fila de preços, que anda no ritmo da Steam, e ganha fila própria.

alter table public.game_franchises
  add column base_igdb_id bigint;

comment on column public.game_franchises.base_igdb_id is
  'Jogo da franquia que esta edição representa (ADR-109); nulo = o próprio jogo.';

-- Todo mundo é consultado de novo com a regra nova. Até lá, vale o que já estava gravado.
update public.game_franchises set checked_at = pg_catalog.now() - interval '31 days';

-- A mesma função da ADR-088, com a edição.
create or replace function public.franchises_apply(p_items jsonb)
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_el jsonb;
  v_fr jsonb;
  v_game uuid;
  v_franchise uuid;
  v_member jsonb;
  v_count integer := 0;
begin
  if p_items is null or pg_catalog.jsonb_typeof(p_items) <> 'array'
     or pg_catalog.jsonb_array_length(p_items) not between 1 and 100 then
    raise exception 'lote inválido: de 1 a 100 jogos' using errcode = '22023';
  end if;

  for v_el in select value from pg_catalog.jsonb_array_elements(p_items) loop
    if pg_catalog.jsonb_typeof(v_el) <> 'object' or coalesce(v_el ->> 'game_id', '') !~ '^[0-9a-f-]{36}$' then
      raise exception 'item inválido' using errcode = '22023';
    end if;
    v_game := (v_el ->> 'game_id')::uuid;
    if not exists (select 1 from public.games g where g.id = v_game and g.owner_user_id is null) then
      raise exception 'jogo fora do catálogo' using errcode = 'P0002';
    end if;
    v_fr := v_el -> 'franchise';
    v_franchise := null;

    if v_fr is not null and pg_catalog.jsonb_typeof(v_fr) = 'object' then
      if coalesce(v_fr ->> 'igdb_id', '') !~ '^[0-9]{1,15}$'
         or (v_fr ->> 'kind') not in ('FRANCHISE', 'COLLECTION')
         or char_length(coalesce(v_fr ->> 'name', '')) not between 1 and 200
         or coalesce(v_fr ->> 'base_igdb_id', '0') !~ '^[0-9]{1,15}$' then
        raise exception 'franquia inválida' using errcode = '22023';
      end if;
      insert into public.franchises (igdb_id, kind, name, slug)
      values ((v_fr ->> 'igdb_id')::bigint, v_fr ->> 'kind', v_fr ->> 'name', left(v_fr ->> 'slug', 200))
      on conflict (kind, igdb_id) do update set name = excluded.name, slug = excluded.slug
      returning id into v_franchise;

      -- Lista de jogos: substitui a anterior quando veio (até 150).
      if pg_catalog.jsonb_typeof(v_fr -> 'members') = 'array' then
        if pg_catalog.jsonb_array_length(v_fr -> 'members') > 150 then
          raise exception 'franquia com jogos demais' using errcode = '22023';
        end if;
        delete from public.franchise_members m where m.franchise_id = v_franchise;
        for v_member in select value from pg_catalog.jsonb_array_elements(v_fr -> 'members') loop
          if coalesce(v_member ->> 'igdb_game_id', '') !~ '^[0-9]{1,15}$'
             or char_length(coalesce(v_member ->> 'title', '')) not between 1 and 300
             or (v_member ->> 'release_year' is not null and (v_member ->> 'release_year') !~ '^[0-9]{4}$')
             or (v_member ->> 'cover_url' is not null
                 and (v_member ->> 'cover_url') !~ '^https://images\.igdb\.com/igdb/image/upload/[A-Za-z0-9_/]+\.jpg$') then
            raise exception 'jogo da franquia inválido' using errcode = '22023';
          end if;
          insert into public.franchise_members (franchise_id, igdb_game_id, title, release_year, cover_url)
          values (v_franchise, (v_member ->> 'igdb_game_id')::bigint, v_member ->> 'title',
                  (v_member ->> 'release_year')::smallint, v_member ->> 'cover_url')
          on conflict (franchise_id, igdb_game_id) do update
            set title = excluded.title, release_year = excluded.release_year, cover_url = excluded.cover_url;
        end loop;
        update public.franchises set members_synced_at = pg_catalog.now() where id = v_franchise;
      end if;
    elsif v_fr is not null and pg_catalog.jsonb_typeof(v_fr) <> 'null' then
      raise exception 'franquia inválida' using errcode = '22023';
    end if;

    insert into public.game_franchises (game_id, franchise_id, base_igdb_id, checked_at)
    values (v_game, v_franchise, (v_fr ->> 'base_igdb_id')::bigint, pg_catalog.now())
    on conflict (game_id) do update set
      franchise_id = excluded.franchise_id, base_igdb_id = excluded.base_igdb_id, checked_at = excluded.checked_at;
    v_count := v_count + 1;
  end loop;
  return v_count;
end;
$$;

-- A mesma função da ADR-069: a franquia não faz mais parte da fila de preços.
create or replace function public.prices_refresh_targets(
  p_scope text default 'all',
  p_limit integer default 25,
  p_force boolean default false
)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_uid uuid := private.require_uid();
  v_limit integer := least(greatest(coalesce(p_limit, 25), 1), 50);
  v_max interval := case when coalesce(p_force, false) then interval '1 hour' else interval '1 day' end;
  v_result jsonb;
begin
  if p_scope is null or p_scope not in ('wishlist', 'library', 'all') then
    raise exception 'escopo inválido' using errcode = '22023';
  end if;
  with w as (
    select x.game_id, min(x.pri) as pri from (
      select wi.game_id, 0 as pri from public.wishlist_items wi
      where wi.user_id = v_uid and wi.deleted_at is null and wi.converted_at is null
        and p_scope in ('wishlist', 'all')
      union all
      select ug.game_id, 1 from public.user_games ug
      where ug.user_id = v_uid and ug.deleted_at is null and p_scope in ('library', 'all')
    ) x group by x.game_id
  ),
  t as (
    select g.id as game_id, w.pri, g.title, s.appid as steam_appid, d.itad_game_id, i.igdb_id,
           (d.game_id is null or (pg_catalog.cardinality(d.developers) = 0 and pg_catalog.cardinality(d.publishers) = 0)) as need_companies,
           (s.appid is not null and (d.steam_checked_at is null or d.steam_checked_at < pg_catalog.now() - v_max)) as need_steam,
           (d.itad_checked_at is null or d.itad_checked_at < pg_catalog.now() - v_max) as need_itad
    from w
    join public.games g on g.id = w.game_id and g.owner_user_id is null and g.merged_into_game_id is null
    left join public.game_store_data d on d.game_id = g.id
    left join lateral (
      select r.external_id as appid from public.game_external_refs r
      where r.game_id = g.id and r.source = 'STEAM' order by r.created_at limit 1
    ) s on true
    left join lateral (
      select r.external_id as igdb_id from public.game_external_refs r
      where r.game_id = g.id and r.source = 'IGDB' order by r.created_at limit 1
    ) i on true
  ),
  due as (select * from t where need_steam or need_itad)
  select pg_catalog.jsonb_build_object(
    'remaining', (select count(*) from due),
    'items', coalesce((
      select pg_catalog.jsonb_agg(pg_catalog.jsonb_build_object(
        'game_id', q.game_id, 'title', q.title, 'steam_appid', q.steam_appid,
        'itad_game_id', q.itad_game_id, 'need_steam', q.need_steam, 'need_itad', q.need_itad,
        'igdb_id', q.igdb_id, 'need_companies', q.need_companies and q.igdb_id is not null
      ) order by q.pri, q.title, q.game_id)
      from (select * from due order by pri, title, game_id limit v_limit) q
    ), '[]'::jsonb)
  ) into v_result;
  return v_result;
end;
$$;

create function public.franchise_refresh_targets(p_limit integer default 60)
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  with mine as (
    select ug.game_id from public.user_games ug
    where ug.user_id = private.require_uid() and ug.deleted_at is null
  ),
  due as (
    select g.id as game_id, g.title, i.igdb_id
    from mine
    join public.games g on g.id = mine.game_id and g.owner_user_id is null and g.merged_into_game_id is null
    join lateral (
      select r.external_id as igdb_id from public.game_external_refs r
      where r.game_id = g.id and r.source = 'IGDB' order by r.created_at limit 1
    ) i on true
    left join public.game_franchises gf on gf.game_id = g.id
    where gf.game_id is null or gf.checked_at < pg_catalog.now() - interval '30 days'
  )
  select pg_catalog.jsonb_build_object(
    'remaining', (select count(*) from due),
    'items', coalesce((
      select pg_catalog.jsonb_agg(pg_catalog.jsonb_build_object('game_id', q.game_id, 'igdb_id', q.igdb_id)
                                  order by q.title, q.game_id)
      from (select * from due order by title, game_id limit least(greatest(coalesce(p_limit, 60), 1), 100)) q
    ), '[]'::jsonb)
  );
$$;

comment on function public.franchise_refresh_targets(integer) is
  'Jogos da biblioteca de quem pede ainda sem franquia consultada, ou consultados há mais de 30 dias (ADR-109).';

revoke all on function public.franchise_refresh_targets(integer) from public, anon;
grant execute on function public.franchise_refresh_targets(integer) to authenticated, service_role;

-- Leitura: a edição ocupa o lugar do original, uma linha por jogo, e o que fica fora da lista tem capa e ano.
create or replace function public.my_franchises()
returns jsonb
language sql
stable
security invoker
set search_path = ''
as $$
  with mine as (
    select ug.id as user_game_id, ug.status, g.id as game_id, g.title, g.cover_url,
           extract(year from g.first_release_on)::smallint as release_year, gf.franchise_id,
           coalesce(gf.base_igdb_id::text, i.igdb_id) as igdb_id,
           exists (select 1 from public.game_completions c
                    where c.user_game_id = ug.id and c.deleted_at is null) as completed
    from public.user_games ug
    join public.games g on g.id = ug.game_id
    join public.game_franchises gf on gf.game_id = g.id and gf.franchise_id is not null
    left join lateral (
      select r.external_id as igdb_id from public.game_external_refs r
      where r.game_id = g.id and r.source = 'IGDB' order by r.created_at limit 1
    ) i on true
    where ug.user_id = (select auth.uid()) and ug.deleted_at is null
  ),
  one as (
    -- Duas edições do mesmo jogo contam uma vez; a zerada tem preferência.
    select distinct on (m.franchise_id, coalesce(m.igdb_id, m.user_game_id::text)) m.*
    from mine m
    order by m.franchise_id, coalesce(m.igdb_id, m.user_game_id::text), m.completed desc, m.title, m.user_game_id
  ),
  fr as (select distinct franchise_id from one)
  select coalesce(pg_catalog.jsonb_agg(item order by item ->> 'name'), '[]'::jsonb)
  from (
    select pg_catalog.jsonb_build_object(
      'id', f.id,
      'name', f.name,
      'kind', f.kind,
      'publishers', coalesce((
        select pg_catalog.jsonb_agg(p.name order by p.n desc, p.name) from (
          select x.name, count(*) as n
          from one m
          join public.game_store_data d on d.game_id = m.game_id
          cross join lateral pg_catalog.unnest(d.publishers) as x(name)
          where m.franchise_id = f.id
          group by x.name order by count(*) desc, x.name limit 2
        ) p
      ), '[]'::jsonb),
      'members', coalesce((
        select pg_catalog.jsonb_agg(pg_catalog.jsonb_build_object(
          'igdb_game_id', u.igdb_game_id, 'title', u.title, 'release_year', u.release_year,
          'cover_url', u.cover_url, 'user_game_id', u.user_game_id, 'status', u.status,
          'completed', coalesce(u.completed, false)
        ) order by u.release_year nulls last, u.title)
        from (
          select fm.igdb_game_id::text as igdb_game_id, fm.title, fm.release_year,
                 coalesce(fm.cover_url, m.cover_url) as cover_url, m.user_game_id, m.status, m.completed
          from public.franchise_members fm
          left join one m on m.franchise_id = fm.franchise_id and m.igdb_id = fm.igdb_game_id::text
          where fm.franchise_id = f.id
          union all
          select m.igdb_id, m.title, m.release_year, m.cover_url, m.user_game_id, m.status, m.completed
          from one m
          where m.franchise_id = f.id
            and not exists (
              select 1 from public.franchise_members fm
              where fm.franchise_id = f.id and fm.igdb_game_id::text = m.igdb_id
            )
        ) u
      ), '[]'::jsonb)
    ) as item
    from fr
    join public.franchises f on f.id = fr.franchise_id
  ) rows;
$$;
