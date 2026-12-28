-- ADR-113 — O jogador ajusta as franquias e as listas aceitam jogos que ele ainda não tem.
--
-- A franquia continua sendo a do IGDB, global e escrita só pelo servidor. O ajuste é uma camada de cada
-- pessoa (`franchise_edits`): tirar um jogo, pôr outro, voltar ao automático. A busca no IGDB não mexe nela.

-- ---------------------------------------------------------------------------
-- 1. Ajustes de franquia
-- ---------------------------------------------------------------------------

create table public.franchise_edits (
  id uuid primary key default private.uuid_generate_v7(),
  user_id uuid not null references public.profiles (id) on delete cascade,
  franchise_id uuid not null references public.franchises (id) on delete cascade,
  action text not null,
  -- Tirado: o jogo da lista do IGDB ou, sem id de lá, o do catálogo. Posto: sempre o do catálogo.
  igdb_game_id bigint,
  game_id uuid references public.games (id) on delete cascade,
  created_at timestamptz not null default now(),
  constraint franchise_edits_id_v7 check (private.uuid_is_v7(id)),
  constraint franchise_edits_action check (action in ('HIDDEN', 'ADDED')),
  constraint franchise_edits_target check (
    num_nonnulls(igdb_game_id, game_id) = 1 and (action = 'HIDDEN' or game_id is not null)
  )
);
comment on table public.franchise_edits is
  'O que cada pessoa tirou ou pôs numa franquia (ADR-113). Só do dono; o catálogo não muda.';
create unique index franchise_edits_igdb_unique
  on public.franchise_edits (user_id, franchise_id, igdb_game_id) where igdb_game_id is not null;
create unique index franchise_edits_game_unique
  on public.franchise_edits (user_id, franchise_id, game_id) where game_id is not null;
create index franchise_edits_franchise_idx on public.franchise_edits (franchise_id);
create index franchise_edits_game_idx on public.franchise_edits (game_id);

alter table public.franchise_edits enable row level security;
revoke all on table public.franchise_edits from anon, authenticated;
grant select on table public.franchise_edits to authenticated;
create policy franchise_edits_select_own on public.franchise_edits
  for select to authenticated using (user_id = (select auth.uid()));

