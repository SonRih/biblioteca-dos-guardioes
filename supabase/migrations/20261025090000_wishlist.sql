-- Fase 7 / Etapa 7B — wishlist com preços manuais (ADR-034, ADR-048).
--
-- - wishlist_items [S]: jogo desejado (ainda não possuído), separado de
--   user_games. Preços só manuais; integração de preços é da Fase 11.
-- - Acréscimos ao doc 04 §9: platform_id (plataforma desejada) e paid_amount
--   (quanto pagou, informado no "Comprei").
-- - Visibilidade: padrão = wishlist_visibility; efetiva = item ∧ seção.
-- - convert_wishlist_item ("Comprei"): idempotente; cria o user_game pelo
--   add_to_library (ou reaproveita o que já existe) e mantém o item com
--   converted_at/converted_user_game_id.
-- - Lixeira: trash_wishlist_item; restore/purge/list_trash conhecem o item.

-- ---------------------------------------------------------------------------
-- Visibilidade
-- ---------------------------------------------------------------------------

create function private.wishlist_visibility(p_user_id uuid)
returns public.visibility
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce(
    (select s.wishlist_visibility from public.user_settings s where s.user_id = p_user_id),
    'PRIVATE'::public.visibility
  );
$$;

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
        when 'wishlist' then s.wishlist_visibility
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

-- ---------------------------------------------------------------------------
-- Tabela
-- ---------------------------------------------------------------------------

create table public.wishlist_items (
  id uuid primary key,
  user_id uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  game_id uuid not null references public.games (id) on delete restrict,
  priority smallint,
  note text,
  lowest_price_amount numeric(10, 2),
  lowest_price_on date,
  lowest_price_store text,
  accept_price_min numeric(10, 2),
  accept_price_max numeric(10, 2),
  current_price_amount numeric(10, 2),
  current_price_checked_at timestamptz,
  currency char(3) not null default 'BRL',
  platform_id uuid references public.platforms (id) on delete set null,
  paid_amount numeric(10, 2),
  converted_user_game_id uuid references public.user_games (id) on delete set null,
  converted_at timestamptz,
  visibility public.visibility not null default private.default_visibility(auth.uid(), 'wishlist'),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  client_created_at timestamptz,
  row_version integer not null default 1,
  server_seq bigint not null default 0,
  deleted_at timestamptz,
  deleted_batch_id uuid,
  origin public.data_origin not null default 'MANUAL',
  constraint wishlist_items_id_v7 check (private.uuid_is_v7(id)),
  constraint wishlist_items_priority check (priority between 1 and 3),
  constraint wishlist_items_note_length check (char_length(note) <= 1000),
  constraint wishlist_items_store_length check (char_length(lowest_price_store) <= 80),
  constraint wishlist_items_prices_non_negative check (
    coalesce(lowest_price_amount, 0) >= 0 and coalesce(accept_price_min, 0) >= 0
    and coalesce(accept_price_max, 0) >= 0 and coalesce(current_price_amount, 0) >= 0
    and coalesce(paid_amount, 0) >= 0
  ),
  constraint wishlist_items_accept_range check (
    accept_price_min is null or accept_price_max is null or accept_price_max >= accept_price_min
  ),
  constraint wishlist_items_currency check (currency ~ '^[A-Z]{3}$'),
  -- O user_game convertido pode sumir (SET NULL); a data da compra fica.
  constraint wishlist_items_converted check (converted_user_game_id is null or converted_at is not null),
  constraint wishlist_items_deleted_batch check (deleted_batch_id is null or deleted_at is not null)
);

comment on table public.wishlist_items is
  'Jogos desejados com preços manuais (ADR-034). Integrações futuras nunca sobrescrevem estes campos.';

create unique index wishlist_items_active_unique
  on public.wishlist_items (user_id, game_id) where deleted_at is null and converted_at is null;
create index wishlist_items_user_server_seq_idx on public.wishlist_items (user_id, server_seq);
create index wishlist_items_game_id_idx on public.wishlist_items (game_id);
create index wishlist_items_platform_id_idx on public.wishlist_items (platform_id);
create index wishlist_items_converted_user_game_id_idx on public.wishlist_items (converted_user_game_id);

