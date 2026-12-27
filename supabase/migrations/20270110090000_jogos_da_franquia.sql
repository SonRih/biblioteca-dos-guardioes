-- ADR-110: a janela da franquia mostra cada jogo com capa e detalhes, mesmo fora da biblioteca.
--
-- - franchise_members ganha o que o IGDB já devolve na mesma consulta: data, banner, gêneros, plataformas,
--   empresas e sinopse. Continua catálogo global, escrito só pelo servidor.
-- - franchise_games(id): os jogos de uma franquia com esses detalhes e a situação de quem pede.
-- - Todos são consultados de novo: a escolha da série também mudou (um nível abaixo da franquia).

alter table public.franchise_members
  add column released_on date,
  add column banner_url text,
  add column genre_ids integer[] not null default '{}',
  add column platforms text[] not null default '{}',
  add column developers text[] not null default '{}',
  add column publishers text[] not null default '{}',
  add column summary text,
  add constraint franchise_members_banner check (
    banner_url is null or banner_url ~ '^https://images\.igdb\.com/igdb/image/upload/[A-Za-z0-9_/]+\.jpg$'),
  add constraint franchise_members_summary check (summary is null or char_length(summary) <= 2000),
  add constraint franchise_members_lists check (
    cardinality(genre_ids) <= 20 and cardinality(platforms) <= 40
    and cardinality(developers) <= 10 and cardinality(publishers) <= 10);

update public.game_franchises set checked_at = pg_catalog.now() - interval '31 days';

-- Lista de textos curtos de um campo JSON; o que não for lista vira vazio.
create function private.jsonb_texts(p_value jsonb)
returns text[]
language sql
immutable
set search_path = ''
as $$
  select case when pg_catalog.jsonb_typeof(p_value) = 'array'
    then array(select left(t, 100) from pg_catalog.jsonb_array_elements_text(p_value) with ordinality as x(t, n) order by n)
    else '{}'::text[] end;
$$;
revoke all on function private.jsonb_texts(jsonb) from public, anon, authenticated;

-- A mesma função da ADR-109, com os detalhes.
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
             or (v_member ->> 'released_on' is not null and (v_member ->> 'released_on') !~ '^[0-9]{4}-[0-9]{2}-[0-9]{2}$')
             or (v_member ->> 'banner_url' is not null
                 and (v_member ->> 'banner_url') !~ '^https://images\.igdb\.com/igdb/image/upload/[A-Za-z0-9_/]+\.jpg$')
             or (v_member ->> 'cover_url' is not null
                 and (v_member ->> 'cover_url') !~ '^https://images\.igdb\.com/igdb/image/upload/[A-Za-z0-9_/]+\.jpg$') then
            raise exception 'jogo da franquia inválido' using errcode = '22023';
          end if;
          insert into public.franchise_members (
            franchise_id, igdb_game_id, title, release_year, cover_url,
            released_on, banner_url, genre_ids, platforms, developers, publishers, summary)
          values (v_franchise, (v_member ->> 'igdb_game_id')::bigint, v_member ->> 'title',
                  (v_member ->> 'release_year')::smallint, v_member ->> 'cover_url',
                  (v_member ->> 'released_on')::date, v_member ->> 'banner_url',
                  private.jsonb_texts(v_member -> 'genre_ids')::integer[], private.jsonb_texts(v_member -> 'platforms'),
                  private.jsonb_texts(v_member -> 'developers'), private.jsonb_texts(v_member -> 'publishers'),
                  left(v_member ->> 'summary', 2000))
          on conflict (franchise_id, igdb_game_id) do nothing;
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

create function public.franchise_games(p_franchise uuid)
returns jsonb
language sql
stable
security invoker
set search_path = ''
as $$
  with mine as (
    select distinct on (coalesce(m.igdb_id, m.user_game_id::text)) m.*
    from (
      select ug.id as user_game_id, ug.status, g.id as game_id, g.title, g.cover_url, g.banner_url,
             g.first_release_on, coalesce(gf.base_igdb_id::text, i.igdb_id) as igdb_id,
             exists (select 1 from public.game_completions c
                      where c.user_game_id = ug.id and c.deleted_at is null) as completed
      from public.user_games ug
      join public.games g on g.id = ug.game_id
      join public.game_franchises gf on gf.game_id = g.id and gf.franchise_id = p_franchise
      left join lateral (
        select r.external_id as igdb_id from public.game_external_refs r
        where r.game_id = g.id and r.source = 'IGDB' order by r.created_at limit 1
      ) i on true
      where ug.user_id = (select auth.uid()) and ug.deleted_at is null
    ) m
    order by coalesce(m.igdb_id, m.user_game_id::text), m.completed desc, m.title, m.user_game_id
  ),
  wished as (
    select r.external_id as igdb_id
    from public.wishlist_items w
    join public.game_external_refs r on r.game_id = w.game_id and r.source = 'IGDB'
    where w.user_id = (select auth.uid()) and w.deleted_at is null and w.converted_at is null
  ),
  rows as (
    select fm.igdb_game_id::text as igdb_game_id, fm.title, fm.release_year, fm.released_on,
           coalesce(fm.cover_url, m.cover_url) as cover_url, coalesce(fm.banner_url, m.banner_url) as banner_url,
           array(select g.name from public.genres g where g.igdb_id = any (fm.genre_ids) order by g.name) as genres,
           fm.platforms, fm.developers, fm.publishers, fm.summary,
           m.user_game_id, m.title as own_title, m.status, coalesce(m.completed, false) as completed
    from public.franchise_members fm
    left join mine m on m.igdb_id = fm.igdb_game_id::text
    where fm.franchise_id = p_franchise
    union all
    -- O que a pessoa tem e o IGDB não lista na franquia.
    select m.igdb_id, m.title, extract(year from m.first_release_on)::smallint, m.first_release_on,
           m.cover_url, m.banner_url,
           array(select g.name from public.game_genres gg join public.genres g on g.id = gg.genre_id
                 where gg.game_id = m.game_id order by g.name),
           '{}'::text[], coalesce(d.developers, '{}'), coalesce(d.publishers, '{}'), null,
           m.user_game_id, m.title, m.status, m.completed
    from mine m
    left join public.game_store_data d on d.game_id = m.game_id
    where not exists (
      select 1 from public.franchise_members fm
      where fm.franchise_id = p_franchise and fm.igdb_game_id::text = m.igdb_id)
  )
  select coalesce(pg_catalog.jsonb_agg(
    pg_catalog.to_jsonb(r) || pg_catalog.jsonb_build_object(
      'wished', exists (select 1 from wished w where w.igdb_id = r.igdb_game_id))
    order by r.release_year nulls last, r.released_on, r.title), '[]'::jsonb)
  from rows r;
$$;

comment on function public.franchise_games(uuid) is
  'Jogos de uma franquia com detalhes do IGDB e a situação de quem pede (ADR-110).';
revoke all on function public.franchise_games(uuid) from public, anon;
grant execute on function public.franchise_games(uuid) to authenticated, service_role;
