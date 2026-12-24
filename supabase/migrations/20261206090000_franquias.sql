-- Fase 15.2 (ADR-088): Franquias vindas do IGDB.
--
-- - franchises / franchise_members: catálogo GLOBAL (sem dado pessoal), escrito só pelo servidor
--   (service role, via franchises_apply) com o que o IGDB informa: a franquia (ou, sem franquia, a
--   série/"collection") e os jogos lançados dela.
-- - game_franchises: a franquia principal de cada jogo do catálogo; franchise_id nulo = o IGDB foi
--   consultado e o jogo não tem franquia (não consulta de novo por 30 dias).
-- - A fila de atualização de preços (prices_refresh_targets) passa a incluir os jogos ainda sem
--   franquia consultada: a mesma busca diária preenche as franquias aos poucos.
-- - my_franchises: as franquias de que o usuário tem pelo menos um jogo, com o que ele tem e o que
--   zerou (derivado, nunca gravado).

create table public.franchises (
  id uuid primary key default private.uuid_generate_v7(),
  igdb_id bigint not null,
  kind text not null,
  name text not null,
  slug text,
  members_synced_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint franchises_kind check (kind in ('FRANCHISE', 'COLLECTION')),
  constraint franchises_name check (char_length(name) between 1 and 200),
  constraint franchises_slug check (slug is null or char_length(slug) <= 200),
  constraint franchises_igdb_unique unique (kind, igdb_id)
);

comment on table public.franchises is
  'Franquias/séries do IGDB (ADR-088): catálogo global, sem dado pessoal; escrito só pelo servidor.';

create trigger franchises_touch_timestamps before insert or update on public.franchises
  for each row execute function private.tg_touch_timestamps();

create table public.franchise_members (
  franchise_id uuid not null references public.franchises (id) on delete cascade,
  igdb_game_id bigint not null,
  title text not null,
  release_year smallint,
  cover_url text,
  primary key (franchise_id, igdb_game_id),
  constraint franchise_members_title check (char_length(title) between 1 and 300),
  constraint franchise_members_year check (release_year is null or release_year between 1950 and 2100),
  constraint franchise_members_cover check (
    cover_url is null or cover_url ~ '^https://images\.igdb\.com/igdb/image/upload/[A-Za-z0-9_/]+\.jpg$'
  )
);

comment on table public.franchise_members is
  'Jogos lançados de cada franquia segundo o IGDB (ADR-088). Substituídos a cada sincronização.';

create table public.game_franchises (
  game_id uuid primary key references public.games (id) on delete cascade,
  franchise_id uuid references public.franchises (id) on delete set null,
  checked_at timestamptz not null default now()
);

comment on table public.game_franchises is
  'Franquia principal de cada jogo do catálogo (ADR-088); franchise_id nulo = consultado, sem franquia.';

create index game_franchises_franchise_id_idx on public.game_franchises (franchise_id);

alter table public.franchises enable row level security;
alter table public.franchise_members enable row level security;
alter table public.game_franchises enable row level security;

revoke all on table public.franchises, public.franchise_members, public.game_franchises from anon, authenticated;
grant select on table public.franchises, public.franchise_members, public.game_franchises to authenticated;
grant select, insert, update, delete on table
  public.franchises, public.franchise_members, public.game_franchises
to service_role;

create policy franchises_select on public.franchises for select to authenticated using (true);
create policy franchise_members_select on public.franchise_members for select to authenticated using (true);
create policy game_franchises_select_catalog on public.game_franchises
  for select to authenticated
  using (exists (select 1 from public.games g where g.id = game_id and g.owner_user_id is null));

-- ---------------------------------------------------------------------------
-- Gravação (só o servidor)
-- ---------------------------------------------------------------------------

create function public.franchises_apply(p_items jsonb)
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
         or char_length(coalesce(v_fr ->> 'name', '')) not between 1 and 200 then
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

    insert into public.game_franchises (game_id, franchise_id, checked_at)
    values (v_game, v_franchise, pg_catalog.now())
    on conflict (game_id) do update set franchise_id = excluded.franchise_id, checked_at = excluded.checked_at;
    v_count := v_count + 1;
  end loop;
  return v_count;
