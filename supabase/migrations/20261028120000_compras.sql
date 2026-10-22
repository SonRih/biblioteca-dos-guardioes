-- Fase 8.5 / Etapa 8.5C — compras por cópia e custo por hora (ADR-053, doc 18 regras 14–18).
--
-- - game_purchases [S]: o preço pago é da cópia, não do jogo; várias por jogo.
--   Privado do dono (sem leitura por terceiros nem anônimo). Compras não geram XP.
-- - Lixeira: trash_item('purchase'); o jogo na lixeira leva as compras no lote.
-- - convert_wishlist_item ("Comprei") cria a compra a partir de paid_amount;
--   os paid_amount existentes viram compras (idempotente).
-- - stats_cost_per_hour: custo por hora, gasto por ano, médias e rankings.

create table public.game_purchases (
  id uuid primary key,
  user_id uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  user_game_id uuid not null references public.user_games (id) on delete cascade,
  platform_id uuid references public.platforms (id) on delete set null,
  store text,
  amount numeric(10, 2) not null,
  currency char(3) not null default 'BRL',
  purchased_on date,
  purchased_precision public.date_precision not null default 'UNKNOWN',
  note text,
  -- A compra que nasceu do "Comprei" da wishlist (uma por item).
  wishlist_item_id uuid references public.wishlist_items (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  client_created_at timestamptz,
  row_version integer not null default 1,
  server_seq bigint not null default 0,
  deleted_at timestamptz,
  deleted_batch_id uuid,
  origin public.data_origin not null default 'MANUAL',
  constraint game_purchases_id_v7 check (private.uuid_is_v7(id)),
  constraint game_purchases_amount check (amount >= 0),
  constraint game_purchases_currency check (currency ~ '^[A-Z]{3}$'),
  constraint game_purchases_store_length check (char_length(btrim(store)) between 1 and 80),
  constraint game_purchases_note_length check (char_length(note) <= 280),
  constraint game_purchases_partial_date check (private.is_valid_partial_date(purchased_on, purchased_precision)),
  constraint game_purchases_deleted_batch check (deleted_batch_id is null or deleted_at is not null)
);

comment on table public.game_purchases is
  'Compras por cópia (ADR-053). Valores pagos são privados do dono: só ele lê.';

create index game_purchases_user_game_id_idx on public.game_purchases (user_game_id);
create index game_purchases_user_server_seq_idx on public.game_purchases (user_id, server_seq);
create index game_purchases_platform_id_idx on public.game_purchases (platform_id);
create unique index game_purchases_wishlist_item_unique
  on public.game_purchases (wishlist_item_id) where wishlist_item_id is not null;

create trigger game_purchases_parent before insert or update of user_game_id on public.game_purchases
  for each row execute function private.tg_check_user_game_parent();
create trigger game_purchases_sync before insert or update on public.game_purchases
  for each row execute function private.tg_sync_columns();

-- Jogo na lixeira leva as compras no mesmo lote (restaurar o jogo as traz de volta).
create function private.tg_user_games_trash_purchases()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if new.deleted_at is not null and old.deleted_at is null then
    update public.game_purchases
    set deleted_at = new.deleted_at, deleted_batch_id = new.deleted_batch_id
    where user_game_id = new.id and deleted_at is null;
  end if;
  return null;
end;
$$;

create trigger user_games_trash_purchases after update of deleted_at on public.user_games
  for each row execute function private.tg_user_games_trash_purchases();

alter table public.game_purchases enable row level security;
revoke all on table public.game_purchases from anon, authenticated;

grant select on table public.game_purchases to authenticated;
grant insert (
  id, user_id, user_game_id, platform_id, store, amount, currency, purchased_on, purchased_precision,
  note, client_created_at
) on table public.game_purchases to authenticated;
grant update (platform_id, store, amount, currency, purchased_on, purchased_precision, note)
  on table public.game_purchases to authenticated;

-- Só o dono, sempre: nem a visibilidade do jogo libera valores pagos.
create policy game_purchases_select_own on public.game_purchases
  for select to authenticated using (user_id = (select auth.uid()));
create policy game_purchases_insert_own on public.game_purchases
  for insert to authenticated with check (user_id = (select auth.uid()));
create policy game_purchases_update_own on public.game_purchases
  for update to authenticated
  using (user_id = (select auth.uid()) and deleted_at is null)
  with check (user_id = (select auth.uid()));

-- ---------------------------------------------------------------------------
-- Lixeira
-- ---------------------------------------------------------------------------

create or replace function private.trash_table(p_entity text)
returns text
language sql
immutable
set search_path = ''
as $$
  select case p_entity
    when 'user_game' then 'user_games'
    when 'private_note' then 'user_game_private_notes'
    when 'user_game_platform' then 'user_game_platforms'
    when 'session' then 'game_sessions'
    when 'completion' then 'game_completions'
    when 'participant' then 'completion_participants'
    when 'moment' then 'game_moments'
    when 'capture' then 'captures'
    when 'achievement' then 'user_game_achievements'
    when 'purchase' then 'game_purchases'
  end;
$$;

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
    'collections', 'collection_games', 'wishlist_items', 'game_purchases'
  ] loop
    execute pg_catalog.format(
      'select count(*) from public.%I where user_id = $1 and deleted_batch_id = $2 and deleted_at <= $3', v_table
    ) into v_count using v_uid, p_batch_id, v_limit;
    if v_count > 0 then
      raise exception 'prazo de 30 dias da lixeira expirou' using errcode = 'P0001';
    end if;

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
      or exists (select 1 from public.game_purchases x where x.user_game_id = ug.id and x.deleted_at is null)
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
    'collection_games', 'collections', 'wishlist_items', 'game_purchases',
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
    select 'purchase', x.deleted_batch_id, x.deleted_at, x.user_game_id, null, 3 from public.game_purchases x where x.deleted_at is not null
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
-- "Comprei" cria a compra (ADR-053 item 4)
-- ---------------------------------------------------------------------------