-- O jogo precisa ser do catálogo ou um manual do próprio usuário (IDOR).
create function private.tg_wishlist_items_check()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not exists (
    select 1 from public.games g
    where g.id = new.game_id and (g.owner_user_id is null or g.owner_user_id = new.user_id)
  ) then
    raise exception 'jogo não encontrado' using errcode = 'foreign_key_violation';
  end if;
  return new;
end;
$$;

create trigger wishlist_items_check before insert or update of game_id on public.wishlist_items
  for each row execute function private.tg_wishlist_items_check();
create trigger wishlist_items_sync before insert or update on public.wishlist_items
  for each row execute function private.tg_sync_columns();

-- ---------------------------------------------------------------------------
-- RLS e grants
-- ---------------------------------------------------------------------------

alter table public.wishlist_items enable row level security;
revoke all on table public.wishlist_items from anon, authenticated;

grant select on table public.wishlist_items to anon, authenticated;
grant insert (
  id, user_id, game_id, priority, note, lowest_price_amount, lowest_price_on, lowest_price_store,
  accept_price_min, accept_price_max, current_price_amount, current_price_checked_at, currency,
  platform_id, visibility, client_created_at
) on table public.wishlist_items to authenticated;
grant update (
  priority, note, lowest_price_amount, lowest_price_on, lowest_price_store,
  accept_price_min, accept_price_max, current_price_amount, current_price_checked_at, currency,
  platform_id, visibility
) on table public.wishlist_items to authenticated;

create policy wishlist_items_select on public.wishlist_items
  for select to anon, authenticated
  using (
    user_id = (select auth.uid())
    or (
      deleted_at is null
      and private.can_view(
        user_id,
        private.effective_visibility(visibility, private.wishlist_visibility(user_id)),
        (select auth.uid())
      )
    )
  );

create policy wishlist_items_insert_own on public.wishlist_items
  for insert to authenticated
  with check (user_id = (select auth.uid()));

create policy wishlist_items_update_own on public.wishlist_items
  for update to authenticated
  using (user_id = (select auth.uid()) and deleted_at is null and converted_at is null)
  with check (user_id = (select auth.uid()));

-- ---------------------------------------------------------------------------
-- "Comprei" (ADR-034 item 2)
-- ---------------------------------------------------------------------------