end;
$$;

revoke all on function public.franchises_apply(jsonb) from public, anon, authenticated;
grant execute on function public.franchises_apply(jsonb) to service_role;

-- ---------------------------------------------------------------------------
-- Fila: jogos sem franquia consultada entram na mesma busca diária
-- ---------------------------------------------------------------------------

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
           (d.itad_checked_at is null or d.itad_checked_at < pg_catalog.now() - v_max) as need_itad,
           (i.igdb_id is not null and (gf.game_id is null or gf.checked_at < pg_catalog.now() - interval '30 days')) as need_franchise
    from w
    join public.games g on g.id = w.game_id and g.owner_user_id is null and g.merged_into_game_id is null
    left join public.game_store_data d on d.game_id = g.id
    left join public.game_franchises gf on gf.game_id = g.id
    left join lateral (
      select r.external_id as appid from public.game_external_refs r
      where r.game_id = g.id and r.source = 'STEAM' order by r.created_at limit 1
    ) s on true
    left join lateral (
      select r.external_id as igdb_id from public.game_external_refs r
      where r.game_id = g.id and r.source = 'IGDB' order by r.created_at limit 1
    ) i on true
  ),
  due as (select * from t where need_steam or need_itad or need_franchise)
  select pg_catalog.jsonb_build_object(
    'remaining', (select count(*) from due),
    'items', coalesce((
      select pg_catalog.jsonb_agg(pg_catalog.jsonb_build_object(
        'game_id', q.game_id, 'title', q.title, 'steam_appid', q.steam_appid,
        'itad_game_id', q.itad_game_id, 'need_steam', q.need_steam, 'need_itad', q.need_itad,
        'igdb_id', q.igdb_id, 'need_companies', q.need_companies and q.igdb_id is not null,
        'need_franchise', q.need_franchise
      ) order by q.pri, q.title, q.game_id)
      from (select * from due order by pri, title, game_id limit v_limit) q
    ), '[]'::jsonb)
  ) into v_result;
  return v_result;
end;
$$;

-- ---------------------------------------------------------------------------
-- Leitura: as franquias do usuário
-- ---------------------------------------------------------------------------

create function public.my_franchises()
returns jsonb
language sql
stable
security invoker
set search_path = ''
as $$
  with mine as (
    -- Jogos do usuário com a franquia principal e o id do IGDB.
    select ug.id as user_game_id, ug.status, g.id as game_id, g.title, gf.franchise_id,
           (select r.external_id from public.game_external_refs r
             where r.game_id = g.id and r.source = 'IGDB' order by r.created_at limit 1) as igdb_id,
           exists (select 1 from public.game_completions c
                    where c.user_game_id = ug.id and c.deleted_at is null) as completed
    from public.user_games ug
    join public.games g on g.id = ug.game_id
    join public.game_franchises gf on gf.game_id = g.id and gf.franchise_id is not null
    where ug.user_id = (select auth.uid()) and ug.deleted_at is null
  ),
  fr as (select distinct franchise_id from mine)
  select coalesce(pg_catalog.jsonb_agg(item order by item ->> 'name'), '[]'::jsonb)
  from (
    select pg_catalog.jsonb_build_object(
      'id', f.id,
      'name', f.name,
      'kind', f.kind,
      'publishers', coalesce((
        select pg_catalog.jsonb_agg(p.name order by p.n desc, p.name) from (
          select x.name, count(*) as n
          from mine m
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
          -- Jogos da franquia segundo o IGDB, com o que o usuário tem…
          select fm.igdb_game_id::text as igdb_game_id, fm.title, fm.release_year, fm.cover_url,
                 m.user_game_id, m.status, m.completed
          from public.franchise_members fm
          left join mine m on m.franchise_id = fm.franchise_id and m.igdb_id = fm.igdb_game_id::text
          where fm.franchise_id = f.id
          union all
          -- …e os jogos dele da franquia que não estão na lista (edições, lista ainda vazia).
          select m.igdb_id, m.title, null::smallint, null::text, m.user_game_id, m.status, m.completed
          from mine m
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

revoke all on function public.my_franchises() from public, anon;
grant execute on function public.my_franchises() to authenticated, service_role;