create or replace function public.convert_wishlist_item(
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
  where id = p_item_id
  returning * into v_item;

  -- Quanto pagou vira a compra da cópia (sem XP: compras não geram).
  if v_item.paid_amount is not null then
    insert into public.game_purchases (
      id, user_id, user_game_id, platform_id, amount, currency, purchased_on, purchased_precision,
      wishlist_item_id
    ) values (
      private.uuid_generate_v7(), v_uid, v_existing, coalesce(p_platform_id, v_item.platform_id),
      v_item.paid_amount, v_item.currency, private.user_local_date(v_uid, v_item.converted_at), 'DAY',
      v_item.id
    )
    on conflict (wishlist_item_id) where wishlist_item_id is not null do nothing;
  end if;

  return v_existing;
end;
$$;

-- paid_amount já registrados viram compras (idempotente pelo wishlist_item_id).
insert into public.game_purchases (
  id, user_id, user_game_id, platform_id, amount, currency, purchased_on, purchased_precision, wishlist_item_id
)
select private.uuid_generate_v7(), w.user_id, w.converted_user_game_id, w.platform_id, w.paid_amount, w.currency,
       private.user_local_date(w.user_id, w.converted_at), 'DAY', w.id
from public.wishlist_items w
join public.user_games ug on ug.id = w.converted_user_game_id and ug.deleted_at is null
where w.paid_amount is not null and w.converted_at is not null and w.deleted_at is null
on conflict (wishlist_item_id) where wishlist_item_id is not null do nothing;

-- ---------------------------------------------------------------------------
-- Estatística: custo por hora (doc 18 regras 14–18)
-- ---------------------------------------------------------------------------

create function public.stats_cost_per_hour(p_from date default null, p_to date default null)
returns jsonb
language plpgsql
stable
security invoker
set search_path = ''
as $$
declare
  v_uid uuid := (select auth.uid());
  v_currency text;
  v_result jsonb;
begin
  if v_uid is null then
    raise exception 'autenticação necessária' using errcode = '42501';
  end if;
  perform private.stats_check_period(p_from, p_to, 36600);
  select coalesce((select s.currency from public.user_settings s where s.user_id = v_uid), 'BRL')
  into v_currency;

  with mine as (
    select ug.id, g.title, g.cover_url
    from public.user_games ug join public.games g on g.id = ug.game_id
    where ug.user_id = v_uid and ug.deleted_at is null
  ),
  purchases as (
    select p.* from public.game_purchases p
    join mine m on m.id = p.user_game_id
    where p.user_id = v_uid and p.deleted_at is null
  ),
  cost as (
    select p.user_game_id, sum(p.amount) as spent, count(*) as copies
    from purchases p where p.currency = v_currency
    group by p.user_game_id
  ),
  hours as (
    select b.user_game_id, sum(b.total_seconds) filter (where b.included)::bigint as seconds
    from public.playtime_breakdown(array(select c.user_game_id from cost c)) b
    group by b.user_game_id
  ),
  games as (
    select m.id, m.title, m.cover_url, c.spent, c.copies, coalesce(h.seconds, 0) as seconds,
           case
             when c.spent = 0 then 'FREE'
             when coalesce(h.seconds, 0) < 3600 then 'LITTLE_TIME'
             else 'COUNTED'
           end as kind
    from cost c
    join mine m on m.id = c.user_game_id
    left join hours h on h.user_game_id = c.user_game_id
  ),
  counted as (
    select g.*, round(g.spent / (g.seconds / 3600.0), 2) as cost_per_hour
    from games g where g.kind = 'COUNTED'
  )
  select pg_catalog.jsonb_build_object(
    'currency', v_currency,
    'total_spent', (
      select coalesce(sum(p.amount), 0) from purchases p
      where p.currency = v_currency and private.fits_period(p.purchased_on, p.purchased_precision, p_from, p_to)
    ),
    'lifetime_spent', (select coalesce(sum(p.amount), 0) from purchases p where p.currency = v_currency),
    'undated_spent', (
      select coalesce(sum(p.amount), 0) from purchases p
      where p.currency = v_currency and p.purchased_precision = 'UNKNOWN'
    ),
    'by_year', coalesce((
      select pg_catalog.jsonb_agg(pg_catalog.jsonb_build_object('year', y.year, 'spent', y.spent) order by y.year)
      from (
        select extract(year from p.purchased_on)::integer as year, sum(p.amount) as spent
        from purchases p
        where p.currency = v_currency and p.purchased_precision <> 'UNKNOWN'
          and private.fits_period(p.purchased_on, p.purchased_precision, p_from, p_to)
        group by 1
      ) y
    ), '[]'::jsonb),
    'average_cost_per_hour', (
      select case when sum(c.seconds) > 0 then round(sum(c.spent) / (sum(c.seconds) / 3600.0), 2) end
      from counted c
    ),
    'counted_games', (select count(*) from counted),
    'free_games', (select count(*) from games g where g.kind = 'FREE'),
    'little_time_games', (select count(*) from games g where g.kind = 'LITTLE_TIME'),
    'other_currency_purchases', (select count(*) from purchases p where p.currency <> v_currency),
    'best', coalesce((
      select pg_catalog.jsonb_agg(x.item order by x.cph, x.title)
      from (
        select c.cost_per_hour as cph, c.title, pg_catalog.jsonb_build_object(
          'user_game_id', c.id, 'title', c.title, 'cover_url', c.cover_url, 'spent', c.spent,
          'seconds', c.seconds, 'cost_per_hour', c.cost_per_hour
        ) as item
        from counted c order by c.cost_per_hour, c.title limit 5
      ) x
    ), '[]'::jsonb),
    'worst', coalesce((
      select pg_catalog.jsonb_agg(x.item order by x.cph desc, x.title)
      from (
        select c.cost_per_hour as cph, c.title, pg_catalog.jsonb_build_object(
          'user_game_id', c.id, 'title', c.title, 'cover_url', c.cover_url, 'spent', c.spent,
          'seconds', c.seconds, 'cost_per_hour', c.cost_per_hour
        ) as item
        from counted c order by c.cost_per_hour desc, c.title limit 5
      ) x
    ), '[]'::jsonb)
  ) into v_result;

  return v_result;
end;
$$;

-- ---------------------------------------------------------------------------
-- LGPD e grants
-- ---------------------------------------------------------------------------

insert into private.personal_data_registry (table_name, owner_column, in_export, deletion) values
  ('game_purchases', 'user_id', true, 'CASCADE de profiles e do user_game; lixeira: expurgo após 30 dias');

revoke execute on all functions in schema private from public;

revoke all on function public.stats_cost_per_hour(date, date) from public, anon;
grant execute on function public.stats_cost_per_hour(date, date) to authenticated;