-- `p_in` falso tira o jogo da franquia; verdadeiro põe (ou devolve o que foi tirado).
create function public.set_franchise_game(
  p_franchise uuid, p_in boolean, p_igdb_game_id bigint default null, p_game_id uuid default null
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := private.require_uid();
  v_igdb bigint := p_igdb_game_id;
begin
  if p_in is null or num_nonnulls(p_igdb_game_id, p_game_id) = 0 then
    raise exception 'escolha um jogo' using errcode = '22023';
  end if;
  if not exists (select 1 from public.franchises f where f.id = p_franchise)
    -- Jogo manual de outra pessoa não existe para quem pede.
    or (p_game_id is not null and not exists (
      select 1 from public.games g where g.id = p_game_id and (g.owner_user_id is null or g.owner_user_id = v_uid)))
  then
    raise exception 'franquia ou jogo não encontrado' using errcode = 'P0002';
  end if;
  if v_igdb is null then
    select r.external_id::bigint into v_igdb from public.game_external_refs r
    where r.game_id = p_game_id and r.source = 'IGDB' and r.external_id ~ '^[0-9]{1,18}$'
    order by r.created_at limit 1;
  end if;

  if p_in then
    delete from public.franchise_edits e
    where e.user_id = v_uid and e.franchise_id = p_franchise and e.action = 'HIDDEN'
      and (e.igdb_game_id = v_igdb or e.game_id = p_game_id);
    if found or p_game_id is null then
      return;
    end if;
  else
    delete from public.franchise_edits e
    where e.user_id = v_uid and e.franchise_id = p_franchise and e.action = 'ADDED' and e.game_id = p_game_id;
    if found then
      return;
    end if;
  end if;

  if (select count(*) from public.franchise_edits e where e.user_id = v_uid) >= 1000 then
    raise exception 'limite de ajustes de franquia' using errcode = 'P0001';
  end if;
  insert into public.franchise_edits (user_id, franchise_id, action, igdb_game_id, game_id)
  values (
    v_uid, p_franchise, case when p_in then 'ADDED' else 'HIDDEN' end,
    case when p_in then null else v_igdb end,
    case when p_in or v_igdb is null then p_game_id end
  )
  on conflict do nothing;
end;
$$;

create function public.reset_franchise(p_franchise uuid)
returns void
language sql
security definer
set search_path = ''
as $$
  delete from public.franchise_edits e where e.user_id = private.require_uid() and e.franchise_id = p_franchise;
$$;

-- ---------------------------------------------------------------------------
-- 2. Os jogos de cada franquia para quem pede (base das duas leituras)
-- ---------------------------------------------------------------------------

-- Um jogo da biblioteca vale para a franquia se o IGDB o pôs nela, se está na lista dela (mesmo que a
-- busca o tenha posto em outra) ou se a pessoa o pôs. Assim nenhum jogo que ela tem aparece como "não tenho".
create function private.franchise_rows(p_franchise uuid default null)
returns table (
  franchise_id uuid, igdb_game_id text, game_id uuid, title text, own_title text, release_year smallint,
  released_on date, cover_url text, banner_url text, genres text[], platforms text[], developers text[],
  publishers text[], summary text, user_game_id uuid, status public.user_game_status, completed boolean,
  added boolean, hidden boolean
)
language sql
stable
security invoker
set search_path = ''
as $$
  with edits as (
    select e.* from public.franchise_edits e
    where e.user_id = (select auth.uid()) and (p_franchise is null or e.franchise_id = p_franchise)
  ),
  lib as (
    select ug.id as user_game_id, ug.status, g.id as game_id, g.title, g.cover_url, g.banner_url, g.first_release_on,
           gf.franchise_id, gf.base_igdb_id, i.igdb_id,
           exists (select 1 from public.game_completions c
                    where c.user_game_id = ug.id and c.deleted_at is null) as completed
    from public.user_games ug
    join public.games g on g.id = ug.game_id
    left join public.game_franchises gf on gf.game_id = g.id
    left join lateral (
      select r.external_id::bigint as igdb_id from public.game_external_refs r
      where r.game_id = g.id and r.source = 'IGDB' and r.external_id ~ '^[0-9]{1,18}$'
      order by r.created_at limit 1
    ) i on true
    where ug.user_id = (select auth.uid()) and ug.deleted_at is null
  ),
  fr as (
    select l.franchise_id from lib l
    where l.franchise_id is not null and (p_franchise is null or l.franchise_id = p_franchise)
    union
    select e.franchise_id from edits e
    union
    select f.id from public.franchises f where f.id = p_franchise
  ),
  found as (
    select fr.franchise_id, coalesce(l.base_igdb_id, l.igdb_id) as igdb_id, l.user_game_id, false as added
    from fr join lib l on l.franchise_id = fr.franchise_id
    union all
    select fm.franchise_id, fm.igdb_game_id, l.user_game_id, false
    from lib l
    join public.franchise_members fm on fm.igdb_game_id in (l.base_igdb_id, l.igdb_id)
    join fr on fr.franchise_id = fm.franchise_id
    union all
    select e.franchise_id, coalesce(l.base_igdb_id, l.igdb_id), l.user_game_id, true
    from edits e join lib l on l.game_id = e.game_id where e.action = 'ADDED'
  ),
  mine as (
    -- Duas edições do mesmo jogo contam uma vez; a zerada tem preferência.
    select distinct on (f.franchise_id, coalesce(f.igdb_id::text, f.user_game_id::text))
           f.franchise_id, f.igdb_id, f.added, l.user_game_id, l.status, l.game_id, l.title, l.cover_url,
           l.banner_url, l.first_release_on, l.completed
    from found f join lib l on l.user_game_id = f.user_game_id
    order by f.franchise_id, coalesce(f.igdb_id::text, f.user_game_id::text), l.completed desc, f.added, l.title,
             l.user_game_id
  ),
  rows as (
    select fm.franchise_id, fm.igdb_game_id as igdb_id, m.game_id, fm.title, m.title as own_title,
           fm.release_year, fm.released_on,
           coalesce(fm.cover_url, m.cover_url) as cover_url, coalesce(fm.banner_url, m.banner_url) as banner_url,
           array(select g.name from public.genres g where g.igdb_id = any (fm.genre_ids) order by g.name) as genres,
           fm.platforms, fm.developers, fm.publishers, fm.summary,
           m.user_game_id, m.status, coalesce(m.completed, false) as completed, false as added
    from fr
    join public.franchise_members fm on fm.franchise_id = fr.franchise_id
    left join mine m on m.franchise_id = fm.franchise_id and m.igdb_id = fm.igdb_game_id
    union all
    -- O que a pessoa tem, ou pôs à mão, e o IGDB não lista na franquia.
    select x.franchise_id, x.igdb_id, g.id, g.title, case when x.user_game_id is not null then g.title end,
           extract(year from g.first_release_on)::smallint, g.first_release_on, g.cover_url, g.banner_url,
           array(select n.name from public.game_genres gg join public.genres n on n.id = gg.genre_id
                 where gg.game_id = g.id order by n.name),
           '{}'::text[], coalesce(d.developers, '{}'), coalesce(d.publishers, '{}'), null,
           x.user_game_id, x.status, x.completed, x.added
    from (
      select m.franchise_id, m.igdb_id, m.game_id, m.user_game_id, m.status, m.completed, m.added from mine m
      union all
      select e.franchise_id, r.igdb_id, e.game_id, null, null, false, true
      from edits e
      left join lateral (
        select r.external_id::bigint as igdb_id from public.game_external_refs r
        where r.game_id = e.game_id and r.source = 'IGDB' and r.external_id ~ '^[0-9]{1,18}$'
        order by r.created_at limit 1
      ) r on true
      where e.action = 'ADDED' and not exists (select 1 from lib l where l.game_id = e.game_id)
    ) x
    join public.games g on g.id = x.game_id
    left join public.game_store_data d on d.game_id = g.id
    where not exists (
      select 1 from public.franchise_members fm
      where fm.franchise_id = x.franchise_id and fm.igdb_game_id = x.igdb_id)
  )
  select r.franchise_id, r.igdb_id::text, r.game_id, r.title, r.own_title, r.release_year, r.released_on,
         r.cover_url, r.banner_url, r.genres, r.platforms, r.developers, r.publishers, r.summary,
         r.user_game_id, r.status, r.completed, r.added,
         exists (select 1 from edits e
                  where e.franchise_id = r.franchise_id and e.action = 'HIDDEN'
                    and (e.igdb_game_id = r.igdb_id or e.game_id = r.game_id))
  from rows r;
$$;

create or replace function public.my_franchises()
returns jsonb
language sql
stable
security invoker
set search_path = ''
as $$
  with x as materialized (select * from private.franchise_rows())
  select coalesce(pg_catalog.jsonb_agg(item order by item ->> 'name'), '[]'::jsonb)
  from (
    select pg_catalog.jsonb_build_object(
      'id', f.id,
      'name', f.name,
      'kind', f.kind,
      'edited', exists (select 1 from public.franchise_edits e
                         where e.franchise_id = f.id and e.user_id = (select auth.uid())),
      'publishers', coalesce((
        select pg_catalog.jsonb_agg(p.name order by p.n desc, p.name) from (
          select n.name, count(*) as n
          from x cross join lateral pg_catalog.unnest(x.publishers) as n(name)
          where x.franchise_id = f.id and x.user_game_id is not null and not x.hidden
          group by n.name order by count(*) desc, n.name limit 2
        ) p
      ), '[]'::jsonb),
      'members', coalesce((
        select pg_catalog.jsonb_agg(pg_catalog.jsonb_build_object(
          'igdb_game_id', x.igdb_game_id, 'title', x.title, 'release_year', x.release_year,
          'cover_url', x.cover_url, 'user_game_id', x.user_game_id, 'status', x.status,
          'completed', x.completed
        ) order by x.release_year nulls last, x.title)
        from x where x.franchise_id = f.id and not x.hidden
      ), '[]'::jsonb)
    ) as item
    from (select distinct x.franchise_id from x) fr
    join public.franchises f on f.id = fr.franchise_id
  ) items;
$$;

create or replace function public.franchise_games(p_franchise uuid)
returns jsonb
language sql
stable
security invoker
set search_path = ''
as $$
  with wished as (
    select r.external_id as igdb_id
    from public.wishlist_items w
    join public.game_external_refs r on r.game_id = w.game_id and r.source = 'IGDB'
    where w.user_id = (select auth.uid()) and w.deleted_at is null and w.converted_at is null
  )
  select coalesce(pg_catalog.jsonb_agg(
    (pg_catalog.to_jsonb(x) - 'franchise_id') || pg_catalog.jsonb_build_object(
      'wished', exists (select 1 from wished w where w.igdb_id = x.igdb_game_id))
    order by x.release_year nulls last, x.released_on, x.title), '[]'::jsonb)
  from private.franchise_rows(p_franchise) x;
$$;

-- ---------------------------------------------------------------------------
-- 3. Listas com jogos que a pessoa ainda não tem
-- ---------------------------------------------------------------------------

create table public.collection_wanted (
  id uuid primary key default private.uuid_generate_v7(),
  user_id uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  collection_id uuid not null references public.collections (id) on delete cascade,
  game_id uuid not null references public.games (id) on delete cascade,
  created_at timestamptz not null default now(),
  constraint collection_wanted_id_v7 check (private.uuid_is_v7(id)),
  constraint collection_wanted_unique unique (collection_id, game_id)
);
comment on table public.collection_wanted is
  'Jogos de uma lista que o dono ainda não tem (ADR-113). Só do dono; viram `collection_games` quando ele os adiciona.';
create index collection_wanted_user_game_idx on public.collection_wanted (user_id, game_id);
create index collection_wanted_game_idx on public.collection_wanted (game_id);

alter table public.collection_wanted enable row level security;
revoke all on table public.collection_wanted from anon, authenticated;
grant select, delete on table public.collection_wanted to authenticated;
grant insert (collection_id, game_id) on table public.collection_wanted to authenticated;

create policy collection_wanted_select_own on public.collection_wanted
  for select to authenticated using (user_id = (select auth.uid()));
create policy collection_wanted_delete_own on public.collection_wanted
  for delete to authenticated using (user_id = (select auth.uid()));
-- As subconsultas passam pela RLS de quem escreve: lista própria e ativa, jogo que ele enxerga e não tem.
create policy collection_wanted_insert_own on public.collection_wanted
  for insert to authenticated
  with check (
    user_id = (select auth.uid())
    and exists (select 1 from public.collections c
                 where c.id = collection_id and c.user_id = (select auth.uid()) and c.deleted_at is null)
    and exists (select 1 from public.games g where g.id = game_id)
    and not exists (select 1 from public.user_games ug
                     where ug.game_id = collection_wanted.game_id and ug.user_id = (select auth.uid())
                       and ug.deleted_at is null)
  );

-- O jogo entrou na biblioteca: passa a ser um jogo comum das listas em que ele esperava.
create function private.tg_user_games_collection_wanted()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_collection uuid;
begin
  for v_collection in
    delete from public.collection_wanted w
    where w.user_id = new.user_id and w.game_id = new.game_id
    returning w.collection_id
  loop
    insert into public.collection_games (id, user_id, collection_id, user_game_id, position)
    select private.uuid_generate_v7(), new.user_id, c.id, new.id,
           coalesce((select max(cg.position) + 1 from public.collection_games cg
                      where cg.collection_id = c.id and cg.deleted_at is null), 0)
    from public.collections c where c.id = v_collection and c.deleted_at is null
    on conflict do nothing;
  end loop;
  return null;
end;
$$;
create trigger user_games_collection_wanted after insert on public.user_games
  for each row execute function private.tg_user_games_collection_wanted();

insert into private.personal_data_registry (table_name, owner_column, in_export, deletion) values
  ('franchise_edits', 'user_id', true, 'CASCADE de profiles'),
  ('collection_wanted', 'user_id', true, 'CASCADE de profiles e da lista');

-- ---------------------------------------------------------------------------
-- 4. Grants
-- ---------------------------------------------------------------------------

revoke all on function
  public.set_franchise_game(uuid, boolean, bigint, uuid), public.reset_franchise(uuid),
  private.franchise_rows(uuid), private.tg_user_games_collection_wanted()
from public, anon, authenticated;
grant execute on function
  public.set_franchise_game(uuid, boolean, bigint, uuid), public.reset_franchise(uuid), private.franchise_rows(uuid)
to authenticated, service_role;
