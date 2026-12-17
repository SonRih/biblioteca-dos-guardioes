-- Fase 14A — preços e dados de loja no catálogo (ADR-069, doc 04, doc 08, doc 18).
--
-- Dado de loja é GLOBAL (do jogo do catálogo), não dado pessoal:
--   - games.app_type: tipo do produto (jogo, demo, DLC, programa, trilha). Jogos manuais do usuário
--     também têm o tipo (é como "Importar como demo" marca a entrada).
--   - game_store_data: desenvolvedora, publicadora, sistemas suportados, ids de fonte e controle
--     de atualização (no máximo 1x por dia por jogo).
--   - price_observations: preço atual por jogo, fonte, loja e país (a última leitura).
--   - price_lows: menor preço histórico por jogo e país (ITAD).
-- Leitura: authenticated. Escrita: só service_role, por prices_apply (valida tudo).
-- Preço pago pelo usuário continua em game_purchases (privado, ADR-053) e nunca se mistura aqui.

-- ---------------------------------------------------------------------------
-- 1. Tipo do produto
-- ---------------------------------------------------------------------------

alter table public.games
  add column app_type text not null default 'GAME',
  add constraint games_app_type check (app_type in ('GAME', 'DEMO', 'PROGRAM', 'DLC', 'SOUNDTRACK', 'OTHER'));

comment on column public.games.app_type is
  'Tipo do produto (Steam type/ação do dono). Demos e programas ficam fora do valor da biblioteca e do custo por hora.';

alter table public.external_library_entries
  add column app_type text,
  add constraint external_library_entries_app_type check (
    app_type is null or app_type in ('GAME', 'DEMO', 'PROGRAM', 'DLC', 'SOUNDTRACK', 'OTHER')
  );

comment on column public.external_library_entries.app_type is
  'Sugestão da fonte (título ou Steam). Só vira tipo do jogo quando o dono escolhe "Importar como demo/programa".';

-- Dados da conta Steam (só leitura, sem avatar de terceiros): nível e idade da conta.
alter table public.integration_accounts
  add column steam_level smallint,
  add column steam_account_created_at timestamptz,
  add constraint integration_accounts_steam_level check (steam_level is null or steam_level between 0 and 10000);

-- ---------------------------------------------------------------------------
-- 2. Dados de loja do catálogo
-- ---------------------------------------------------------------------------

create table public.game_store_data (
  game_id uuid primary key references public.games (id) on delete cascade,
  developers text[] not null default '{}',
  publishers text[] not null default '{}',
  supports_windows boolean,
  supports_mac boolean,
  supports_linux boolean,
  is_free boolean,
  itad_game_id text,
  itad_url text,
  steam_checked_at timestamptz,
  steam_status text,
  itad_checked_at timestamptz,
  itad_status text,
  updated_at timestamptz not null default now(),
  constraint game_store_data_developers check (cardinality(developers) <= 10 and array_position(developers, null) is null),
  constraint game_store_data_publishers check (cardinality(publishers) <= 10 and array_position(publishers, null) is null),
  constraint game_store_data_itad_game_id check (char_length(itad_game_id) between 1 and 64),
  constraint game_store_data_itad_url check (itad_url ~ '^https://' and char_length(itad_url) <= 2048),
  constraint game_store_data_steam_status check (steam_status in ('OK', 'NO_PRICE', 'NOT_FOUND')),
  constraint game_store_data_itad_status check (itad_status in ('OK', 'NOT_FOUND', 'NO_PRICE'))
);

comment on table public.game_store_data is
  'Dados de loja de um jogo do catálogo (global, ADR-069). Escrita só pela service_role.';

create table public.price_observations (
  id uuid primary key default private.uuid_generate_v7(),
  game_id uuid not null references public.games (id) on delete cascade,
  source text not null,
  store text not null,
  country char(2) not null default 'BR',
  currency char(3) not null default 'BRL',
  amount numeric(10, 2) not null,
  regular_amount numeric(10, 2),
  discount_percent smallint,
  is_free boolean not null default false,
  url text,
  observed_at timestamptz not null default now(),
  constraint price_observations_id_v7 check (private.uuid_is_v7(id)),
  constraint price_observations_key unique (game_id, source, store, country),
  constraint price_observations_source check (source in ('STEAM', 'ITAD')),
  constraint price_observations_store check (store ~ '^[a-z0-9]+(-[a-z0-9]+)*$' and char_length(store) <= 40),
  constraint price_observations_country check (country ~ '^[A-Z]{2}$'),
  constraint price_observations_currency check (currency ~ '^[A-Z]{3}$'),
  constraint price_observations_amount check (amount >= 0 and coalesce(regular_amount, 0) >= 0),
  constraint price_observations_discount check (discount_percent between 0 and 100),
  constraint price_observations_url check (url ~ '^https://' and char_length(url) <= 2048)
);

