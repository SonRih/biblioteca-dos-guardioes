-- Fase 7 / Etapa 7A — listas pessoais (doc 04 §9, ADR-047).
--
-- - collections [S] e collection_games [S]: organização pessoal. Listas não
--   mudam status nem nada da jornada (ADR-012).
-- - Visibilidade: padrão = default_game_visibility do usuário; efetiva = a mais
--   restritiva entre a lista e a seção "biblioteca"; cada jogo da lista ainda
--   passa por can_view_user_game.
-- - Lixeira: trash_collection (lista + itens num lote), remove_from_collection
--   (um item, desfazível pelo lote), e o user_game que vai para a lixeira leva
--   junto as próprias entradas de lista (trigger), inclusive na fusão.
-- - restore_trash, purge_expired_trash e list_trash passam a conhecer as listas.

-- ---------------------------------------------------------------------------
-- Tabelas
-- ---------------------------------------------------------------------------

create table public.collections (
  id uuid primary key,
  user_id uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  name text not null,
  description text,
  sort_order integer not null default 0,
  visibility public.visibility not null default private.default_visibility(auth.uid(), 'collection'),
  -- Capa escolhida; nula = colagem automática das 4 primeiras capas.
  cover_user_game_id uuid references public.user_games (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  client_created_at timestamptz,
  row_version integer not null default 1,
  server_seq bigint not null default 0,
  deleted_at timestamptz,
  deleted_batch_id uuid,
  origin public.data_origin not null default 'MANUAL',
  constraint collections_id_v7 check (private.uuid_is_v7(id)),
  constraint collections_name_length check (char_length(btrim(name)) between 1 and 80),
  constraint collections_description_length check (char_length(description) <= 500),
  constraint collections_deleted_batch check (deleted_batch_id is null or deleted_at is not null)
);

comment on table public.collections is
  'Listas pessoais com nomes humanos (doc 04 §9). Organização apenas: não mudam status (ADR-012).';

create index collections_user_id_idx on public.collections (user_id, sort_order);
create index collections_user_server_seq_idx on public.collections (user_id, server_seq);
create index collections_cover_user_game_id_idx on public.collections (cover_user_game_id);

create table public.collection_games (
  id uuid primary key,
  user_id uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  collection_id uuid not null references public.collections (id) on delete cascade,
  user_game_id uuid not null references public.user_games (id) on delete cascade,
  position integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  client_created_at timestamptz,
  row_version integer not null default 1,
  server_seq bigint not null default 0,
  deleted_at timestamptz,
  deleted_batch_id uuid,
  origin public.data_origin not null default 'MANUAL',
  constraint collection_games_id_v7 check (private.uuid_is_v7(id)),
  constraint collection_games_position check (position >= 0),
  constraint collection_games_deleted_batch check (deleted_batch_id is null or deleted_at is not null)
);

create unique index collection_games_active_unique
  on public.collection_games (collection_id, user_game_id) where deleted_at is null;
create index collection_games_collection_position_idx on public.collection_games (collection_id, position);
create index collection_games_user_game_id_idx on public.collection_games (user_game_id);
create index collection_games_user_server_seq_idx on public.collection_games (user_id, server_seq);

-- ---------------------------------------------------------------------------
-- Visibilidade padrão: listas seguem o padrão dos jogos do usuário.
-- ---------------------------------------------------------------------------

create or replace function private.default_visibility(p_user_id uuid, p_kind text)
returns public.visibility
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce(
    (
      select case p_kind
        when 'game' then s.default_game_visibility
        when 'collection' then s.default_game_visibility
        when 'completion' then s.default_completion_visibility
        when 'moment' then s.default_moment_visibility
        when 'capture' then s.default_capture_visibility
      end
      from public.user_settings s
      where s.user_id = p_user_id
    ),
    'PRIVATE'::public.visibility
  );
$$;

-- Lista visível para quem olha: dono, ou ativa e permitida pela lista ∧ biblioteca.
create function private.can_view_collection(p_collection_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.collections c
    where c.id = p_collection_id
      and (
        c.user_id = (select auth.uid())
        or (
          c.deleted_at is null
          and private.can_view(
            c.user_id,
            private.effective_visibility(c.visibility, private.library_visibility(c.user_id)),
            (select auth.uid())
          )
        )
      )
  );
$$;

-- ---------------------------------------------------------------------------
-- Triggers: sincronização, coerência de dono (IDOR) e lixeira em cascata.
-- ---------------------------------------------------------------------------

create function private.tg_collections_check()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  new.name := btrim(new.name);
  if new.cover_user_game_id is not null and not exists (
    select 1 from public.user_games ug where ug.id = new.cover_user_game_id and ug.user_id = new.user_id
  ) then
    raise exception 'capa inválida' using errcode = 'foreign_key_violation';
  end if;
  return new;
end;
$$;

create function private.tg_collection_games_parent()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user_id uuid;
  v_deleted_at timestamptz;
begin
  select c.user_id, c.deleted_at into v_user_id, v_deleted_at
  from public.collections c
  where c.id = new.collection_id;

  if not found or v_user_id <> new.user_id then
    raise exception 'lista não encontrada' using errcode = 'foreign_key_violation';
  end if;
  if tg_op = 'INSERT' and v_deleted_at is not null then
    raise exception 'lista está na lixeira' using errcode = 'P0001';
  end if;
  return new;
end;
$$;

-- user_game na lixeira (trash_item ou fusão) leva junto as entradas de lista,
-- no mesmo lote: restaurar o jogo restaura a presença nas listas.
create function private.tg_user_games_trash_collection_entries()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if new.deleted_at is not null and old.deleted_at is null then
    update public.collection_games
    set deleted_at = new.deleted_at, deleted_batch_id = new.deleted_batch_id
    where user_game_id = new.id and deleted_at is null;
  end if;
  return null;
end;
$$;

create trigger collections_check before insert or update on public.collections
  for each row execute function private.tg_collections_check();
create trigger collections_sync before insert or update on public.collections
  for each row execute function private.tg_sync_columns();

create trigger collection_games_parent before insert or update of collection_id on public.collection_games
  for each row execute function private.tg_collection_games_parent();
create trigger collection_games_user_game_parent before insert or update of user_game_id on public.collection_games
  for each row execute function private.tg_check_user_game_parent();
create trigger collection_games_sync before insert or update on public.collection_games
  for each row execute function private.tg_sync_columns();

create trigger user_games_trash_collection_entries after update of deleted_at on public.user_games
  for each row execute function private.tg_user_games_trash_collection_entries();

-- ---------------------------------------------------------------------------
-- RLS e grants: leitura pela visibilidade; escrita só do dono e só nas
-- colunas concedidas; exclusão apenas pela lixeira (RPC).
-- ---------------------------------------------------------------------------

alter table public.collections enable row level security;
alter table public.collection_games enable row level security;

revoke all on table public.collections, public.collection_games from anon, authenticated;

grant select on table public.collections, public.collection_games to anon, authenticated;
grant insert (id, user_id, name, description, sort_order, visibility, cover_user_game_id, client_created_at)
  on table public.collections to authenticated;
grant update (name, description, sort_order, visibility, cover_user_game_id)
  on table public.collections to authenticated;
grant insert (id, user_id, collection_id, user_game_id, position, client_created_at)
  on table public.collection_games to authenticated;
grant update (position) on table public.collection_games to authenticated;

create policy collections_select on public.collections
  for select to anon, authenticated
  using (private.can_view_collection(id));

create policy collections_insert_own on public.collections
  for insert to authenticated
  with check (user_id = (select auth.uid()));

create policy collections_update_own on public.collections
  for update to authenticated
  using (user_id = (select auth.uid()) and deleted_at is null)
  with check (user_id = (select auth.uid()));

create policy collection_games_select on public.collection_games
  for select to anon, authenticated
  using (
    user_id = (select auth.uid())
    or (
      deleted_at is null
      and private.can_view_collection(collection_id)
      and private.can_view_user_game(user_game_id)
    )
  );

create policy collection_games_insert_own on public.collection_games
  for insert to authenticated
  with check (user_id = (select auth.uid()));

create policy collection_games_update_own on public.collection_games
  for update to authenticated
  using (user_id = (select auth.uid()) and deleted_at is null)
  with check (user_id = (select auth.uid()));

-- ---------------------------------------------------------------------------
-- RPCs
-- ---------------------------------------------------------------------------

-- Adiciona o jogo ao fim da lista. Idempotente: já presente → devolve a entrada.
create function public.add_to_collection(p_entry_id uuid, p_collection_id uuid, p_user_game_id uuid)
returns uuid
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_uid uuid := (select auth.uid());
  v_existing uuid;
begin
  if v_uid is null then
    raise exception 'autenticação necessária' using errcode = '42501';
  end if;
  select cg.id into v_existing
  from public.collection_games cg
  where cg.collection_id = p_collection_id and cg.user_game_id = p_user_game_id
    and cg.user_id = v_uid and cg.deleted_at is null;
  if found then
    return v_existing;
  end if;

  -- Trava a lista: duas adições simultâneas não pegam a mesma posição.
  perform 1 from public.collections c where c.id = p_collection_id and c.user_id = v_uid for update;

  insert into public.collection_games (id, user_id, collection_id, user_game_id, position)
  values (
    p_entry_id, v_uid, p_collection_id, p_user_game_id,
    coalesce((
      select max(cg.position) + 1 from public.collection_games cg
      where cg.collection_id = p_collection_id and cg.deleted_at is null
    ), 0)
  );
  return p_entry_id;
end;
$$;

-- Nova ordem manual: a lista completa dos user_game_id ativos, na ordem desejada.
create function public.reorder_collection(p_collection_id uuid, p_user_game_ids uuid[])
returns void
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_uid uuid := (select auth.uid());
begin
  perform 1 from public.collections c
  where c.id = p_collection_id and c.user_id = v_uid and c.deleted_at is null
  for update;
  if not found then
    raise exception 'lista não encontrada' using errcode = 'P0002';
  end if;

  if p_user_game_ids is null
     or cardinality(p_user_game_ids) <> (select count(distinct x) from unnest(p_user_game_ids) x)
     or (select array_agg(x order by x) from unnest(p_user_game_ids) x) is distinct from (
       select array_agg(cg.user_game_id order by cg.user_game_id)
       from public.collection_games cg
       where cg.collection_id = p_collection_id and cg.deleted_at is null
     ) then
    raise exception 'a nova ordem precisa conter exatamente os jogos da lista' using errcode = '22023';
  end if;

  update public.collection_games cg
  set position = o.ord - 1
  from unnest(p_user_game_ids) with ordinality as o (user_game_id, ord)
  where cg.collection_id = p_collection_id and cg.user_game_id = o.user_game_id
    and cg.deleted_at is null and cg.position <> o.ord - 1;
end;
$$;

-- Tira um jogo da lista (lixeira; o lote permite desfazer). Idempotente.
create function public.remove_from_collection(p_collection_id uuid, p_user_game_id uuid)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := private.require_uid();
  v_batch uuid := private.uuid_generate_v7();
begin
  update public.collection_games
  set deleted_at = pg_catalog.now(), deleted_batch_id = v_batch
  where collection_id = p_collection_id and user_game_id = p_user_game_id
    and user_id = v_uid and deleted_at is null;
  if not found then
    return null;
  end if;
  return v_batch;
end;
$$;

-- Lista inteira para a lixeira, com os itens ativos no mesmo lote. Idempotente.
create function public.trash_collection(p_collection_id uuid)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := private.require_uid();
  v_batch uuid := private.uuid_generate_v7();
  v_now timestamptz := pg_catalog.now();
  v_collection public.collections;
begin
  select * into v_collection from public.collections c
  where c.id = p_collection_id and c.user_id = v_uid
  for update;
  if not found then
    raise exception 'lista não encontrada' using errcode = 'P0002';
  end if;
  if v_collection.deleted_at is not null then
    return v_collection.deleted_batch_id;
  end if;

  update public.collections set deleted_at = v_now, deleted_batch_id = v_batch where id = p_collection_id;
  update public.collection_games set deleted_at = v_now, deleted_batch_id = v_batch
  where collection_id = p_collection_id and deleted_at is null;
  return v_batch;
end;
$$;

-- ---------------------------------------------------------------------------
-- Lixeira: restore_trash, purge_expired_trash e list_trash conhecem as listas.
-- ---------------------------------------------------------------------------

create or replace function public.restore_trash(p_batch_id uuid)
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := private.require_uid();
  v_limit timestamptz := pg_catalog.now() - interval '30 days';
  v_table text;
  v_count integer;
  v_total integer := 0;
begin
  if p_batch_id is null then
    raise exception 'lote obrigatório' using errcode = '22023';
  end if;

  foreach v_table in array array[
    'user_games', 'user_game_private_notes', 'user_game_platforms', 'game_sessions', 'game_completions',
    'completion_participants', 'game_moments', 'captures', 'user_game_achievements',
    'collections', 'collection_games'
  ] loop
    execute pg_catalog.format(
      'select count(*) from public.%I where user_id = $1 and deleted_batch_id = $2 and deleted_at <= $3', v_table
    ) into v_count using v_uid, p_batch_id, v_limit;
    if v_count > 0 then
      raise exception 'prazo de 30 dias da lixeira expirou' using errcode = 'P0001';
    end if;

    -- Uma entrada de lista não volta se o mesmo jogo já foi readicionado à lista.
    if v_table = 'collection_games' then
      update public.collection_games d
      set deleted_at = null, deleted_batch_id = null
      where d.user_id = v_uid and d.deleted_batch_id = p_batch_id
        and not exists (
          select 1 from public.collection_games a
          where a.collection_id = d.collection_id and a.user_game_id = d.user_game_id and a.deleted_at is null
        );
    else
      execute pg_catalog.format(
        'update public.%I set deleted_at = null, deleted_batch_id = null where user_id = $1 and deleted_batch_id = $2',
        v_table
      ) using v_uid, p_batch_id;
    end if;
    get diagnostics v_count = row_count;
    v_total := v_total + v_count;
  end loop;

  -- Pai ainda na lixeira: restaure o pai primeiro (o lote do pai traz os filhos dele).
  if exists (
    select 1 from public.user_games ug
    where ug.user_id = v_uid and ug.deleted_at is not null and (
      exists (select 1 from public.user_game_private_notes x where x.user_game_id = ug.id and x.deleted_at is null)
      or exists (select 1 from public.user_game_platforms x where x.user_game_id = ug.id and x.deleted_at is null)
      or exists (select 1 from public.game_sessions x where x.user_game_id = ug.id and x.deleted_at is null)
      or exists (select 1 from public.game_completions x where x.user_game_id = ug.id and x.deleted_at is null)
      or exists (select 1 from public.game_moments x where x.user_game_id = ug.id and x.deleted_at is null)
      or exists (select 1 from public.captures x where x.user_game_id = ug.id and x.deleted_at is null)
      or exists (select 1 from public.user_game_achievements x where x.user_game_id = ug.id and x.deleted_at is null)
      or exists (select 1 from public.collection_games x where x.user_game_id = ug.id and x.deleted_at is null)
    )
  ) or exists (
    select 1 from public.completion_participants p
    join public.game_completions c on c.id = p.completion_id
    where p.user_id = v_uid and p.deleted_at is null and c.deleted_at is not null
  ) or exists (
    select 1 from public.collection_games x
    join public.collections c on c.id = x.collection_id
    where x.user_id = v_uid and x.deleted_at is null and c.deleted_at is not null
  ) then
    raise exception 'o item pertence a um jogo, conclusão ou lista na lixeira; restaure-o primeiro'
      using errcode = 'P0001';
  end if;

  return v_total;
end;
$$;

create or replace function public.purge_expired_trash()
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_limit timestamptz := pg_catalog.now() - interval '30 days';
  v_table text;
  v_count integer;
  v_total integer := 0;
begin
  foreach v_table in array array[
    'collection_games', 'collections',
    'user_games', 'game_completions', 'completion_participants', 'user_game_private_notes',
    'user_game_platforms', 'game_sessions', 'game_moments', 'captures', 'user_game_achievements'
  ] loop
    execute pg_catalog.format('delete from public.%I where deleted_at < $1', v_table) using v_limit;
    get diagnostics v_count = row_count;
    v_total := v_total + v_count;
  end loop;
  return v_total;
end;
$$;

create or replace function public.list_trash()
returns table (
  batch_id uuid,
  deleted_at timestamptz,
  expires_at timestamptz,
  entity text,
  game_title text,
  item_count integer
)
language sql
stable
security invoker
set search_path = ''
as $$
  with items as (
    select 'user_game'::text as entity, x.deleted_batch_id, x.deleted_at, x.id as user_game_id,
           null::text as label, 1 as rank
      from public.user_games x where x.deleted_at is not null
    union all
    select 'completion', x.deleted_batch_id, x.deleted_at, x.user_game_id, null, 2 from public.game_completions x where x.deleted_at is not null
    union all
    select 'session', x.deleted_batch_id, x.deleted_at, x.user_game_id, null, 3 from public.game_sessions x where x.deleted_at is not null
    union all
    select 'moment', x.deleted_batch_id, x.deleted_at, x.user_game_id, null, 3 from public.game_moments x where x.deleted_at is not null
    union all
    select 'capture', x.deleted_batch_id, x.deleted_at, x.user_game_id, null, 3 from public.captures x where x.deleted_at is not null
    union all
    select 'achievement', x.deleted_batch_id, x.deleted_at, x.user_game_id, null, 3 from public.user_game_achievements x where x.deleted_at is not null
    union all
    select 'user_game_platform', x.deleted_batch_id, x.deleted_at, x.user_game_id, null, 3 from public.user_game_platforms x where x.deleted_at is not null
    union all
    select 'private_note', x.deleted_batch_id, x.deleted_at, x.user_game_id, null, 3 from public.user_game_private_notes x where x.deleted_at is not null
    union all
    select 'participant', p.deleted_batch_id, p.deleted_at, c.user_game_id, null, 4
      from public.completion_participants p join public.game_completions c on c.id = p.completion_id
      where p.deleted_at is not null
    union all
    -- Lista: o "título" é o nome da lista. Entradas soltas (jogo tirado da
    -- lista) se desfazem pelo aviso na tela e não aparecem aqui.
    select 'collection', x.deleted_batch_id, x.deleted_at, null, x.name, 1 from public.collections x where x.deleted_at is not null
    union all
    select 'collection_game', x.deleted_batch_id, x.deleted_at, x.user_game_id, null, 5
      from public.collection_games x
      where x.deleted_at is not null and (
        exists (select 1 from public.collections c where c.deleted_batch_id = x.deleted_batch_id)
        or exists (select 1 from public.user_games u where u.deleted_batch_id = x.deleted_batch_id)
      )
  ),
  ranked as (
    select i.*, pg_catalog.row_number() over (partition by i.deleted_batch_id order by i.rank) as pos,
           pg_catalog.count(*) over (partition by i.deleted_batch_id) as total
    from items i
    where i.deleted_at > pg_catalog.now() - interval '30 days'
  )
  select r.deleted_batch_id, r.deleted_at, r.deleted_at + interval '30 days', r.entity,
         coalesce(r.label, g.title), r.total::integer
  from ranked r
  left join public.user_games ug on ug.id = r.user_game_id
  left join public.games g on g.id = ug.game_id
  where r.pos = 1 and (r.label is not null or g.id is not null)
  order by r.deleted_at desc;
$$;

-- ---------------------------------------------------------------------------
-- LGPD: registro de dados pessoais (exportação e exclusão).
-- ---------------------------------------------------------------------------

insert into private.personal_data_registry (table_name, owner_column, in_export, deletion) values
  ('collections', 'user_id', true, 'CASCADE de profiles; lixeira: expurgo após 30 dias'),
  ('collection_games', 'user_id', true, 'CASCADE de profiles, da lista e do user_game; lixeira');

-- ---------------------------------------------------------------------------
-- Grants de funções
-- ---------------------------------------------------------------------------

revoke execute on all functions in schema private from public;

grant execute on function private.can_view_collection(uuid) to anon, authenticated, service_role;

revoke all on function
  public.add_to_collection(uuid, uuid, uuid),
  public.reorder_collection(uuid, uuid[]),
  public.remove_from_collection(uuid, uuid),
  public.trash_collection(uuid)
from public, anon;

grant execute on function
  public.add_to_collection(uuid, uuid, uuid),
  public.reorder_collection(uuid, uuid[]),
  public.remove_from_collection(uuid, uuid),
  public.trash_collection(uuid)
to authenticated;