create function public.convert_wishlist_item(
  p_item_id uuid,
  p_user_game_id uuid,
  p_status public.user_game_status default 'BACKLOG',
  p_platform_id uuid default null,
  p_paid_amount numeric default null
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := private.require_uid();
  v_item public.wishlist_items;
  v_existing uuid;
  v_tracking public.tracking_mode;
begin
  if p_status not in ('BACKLOG', 'PLAYING') then
    raise exception 'status inicial deve ser BACKLOG ou PLAYING' using errcode = '22023';
  end if;
  if p_paid_amount is not null and p_paid_amount < 0 then
    raise exception 'valor pago inválido' using errcode = '22023';
  end if;

  select * into v_item from public.wishlist_items w
  where w.id = p_item_id and w.user_id = v_uid and w.deleted_at is null
  for update;
  if not found then
    raise exception 'item não encontrado' using errcode = 'P0002';
  end if;
  if v_item.converted_at is not null then
    return v_item.converted_user_game_id;
  end if;

  -- Já está na biblioteca: só liga o item a ele (nada duplicado).
  select ug.id into v_existing from public.user_games ug
  where ug.user_id = v_uid and ug.game_id = v_item.game_id and ug.deleted_at is null
  limit 1;

  if v_existing is null then
    select g.tracking_hint into v_tracking from public.games g where g.id = v_item.game_id;
    perform public.add_to_library(
      p_user_game_id, v_item.game_id, p_status, null, coalesce(v_tracking, 'STORY'),
      case
        when coalesce(p_platform_id, v_item.platform_id) is null then '{}'::uuid[]
        else array[coalesce(p_platform_id, v_item.platform_id)]
      end
    );
    v_existing := p_user_game_id;
  end if;

  update public.wishlist_items
  set converted_at = pg_catalog.now(), converted_user_game_id = v_existing,
      paid_amount = coalesce(p_paid_amount, paid_amount)
  where id = p_item_id;

  return v_existing;
end;
$$;

-- Item para a lixeira (idempotente).
create function public.trash_wishlist_item(p_item_id uuid)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := private.require_uid();
  v_item public.wishlist_items;
  v_batch uuid := private.uuid_generate_v7();
begin
  select * into v_item from public.wishlist_items w
  where w.id = p_item_id and w.user_id = v_uid
  for update;
  if not found then
    raise exception 'item não encontrado' using errcode = 'P0002';
  end if;
  if v_item.deleted_at is not null then
    return v_item.deleted_batch_id;
  end if;
  update public.wishlist_items set deleted_at = pg_catalog.now(), deleted_batch_id = v_batch
  where id = p_item_id;
  return v_batch;
end;
$$;

-- ---------------------------------------------------------------------------
-- Lixeira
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
    'collections', 'collection_games', 'wishlist_items'
  ] loop
    execute pg_catalog.format(
      'select count(*) from public.%I where user_id = $1 and deleted_batch_id = $2 and deleted_at <= $3', v_table
    ) into v_count using v_uid, p_batch_id, v_limit;
    if v_count > 0 then
      raise exception 'prazo de 30 dias da lixeira expirou' using errcode = 'P0001';
    end if;

    -- Entradas de lista e itens de wishlist não voltam por cima de um ativo igual.
    if v_table = 'collection_games' then
      update public.collection_games d
      set deleted_at = null, deleted_batch_id = null
      where d.user_id = v_uid and d.deleted_batch_id = p_batch_id
        and not exists (
          select 1 from public.collection_games a
          where a.collection_id = d.collection_id and a.user_game_id = d.user_game_id and a.deleted_at is null
        );
    elsif v_table = 'wishlist_items' then
      update public.wishlist_items d
      set deleted_at = null, deleted_batch_id = null
      where d.user_id = v_uid and d.deleted_batch_id = p_batch_id
        and not exists (
          select 1 from public.wishlist_items a
          where a.user_id = d.user_id and a.game_id = d.game_id
            and a.deleted_at is null and a.converted_at is null and d.converted_at is null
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
    'collection_games', 'collections', 'wishlist_items',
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
    select 'collection', x.deleted_batch_id, x.deleted_at, null, x.name, 1 from public.collections x where x.deleted_at is not null
    union all
    select 'collection_game', x.deleted_batch_id, x.deleted_at, x.user_game_id, null, 5
      from public.collection_games x
      where x.deleted_at is not null and (
        exists (select 1 from public.collections c where c.deleted_batch_id = x.deleted_batch_id)
        or exists (select 1 from public.user_games u where u.deleted_batch_id = x.deleted_batch_id)
      )
    union all
    -- Item da wishlist: o título vem do jogo desejado (não há user_game).
    select 'wishlist_item', x.deleted_batch_id, x.deleted_at, null, g.title, 1
      from public.wishlist_items x join public.games g on g.id = x.game_id
      where x.deleted_at is not null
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
-- LGPD e grants
-- ---------------------------------------------------------------------------

insert into private.personal_data_registry (table_name, owner_column, in_export, deletion) values
  ('wishlist_items', 'user_id', true, 'CASCADE de profiles; lixeira: expurgo após 30 dias');

revoke execute on all functions in schema private from public;

grant execute on function private.wishlist_visibility(uuid) to anon, authenticated, service_role;

revoke all on function
  public.convert_wishlist_item(uuid, uuid, public.user_game_status, uuid, numeric),
  public.trash_wishlist_item(uuid)
from public, anon;

grant execute on function
  public.convert_wishlist_item(uuid, uuid, public.user_game_status, uuid, numeric),
  public.trash_wishlist_item(uuid)
to authenticated;