comment on table public.price_observations is
  'Última leitura de preço por jogo, fonte, loja e país (ADR-069). O histórico fica na fonte (ITAD).';

create index price_observations_game_id_idx on public.price_observations (game_id);

create table public.price_lows (
  game_id uuid not null references public.games (id) on delete cascade,
  country char(2) not null default 'BR',
  currency char(3) not null default 'BRL',
  amount numeric(10, 2) not null,
  store text,
  lowest_on date,
  source text not null default 'ITAD',
  observed_at timestamptz not null default now(),
  primary key (game_id, country),
  constraint price_lows_country check (country ~ '^[A-Z]{2}$'),
  constraint price_lows_currency check (currency ~ '^[A-Z]{3}$'),
  constraint price_lows_amount check (amount >= 0),
  constraint price_lows_store check (char_length(store) between 1 and 60),
  constraint price_lows_source check (source in ('ITAD'))
);

comment on table public.price_lows is
  'Menor preço histórico do jogo por país (ITAD), com a loja e a data quando a fonte informa (ADR-069).';

alter table public.game_store_data enable row level security;
alter table public.price_observations enable row level security;
alter table public.price_lows enable row level security;

revoke all on table public.game_store_data, public.price_observations, public.price_lows
  from anon, authenticated;
grant select on table public.game_store_data, public.price_observations, public.price_lows to authenticated;
grant select, insert, update, delete on table
  public.game_store_data, public.price_observations, public.price_lows
to service_role;

-- Só jogos do catálogo têm dado de loja; jogos manuais de alguém nunca vazam por aqui.
create policy game_store_data_select_catalog on public.game_store_data
  for select to authenticated
  using (exists (select 1 from public.games g where g.id = game_id and g.owner_user_id is null));
create policy price_observations_select_catalog on public.price_observations
  for select to authenticated
  using (exists (select 1 from public.games g where g.id = game_id and g.owner_user_id is null));
create policy price_lows_select_catalog on public.price_lows
  for select to authenticated
  using (exists (select 1 from public.games g where g.id = game_id and g.owner_user_id is null));

-- Cota da atualização de preços (prices-refresh), como as demais integrações.
alter table private.catalog_rate_events drop constraint catalog_rate_events_action;
alter table private.catalog_rate_events
  add constraint catalog_rate_events_action check (action in ('search', 'import', 'steam', 'link', 'prices'));

-- ---------------------------------------------------------------------------
-- 3. Fila de atualização (por usuário): jogos da wishlist e da biblioteca de quem pede
-- ---------------------------------------------------------------------------

-- p_scope: 'wishlist' | 'library' | 'all'. p_force relaxa o intervalo de 1 dia para 1 hora (botão
-- "Atualizar preços"). Devolve o lote (até p_limit, a wishlist primeiro) e quantos ainda faltam.
create function public.prices_refresh_targets(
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
create or replace function public.import_stage_entries(p_account_id uuid, p_entries jsonb)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := private.require_uid();
  v_account public.integration_accounts;
  v_el jsonb;
  v_id text;
  v_title text;
  v_store text;
  v_seconds bigint;
  v_ref_source public.external_source;
  v_ref_id text;
  v_year smallint;
  v_app_type text;
  v_count integer := 0;
  v_entry public.external_library_entries;
begin
  select * into v_account from public.integration_accounts a
  where a.id = p_account_id and a.user_id = v_uid for update;
  if not found then
    raise exception 'conta não encontrada' using errcode = 'P0002';
  end if;
  if v_account.status = 'DISCONNECTED' then
    raise exception 'conta desconectada' using errcode = 'P0001', hint = 'disconnected';
  end if;
  if p_entries is null or pg_catalog.jsonb_typeof(p_entries) <> 'array'
     or pg_catalog.jsonb_array_length(p_entries) not between 1 and 500 then
    raise exception 'lote inválido: de 1 a 500 jogos' using errcode = '22023';
  end if;

  for v_el in select value from pg_catalog.jsonb_array_elements(p_entries) loop
    if pg_catalog.jsonb_typeof(v_el) <> 'object' then
      raise exception 'entrada inválida' using errcode = '22023';
    end if;
    v_id := pg_catalog.btrim(coalesce(v_el ->> 'id', ''));
    v_title := pg_catalog.btrim(coalesce(v_el ->> 'title', ''));
    v_store := coalesce(nullif(pg_catalog.btrim(v_el ->> 'store'), ''), 'other');
    if char_length(v_id) not between 1 and 160 or char_length(v_title) not between 1 and 300 then
      raise exception 'entrada inválida: id ou título' using errcode = '22023';
    end if;
    if coalesce(v_el ->> 'playtime_seconds', '0') !~ '^[0-9]{1,9}$' then
      raise exception 'entrada inválida: tempo' using errcode = '22023';
    end if;
    v_seconds := coalesce(v_el ->> 'playtime_seconds', '0')::bigint;
    v_ref_source := null;
    v_ref_id := null;
    if nullif(v_el ->> 'ref_source', '') is not null then
      v_ref_source := (v_el ->> 'ref_source')::public.external_source;
      v_ref_id := pg_catalog.btrim(coalesce(v_el ->> 'ref_id', ''));
      if char_length(v_ref_id) not between 1 and 80 then
        raise exception 'entrada inválida: referência' using errcode = '22023';
      end if;
    end if;
    v_app_type := nullif(pg_catalog.btrim(coalesce(v_el ->> 'app_type', '')), '');
    if v_app_type is not null and v_app_type not in ('GAME', 'DEMO', 'PROGRAM', 'DLC', 'SOUNDTRACK', 'OTHER') then
      raise exception 'entrada inválida: tipo' using errcode = '22023';
    end if;
    v_year := case when coalesce(v_el ->> 'release_year', '') ~ '^[0-9]{4}$' then (v_el ->> 'release_year')::smallint end;

    insert into public.external_library_entries (
      user_id, integration_account_id, external_game_id, title, store, platform_hint, ref_source, ref_id,
      release_year, playtime_seconds, last_played_at, completed_hint, favorite_hint, raw, fetched_at, app_type
    ) values (
      v_uid, p_account_id, v_id, v_title, v_store,
      pg_catalog.left(nullif(pg_catalog.btrim(coalesce(v_el ->> 'platform_hint', '')), ''), 80),
      v_ref_source, v_ref_id, v_year, v_seconds,
      nullif(v_el ->> 'last_played_at', '')::timestamptz,
      coalesce((v_el ->> 'completed_hint')::boolean, false),
      coalesce((v_el ->> 'favorite_hint')::boolean, false),
      '{}'::jsonb, pg_catalog.now(), v_app_type
    )
    on conflict (integration_account_id, external_game_id) do update
      set title = excluded.title, store = excluded.store, platform_hint = excluded.platform_hint,
          ref_source = excluded.ref_source, ref_id = excluded.ref_id, release_year = excluded.release_year,
          playtime_seconds = excluded.playtime_seconds, last_played_at = excluded.last_played_at,
          completed_hint = excluded.completed_hint, favorite_hint = excluded.favorite_hint,
          fetched_at = excluded.fetched_at,
          app_type = coalesce(excluded.app_type, public.external_library_entries.app_type)
    returning * into v_entry;
    v_count := v_count + 1;
  end loop;

  perform private.match_pending_entries(p_account_id);

  -- Dados da fonte para jogos que o usuário já tem: snapshot (não exige aceite, ADR-017 item 4).
  for v_entry in
    select e.* from public.external_library_entries e
    where e.integration_account_id = p_account_id and e.state = 'IMPORTED' and e.imported_user_game_id is not null
  loop
    perform private.refresh_source_snapshot(v_entry.imported_user_game_id, p_account_id);
  end loop;

  update public.integration_accounts
  set last_sync_at = pg_catalog.now(), status = 'CONNECTED', last_error_code = null, updated_at = pg_catalog.now()
  where id = p_account_id;

  return public.import_summary(p_account_id);
end;
$$;
create or replace function public.import_review(
  p_account_id uuid,
  p_filter text default 'linked',
  p_limit integer default 50,
  p_offset integer default 0
)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_uid uuid := private.require_uid();
  v_limit integer := least(greatest(coalesce(p_limit, 50), 1), 200);
  v_offset integer := greatest(coalesce(p_offset, 0), 0);
  v_result jsonb;
begin
  if p_filter not in ('linked', 'suggested', 'unmatched', 'imported', 'dismissed') then
    raise exception 'filtro inválido' using errcode = '22023';
  end if;
  if not exists (select 1 from public.integration_accounts a where a.id = p_account_id and a.user_id = v_uid) then
    raise exception 'conta não encontrada' using errcode = 'P0002';
  end if;
  select coalesce(pg_catalog.jsonb_agg(row_json order by ord), '[]'::jsonb) into v_result
  from (
    select pg_catalog.row_number() over (order by e.title, e.id) as ord,
      pg_catalog.jsonb_build_object(
        'id', e.id, 'title', e.title, 'store', e.store, 'platform_hint', e.platform_hint,
        'playtime_seconds', e.playtime_seconds, 'last_played_at', e.last_played_at,
        'release_year', e.release_year, 'completed_hint', e.completed_hint,
        'favorite_hint', e.favorite_hint, 'match_status', e.match_status, 'state', e.state,
        'igdb_checked', e.igdb_checked_at is not null,
        'app_type', e.app_type,
        'igdb', case when e.match_status = 'SUGGESTED' then e.igdb_candidate end,
        'high_confidence', private.entry_is_high_confidence(e),
        'game', case when coalesce(e.matched_game_id, e.candidate_game_id) is null then null else
          pg_catalog.jsonb_build_object(
            'id', g.id, 'title', g.title, 'cover_url', g.cover_url,
            'year', pg_catalog.date_part('year', g.first_release_on)::int,
            'is_manual', g.owner_user_id is not null,
            'in_library', exists (
              select 1 from public.user_games ug
              where ug.user_id = v_uid and ug.game_id = g.id and ug.deleted_at is null
            )
          ) end
      ) as row_json
    from public.external_library_entries e
    left join public.games g on g.id = coalesce(e.matched_game_id, e.candidate_game_id)
    where e.integration_account_id = p_account_id and e.user_id = v_uid
      and case p_filter
        when 'linked' then e.state = 'PENDING' and e.match_status in ('EXACT', 'CONFIRMED')
        when 'suggested' then e.state = 'PENDING' and e.match_status = 'SUGGESTED'
        when 'unmatched' then e.state = 'PENDING' and e.match_status = 'NONE'
        when 'imported' then e.state = 'IMPORTED'
        else e.state = 'DISMISSED'
      end
    order by e.title, e.id
    limit v_limit offset v_offset
  ) q;
  return v_result;
end;
$$;
create or replace function public.import_resolve_entry(
  p_entry_id uuid,
  p_action text,
  p_game_id uuid default null
)
returns public.external_library_entries
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := private.require_uid();
  v_entry public.external_library_entries;
  v_game_id uuid;
begin
  select * into v_entry from public.external_library_entries e
  where e.id = p_entry_id and e.user_id = v_uid for update;
  if not found then
    raise exception 'entrada não encontrada' using errcode = 'P0002';
  end if;
  if v_entry.state = 'IMPORTED' then
    raise exception 'entrada já importada' using errcode = 'P0001';
  end if;

  if p_action = 'dismiss' then
    update public.external_library_entries set state = 'DISMISSED' where id = p_entry_id returning * into v_entry;
  elsif p_action = 'restore' then
    update public.external_library_entries set state = 'PENDING' where id = p_entry_id returning * into v_entry;
    perform private.match_pending_entries(v_entry.integration_account_id);
    select * into v_entry from public.external_library_entries where id = p_entry_id;
  elsif p_action = 'confirm' then
    if v_entry.candidate_game_id is null then
      raise exception 'não há sugestão para confirmar' using errcode = 'P0001';
    end if;
    update public.external_library_entries
    set matched_game_id = candidate_game_id, match_status = 'CONFIRMED', candidate_game_id = null, state = 'PENDING'
    where id = p_entry_id returning * into v_entry;
    update public.import_suggestions set status = 'ACCEPTED', resolved_at = pg_catalog.now()
      where entry_id = p_entry_id and kind = 'LINK_GAME' and status = 'PENDING';
  elsif p_action = 'link' then
    -- Jogo do catálogo ou manual do próprio usuário, não fundido.
    select g.id into v_game_id from public.games g
    where g.id = p_game_id and g.merged_into_game_id is null
      and (g.owner_user_id is null or g.owner_user_id = v_uid);
    if v_game_id is null then
      raise exception 'jogo não encontrado' using errcode = 'P0002';
    end if;
    update public.external_library_entries
    set matched_game_id = v_game_id, match_status = 'CONFIRMED', candidate_game_id = null, state = 'PENDING'
    where id = p_entry_id returning * into v_entry;
    update public.import_suggestions set status = 'ACCEPTED', resolved_at = pg_catalog.now()
      where entry_id = p_entry_id and kind = 'LINK_GAME' and status = 'PENDING';
  elsif p_action in ('create_manual', 'create_demo', 'create_program') then
    insert into public.games (id, owner_user_id, title, first_release_on, first_release_precision, app_type)
    values (
      private.uuid_generate_v7(), v_uid, v_entry.title,
      case when v_entry.release_year is not null then pg_catalog.make_date(v_entry.release_year, 1, 1) end,
      case when v_entry.release_year is not null then 'YEAR'::public.date_precision else 'UNKNOWN'::public.date_precision end,
      case p_action when 'create_demo' then 'DEMO' when 'create_program' then 'PROGRAM' else 'GAME' end
    )
    returning id into v_game_id;
    update public.external_library_entries
    set matched_game_id = v_game_id, match_status = 'CONFIRMED', candidate_game_id = null, state = 'PENDING'
    where id = p_entry_id returning * into v_entry;
    update public.import_suggestions set status = 'DISMISSED', resolved_at = pg_catalog.now()
      where entry_id = p_entry_id and kind = 'LINK_GAME' and status = 'PENDING';
  else
    raise exception 'ação inválida' using errcode = '22023';
  end if;
  return v_entry;
end;
$$;

-- ---------------------------------------------------------------------------
-- 4. Gravação (só service_role): valida tudo antes de gravar
-- ---------------------------------------------------------------------------

create function private.price_num(p_value jsonb, p_label text)
returns numeric
language plpgsql
immutable
set search_path = ''
as $$
declare
  v_text text;
begin
  if p_value is null or pg_catalog.jsonb_typeof(p_value) = 'null' then
    return null;
  end if;
  v_text := p_value #>> '{}';
  if pg_catalog.jsonb_typeof(p_value) <> 'number' or v_text !~ '^[0-9]{1,8}(\.[0-9]{1,2})?$' then
    raise exception 'valor inválido: %', p_label using errcode = '22023';
  end if;
  return v_text::numeric;
end;
$$;

create function private.price_names(p_value jsonb, p_label text)
returns text[]
language plpgsql
immutable
set search_path = ''
as $$
declare
  v_result text[] := '{}';
  v_el jsonb;
  v_name text;
begin
  if p_value is null or pg_catalog.jsonb_typeof(p_value) = 'null' then
    return v_result;
  end if;
  if pg_catalog.jsonb_typeof(p_value) <> 'array' or pg_catalog.jsonb_array_length(p_value) > 10 then
    raise exception 'lista inválida: %', p_label using errcode = '22023';
  end if;
  for v_el in select value from pg_catalog.jsonb_array_elements(p_value) loop
    v_name := pg_catalog.btrim(coalesce(v_el #>> '{}', ''));
    if pg_catalog.jsonb_typeof(v_el) <> 'string' or char_length(v_name) not between 1 and 120
       or v_name ~ '[[:cntrl:]]' then
      raise exception 'nome inválido: %', p_label using errcode = '22023';
    end if;
    v_result := v_result || v_name;
  end loop;
  return v_result;
end;
$$;

create function public.prices_apply(p_items jsonb, p_country text default 'BR')
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_el jsonb;
  v_game uuid;
  v_steam jsonb;
  v_itad jsonb;
  v_comp jsonb;
  v_country char(2);
  v_count integer := 0;
  v_status text;
  v_amount numeric;
  v_regular numeric;
  v_cut integer;
  v_store text;
  v_url text;
  v_cur jsonb;
  v_low jsonb;
  v_on date;
  v_type text;
  v_dev text[];
  v_pub text[];
begin
  if p_country is null or p_country !~ '^[A-Z]{2}$' then
    raise exception 'país inválido' using errcode = '22023';
  end if;
  v_country := p_country;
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
    v_steam := v_el -> 'steam';
    v_itad := v_el -> 'itad';
    v_comp := v_el -> 'companies';

    -- Valida a Steam.
    if v_steam is not null and pg_catalog.jsonb_typeof(v_steam) = 'object' then
      v_status := v_steam ->> 'status';
      v_type := nullif(v_steam ->> 'app_type', '');
      if v_status not in ('OK', 'NO_PRICE', 'NOT_FOUND')
         or (v_type is not null and v_type not in ('GAME', 'DEMO', 'PROGRAM', 'DLC', 'SOUNDTRACK', 'OTHER')) then
        raise exception 'dados da Steam inválidos' using errcode = '22023';
      end if;
      perform private.price_num(v_steam -> 'amount', 'amount');
      perform private.price_num(v_steam -> 'regular', 'regular');
      perform private.price_names(v_steam -> 'developers', 'developers');
      perform private.price_names(v_steam -> 'publishers', 'publishers');
      if v_steam ->> 'discount' is not null and (v_steam ->> 'discount') !~ '^(100|[0-9]{1,2})$' then
        raise exception 'desconto inválido' using errcode = '22023';
      end if;
      if v_steam ->> 'currency' is not null and (v_steam ->> 'currency') !~ '^[A-Z]{3}$' then
        raise exception 'moeda inválida' using errcode = '22023';
      end if;
      if v_steam ->> 'url' is not null and (v_steam ->> 'url') !~ '^https://store\.steampowered\.com/app/[0-9]{1,12}/?$' then
        raise exception 'link da Steam inválido' using errcode = '22023';
      end if;
    end if;

    -- Valida o ITAD.
    if v_itad is not null and pg_catalog.jsonb_typeof(v_itad) = 'object' then
      if (v_itad ->> 'status') not in ('OK', 'NOT_FOUND', 'NO_PRICE')
         or (v_itad ->> 'itad_game_id' is not null
             and (v_itad ->> 'itad_game_id') !~ '^[A-Za-z0-9-]{1,64}$')
         or (v_itad ->> 'itad_url' is not null
             and (v_itad ->> 'itad_url') !~ '^https://isthereanydeal\.com/[A-Za-z0-9/_.-]{1,200}$') then
        raise exception 'dados do ITAD inválidos' using errcode = '22023';
      end if;
      v_cur := v_itad -> 'current';
      v_low := v_itad -> 'low';
      if v_cur is not null and pg_catalog.jsonb_typeof(v_cur) = 'object' then
        perform private.price_num(v_cur -> 'amount', 'current.amount');
        perform private.price_num(v_cur -> 'regular', 'current.regular');
        if coalesce(v_cur ->> 'store', '') !~ '^[a-z0-9]+(-[a-z0-9]+)*$' or char_length(v_cur ->> 'store') > 40
           or (v_cur ->> 'cut' is not null and (v_cur ->> 'cut') !~ '^(100|[0-9]{1,2})$')
           or coalesce(v_cur ->> 'currency', '') !~ '^[A-Z]{3}$' then
          raise exception 'preço atual do ITAD inválido' using errcode = '22023';
        end if;
        if v_cur ->> 'url' is not null and ((v_cur ->> 'url') !~ '^https://[^[:space:]]+$' or char_length(v_cur ->> 'url') > 2000) then
          raise exception 'link inválido' using errcode = '22023';
        end if;
      end if;
      if v_low is not null and pg_catalog.jsonb_typeof(v_low) = 'object' then
        perform private.price_num(v_low -> 'amount', 'low.amount');
        if coalesce(v_low ->> 'currency', '') !~ '^[A-Z]{3}$'
           or (v_low ->> 'on' is not null and (v_low ->> 'on') !~ '^[0-9]{4}-[0-9]{2}-[0-9]{2}$')
           or char_length(coalesce(v_low ->> 'store_name', '')) > 60 then
          raise exception 'menor preço do ITAD inválido' using errcode = '22023';
        end if;
      end if;
    end if;

    if v_comp is not null and pg_catalog.jsonb_typeof(v_comp) = 'object' then
      perform private.price_names(v_comp -> 'developers', 'developers');
      perform private.price_names(v_comp -> 'publishers', 'publishers');
    end if;
  end loop;

  -- Grava.
  for v_el in select value from pg_catalog.jsonb_array_elements(p_items) loop
    v_game := (v_el ->> 'game_id')::uuid;
    v_steam := v_el -> 'steam';
    v_itad := v_el -> 'itad';
    v_comp := v_el -> 'companies';
    insert into public.game_store_data (game_id) values (v_game) on conflict (game_id) do nothing;

    if v_steam is not null and pg_catalog.jsonb_typeof(v_steam) = 'object' then
      v_status := v_steam ->> 'status';
      v_type := nullif(v_steam ->> 'app_type', '');
      v_dev := private.price_names(v_steam -> 'developers', 'developers');
      v_pub := private.price_names(v_steam -> 'publishers', 'publishers');
      update public.game_store_data d
      set steam_checked_at = pg_catalog.now(), steam_status = v_status, updated_at = pg_catalog.now(),
          developers = case when pg_catalog.cardinality(v_dev) > 0 then v_dev else d.developers end,
          publishers = case when pg_catalog.cardinality(v_pub) > 0 then v_pub else d.publishers end,
          supports_windows = coalesce((v_steam ->> 'windows')::boolean, d.supports_windows),
          supports_mac = coalesce((v_steam ->> 'mac')::boolean, d.supports_mac),
          supports_linux = coalesce((v_steam ->> 'linux')::boolean, d.supports_linux),
          is_free = coalesce((v_steam ->> 'is_free')::boolean, d.is_free)
      where d.game_id = v_game;
      if v_type is not null then
        update public.games set app_type = v_type where id = v_game and app_type is distinct from v_type;
      end if;
      if v_status = 'OK' and v_steam ->> 'amount' is not null then
        v_amount := private.price_num(v_steam -> 'amount', 'amount');
        v_regular := private.price_num(v_steam -> 'regular', 'regular');
        v_cut := nullif(v_steam ->> 'discount', '')::integer;
        insert into public.price_observations (
          game_id, source, store, country, currency, amount, regular_amount, discount_percent, is_free, url, observed_at
        ) values (
          v_game, 'STEAM', 'steam', v_country, coalesce(v_steam ->> 'currency', 'BRL'), v_amount, v_regular, v_cut,
          coalesce((v_steam ->> 'is_free')::boolean, false), v_steam ->> 'url', pg_catalog.now()
        )
        on conflict (game_id, source, store, country) do update
          set currency = excluded.currency, amount = excluded.amount, regular_amount = excluded.regular_amount,
              discount_percent = excluded.discount_percent, is_free = excluded.is_free, url = excluded.url,
              observed_at = excluded.observed_at;
      else
        delete from public.price_observations
        where game_id = v_game and source = 'STEAM' and country = v_country;
      end if;
    end if;

    if v_itad is not null and pg_catalog.jsonb_typeof(v_itad) = 'object' then
      v_status := v_itad ->> 'status';
      update public.game_store_data d
      set itad_checked_at = pg_catalog.now(), itad_status = v_status, updated_at = pg_catalog.now(),
          itad_game_id = coalesce(v_itad ->> 'itad_game_id', d.itad_game_id),
          itad_url = coalesce(v_itad ->> 'itad_url', d.itad_url)
      where d.game_id = v_game;
      -- O melhor preço atual é uma linha só por jogo e país; a leitura nova substitui a antiga.
      delete from public.price_observations
      where game_id = v_game and source = 'ITAD' and country = v_country;
      v_cur := v_itad -> 'current';
      if v_status = 'OK' and v_cur is not null and pg_catalog.jsonb_typeof(v_cur) = 'object' then
        insert into public.price_observations (
          game_id, source, store, country, currency, amount, regular_amount, discount_percent, is_free, url, observed_at
        ) values (
          v_game, 'ITAD', v_cur ->> 'store', v_country, v_cur ->> 'currency',
          private.price_num(v_cur -> 'amount', 'amount'), private.price_num(v_cur -> 'regular', 'regular'),
          nullif(v_cur ->> 'cut', '')::integer,
          private.price_num(v_cur -> 'amount', 'amount') = 0, v_cur ->> 'url', pg_catalog.now()
        );
      end if;
      v_low := v_itad -> 'low';
      if v_status = 'OK' and v_low is not null and pg_catalog.jsonb_typeof(v_low) = 'object' then
        v_on := nullif(v_low ->> 'on', '')::date;
        insert into public.price_lows (game_id, country, currency, amount, store, lowest_on, source, observed_at)
        values (
          v_game, v_country, v_low ->> 'currency', private.price_num(v_low -> 'amount', 'low.amount'),
          nullif(v_low ->> 'store_name', ''), v_on, 'ITAD', pg_catalog.now()
        )
        on conflict (game_id, country) do update
          set currency = excluded.currency, amount = excluded.amount, store = excluded.store,
              lowest_on = excluded.lowest_on, observed_at = excluded.observed_at;
      end if;
    end if;

    -- Empresas do IGDB: só preenchem o que a Steam não informou.
    if v_comp is not null and pg_catalog.jsonb_typeof(v_comp) = 'object' then
      v_dev := private.price_names(v_comp -> 'developers', 'developers');
      v_pub := private.price_names(v_comp -> 'publishers', 'publishers');
      update public.game_store_data d
      set developers = case when pg_catalog.cardinality(d.developers) = 0 then v_dev else d.developers end,
          publishers = case when pg_catalog.cardinality(d.publishers) = 0 then v_pub else d.publishers end,
          updated_at = pg_catalog.now()
      where d.game_id = v_game;
    end if;
    v_count := v_count + 1;
  end loop;
  return v_count;
end;
$$;

-- ---------------------------------------------------------------------------
-- 5. Leitura resumida (wishlist, página do jogo e painel): uma consulta por lote de jogos
-- ---------------------------------------------------------------------------

-- Por jogo: preço atual na Steam, melhor preço atual entre as lojas (menor valor lido), menor
-- histórico e os dados de loja. Só jogos do catálogo; nada é calculado no cliente.
create function public.catalog_prices(p_game_ids uuid[], p_country text default 'BR')
returns jsonb
language plpgsql
stable
security invoker
set search_path = ''
as $$
declare
  v_result jsonb;
begin
  if (select auth.uid()) is null then
    raise exception 'autenticação necessária' using errcode = '42501';
  end if;
  if p_game_ids is null or pg_catalog.cardinality(p_game_ids) > 500 then
    raise exception 'no máximo 500 jogos por vez' using errcode = '22023';
  end if;
  if p_country is null or p_country !~ '^[A-Z]{2}$' then
    raise exception 'país inválido' using errcode = '22023';
  end if;
  select coalesce(pg_catalog.jsonb_object_agg(x.game_id, x.data), '{}'::jsonb) into v_result
  from (
    select g.id as game_id, pg_catalog.jsonb_build_object(
      'steam', (
        select pg_catalog.jsonb_build_object(
          'amount', o.amount, 'regular', o.regular_amount, 'discount', o.discount_percent,
          'is_free', o.is_free, 'currency', o.currency, 'url', o.url, 'observed_at', o.observed_at)
        from public.price_observations o
        where o.game_id = g.id and o.source = 'STEAM' and o.country = p_country limit 1
      ),
      'best', (
        select pg_catalog.jsonb_build_object(
          'amount', o.amount, 'regular', o.regular_amount, 'discount', o.discount_percent,
          'store', o.store, 'source', o.source, 'currency', o.currency, 'url', o.url, 'observed_at', o.observed_at)
        from public.price_observations o
        where o.game_id = g.id and o.country = p_country
        order by o.amount, o.source, o.store limit 1
      ),
      'low', (
        select pg_catalog.jsonb_build_object(
          'amount', l.amount, 'currency', l.currency, 'store', l.store, 'on', l.lowest_on, 'observed_at', l.observed_at)
        from public.price_lows l where l.game_id = g.id and l.country = p_country
      ),
      'store', (
        select pg_catalog.jsonb_build_object(
          'developers', d.developers, 'publishers', d.publishers,
          'windows', d.supports_windows, 'mac', d.supports_mac, 'linux', d.supports_linux,
          'is_free', d.is_free, 'itad_url', d.itad_url,
          'steam_checked_at', d.steam_checked_at, 'itad_checked_at', d.itad_checked_at)
        from public.game_store_data d where d.game_id = g.id
      ),
      'app_type', g.app_type
    ) as data
    from public.games g
    where g.id = any (p_game_ids) and g.owner_user_id is null
  ) x;
  return v_result;
end;
$$;

-- ---------------------------------------------------------------------------
-- 6. Perfil Steam (só leitura): nível e idade da conta
-- ---------------------------------------------------------------------------

create function public.integration_set_steam_profile(
  p_account_id uuid,
  p_level integer default null,
  p_created_at timestamptz default null
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := private.require_uid();
begin
  if p_level is not null and p_level not between 0 and 10000 then
    raise exception 'nível inválido' using errcode = '22023';
  end if;
  if p_created_at is not null and (p_created_at < timestamptz '2003-01-01' or p_created_at > pg_catalog.now()) then
    raise exception 'data inválida' using errcode = '22023';
  end if;
  update public.integration_accounts
  set steam_level = coalesce(p_level, steam_level),
      steam_account_created_at = coalesce(p_created_at, steam_account_created_at),
      updated_at = pg_catalog.now()
  where id = p_account_id and user_id = v_uid and source = 'STEAM';
  if not found then
    raise exception 'conta não encontrada' using errcode = 'P0002';
  end if;
end;
$$;

-- ---------------------------------------------------------------------------
-- 7. Grants
-- ---------------------------------------------------------------------------

revoke execute on all functions in schema private from public;
revoke all on function
  public.prices_refresh_targets(text, integer, boolean),
  public.prices_apply(jsonb, text),
  public.catalog_prices(uuid[], text),
  public.integration_set_steam_profile(uuid, integer, timestamptz),
  public.import_stage_entries(uuid, jsonb),
  public.import_review(uuid, text, integer, integer),
  public.import_resolve_entry(uuid, text, uuid)
from public, anon, authenticated;
grant execute on function
  public.prices_refresh_targets(text, integer, boolean),
  public.catalog_prices(uuid[], text),
  public.integration_set_steam_profile(uuid, integer, timestamptz),
  public.import_stage_entries(uuid, jsonb),
  public.import_review(uuid, text, integer, integer),
  public.import_resolve_entry(uuid, text, uuid)
to authenticated, service_role;
grant execute on function public.prices_apply(jsonb, text) to service_role;
