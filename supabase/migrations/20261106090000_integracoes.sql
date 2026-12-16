-- Fase 12 / Etapa 12B — fundação das integrações (ADR-017, ADR-061, doc 04 §12, doc 08).
--
-- - integration_accounts / integration_credentials / external_library_entries / import_suggestions
--   / import_runs: dados da INTEGRAÇÃO, separados dos dados pessoais. O cliente só lê as próprias
--   linhas (menos credenciais); toda escrita passa por RPCs deste arquivo.
-- - Fluxo: staging → matching no servidor (ref externa exata = vínculo; título + ano = sugestão)
--   → revisão → aceite → user_games com origin = IMPORT. Nada altera status, conclusões, notas
--   ou avaliações; importação nunca gera XP (origin <> MANUAL) nem atividade no feed.
-- - playtime_snapshots.integration_account_id; snapshots da fonte são atualizados no mesmo dia
--   por exceção auditada à imutabilidade [E] (só origin IMPORT, só total_seconds/as_of).
-- - Plataformas/lojas novas do PC (Ubisoft Connect, EA app, Battle.net, itch.io, Amazon, Humble).

-- ---------------------------------------------------------------------------
-- 1. Enums
-- ---------------------------------------------------------------------------

create type public.integration_source as enum ('STEAM', 'PLAYNITE', 'CSV');
create type public.integration_status as enum ('CONNECTED', 'ERROR', 'DISCONNECTED');
create type public.suggestion_kind as enum ('ADD_GAME', 'LINK_GAME', 'MARK_COMPLETED', 'OTHER');
create type public.suggestion_status as enum ('PENDING', 'ACCEPTED', 'DISMISSED');

-- ---------------------------------------------------------------------------
-- 2. Lojas de PC adicionais (dimensão global; filhas da família PC, como as plataformas do IGDB)
-- ---------------------------------------------------------------------------

insert into public.platforms (slug, name, kind, parent_id, sort_order)
select v.slug, v.name, pc.kind, pc.id, v.sort_order
from public.platforms pc
cross join (values
  ('ubisoft', 'Ubisoft Connect', 108),
  ('ea', 'EA app', 109),
  ('battlenet', 'Battle.net', 110),
  ('itch', 'itch.io', 111),
  ('amazon', 'Amazon Games', 112),
  ('humble', 'Humble', 113)
) as v (slug, name, sort_order)
where pc.slug = 'pc' and pc.parent_id is null
on conflict (slug) do nothing;

-- ---------------------------------------------------------------------------
-- 3. Tabelas
-- ---------------------------------------------------------------------------

create table public.integration_accounts (
  id uuid primary key default private.uuid_generate_v7(),
  user_id uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  source public.integration_source not null,
  external_account_id text not null,
  display_name text,
  status public.integration_status not null default 'CONNECTED',
  last_sync_at timestamptz,
  last_error_code text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint integration_accounts_id_v7 check (private.uuid_is_v7(id)),
  constraint integration_accounts_user_source_key unique (user_id, source),
  constraint integration_accounts_external_length check (char_length(external_account_id) between 1 and 120),
  constraint integration_accounts_name_length check (char_length(display_name) <= 120),
  constraint integration_accounts_error_length check (char_length(last_error_code) <= 60)
);

comment on table public.integration_accounts is
  'Conta conectada (ou fonte local, como Playnite e CSV). Dados da integração, não do jogador (ADR-017).';

-- Sem grants a nenhum papel de API: só funções do servidor chegam aqui (ADR-017, doc 04 §12).
create table public.integration_credentials (
  integration_account_id uuid primary key references public.integration_accounts (id) on delete cascade,
  user_id uuid not null references public.profiles (id) on delete cascade,
  vault_secret_id uuid not null,
  created_at timestamptz not null default now()
);

comment on table public.integration_credentials is
  'Referência ao segredo no Vault. Sem nenhum grant ao cliente; apagada ao desconectar.';

create table public.external_library_entries (
  id uuid primary key default private.uuid_generate_v7(),
  user_id uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  integration_account_id uuid not null references public.integration_accounts (id) on delete cascade,
  external_game_id text not null,
  title text not null,
  -- Loja de origem (canônica) dentro da fonte: Playnite traz Steam, Epic, GOG…; Steam é sempre 'steam'.
  store text not null default 'other',
  platform_hint text,
  -- Referência externa exata (ex.: STEAM + appid) usada no vínculo automático.
  ref_source public.external_source,
  ref_id text,
  release_year smallint,
  playtime_seconds bigint not null default 0,
  last_played_at timestamptz,
  completed_hint boolean not null default false,
  favorite_hint boolean not null default false,
  raw jsonb not null default '{}'::jsonb,
  matched_game_id uuid references public.games (id) on delete set null,
  candidate_game_id uuid references public.games (id) on delete set null,
  match_status text not null default 'NONE',
  state text not null default 'PENDING',
  imported_user_game_id uuid references public.user_games (id) on delete set null,
  fetched_at timestamptz not null default now(),
  created_at timestamptz not null default now(),
  constraint external_library_entries_id_v7 check (private.uuid_is_v7(id)),
  constraint external_library_entries_key unique (integration_account_id, external_game_id),
  constraint external_library_entries_external_length check (char_length(external_game_id) between 1 and 160),
  constraint external_library_entries_title_length check (char_length(title) between 1 and 300),
  constraint external_library_entries_store_check check (
    store in ('steam', 'epic', 'gog', 'xbox', 'playstation', 'nintendo', 'ubisoft', 'ea',
              'battlenet', 'itch', 'amazon', 'humble', 'other')
  ),
  constraint external_library_entries_hint_length check (char_length(platform_hint) <= 80),
  constraint external_library_entries_ref_pair check ((ref_source is null) = (ref_id is null)),
  constraint external_library_entries_ref_length check (char_length(ref_id) between 1 and 80),
  constraint external_library_entries_year check (release_year between 1950 and 2100),
  constraint external_library_entries_playtime check (playtime_seconds between 0 and 360000000),
  constraint external_library_entries_raw check (
    pg_catalog.jsonb_typeof(raw) = 'object' and pg_catalog.octet_length(raw::text) <= 2000
  ),
  constraint external_library_entries_match_status check (match_status in ('EXACT', 'CONFIRMED', 'SUGGESTED', 'NONE')),
  constraint external_library_entries_state check (state in ('PENDING', 'IMPORTED', 'DISMISSED'))
);

comment on table public.external_library_entries is
  'Staging da biblioteca externa (ADR-017). Nunca é a biblioteca do usuário: só vira user_game após aceite.';

create index external_library_entries_account_state_idx
  on public.external_library_entries (integration_account_id, state, match_status);
create index external_library_entries_user_game_idx
  on public.external_library_entries (imported_user_game_id) where imported_user_game_id is not null;
create index external_library_entries_matched_idx on public.external_library_entries (matched_game_id);
create index external_library_entries_candidate_idx on public.external_library_entries (candidate_game_id);

create table public.import_runs (
  id uuid primary key default private.uuid_generate_v7(),
  user_id uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  integration_account_id uuid references public.integration_accounts (id) on delete set null,
  kind text not null,
  created_user_game_ids uuid[] not null default '{}',
  created_completion_ids uuid[] not null default '{}',
  counts jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  undone_at timestamptz,
  constraint import_runs_id_v7 check (private.uuid_is_v7(id)),
  constraint import_runs_kind check (kind in ('LIBRARY', 'COMPLETIONS')),
  constraint import_runs_size check (
    pg_catalog.cardinality(created_user_game_ids) <= 5000 and pg_catalog.cardinality(created_completion_ids) <= 5000
  )
);

comment on table public.import_runs is
  'Cada aceite em lote: guarda o que foi criado para o "Desfazer a última importação".';

create index import_runs_user_created_idx on public.import_runs (user_id, created_at desc);
create index import_runs_account_idx on public.import_runs (integration_account_id);

create table public.import_suggestions (
  id uuid primary key default private.uuid_generate_v7(),
  user_id uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  integration_account_id uuid references public.integration_accounts (id) on delete set null,
  entry_id uuid references public.external_library_entries (id) on delete cascade,
  kind public.suggestion_kind not null,
  target_user_game_id uuid references public.user_games (id) on delete cascade,
  candidate_game_id uuid references public.games (id) on delete set null,
  payload jsonb not null default '{}'::jsonb,
  status public.suggestion_status not null default 'PENDING',
  created_at timestamptz not null default now(),
  resolved_at timestamptz,
  constraint import_suggestions_id_v7 check (private.uuid_is_v7(id)),
  constraint import_suggestions_entry_kind_key unique (entry_id, kind),
  constraint import_suggestions_payload check (
    pg_catalog.jsonb_typeof(payload) = 'object' and pg_catalog.octet_length(payload::text) <= 2000
  )
);

comment on table public.import_suggestions is
  'Sugestões que a integração faz (vínculo por título, "concluído", favorito). O dono decide; nada é aplicado sozinho.';

create index import_suggestions_user_status_idx on public.import_suggestions (user_id, status);
create index import_suggestions_account_idx on public.import_suggestions (integration_account_id);
create index import_suggestions_target_idx on public.import_suggestions (target_user_game_id);
create index import_suggestions_candidate_idx on public.import_suggestions (candidate_game_id);

alter table public.playtime_snapshots
  add column integration_account_id uuid references public.integration_accounts (id) on delete set null;
create index playtime_snapshots_integration_account_idx
  on public.playtime_snapshots (integration_account_id) where integration_account_id is not null;

-- ---------------------------------------------------------------------------
-- 4. RLS e grants: o cliente só lê as próprias linhas; nada de escrita direta.
-- ---------------------------------------------------------------------------

alter table public.integration_accounts enable row level security;
alter table public.integration_credentials enable row level security;
alter table public.external_library_entries enable row level security;
alter table public.import_runs enable row level security;
alter table public.import_suggestions enable row level security;

revoke all on table
  public.integration_accounts, public.integration_credentials, public.external_library_entries,
  public.import_runs, public.import_suggestions
from anon, authenticated;

grant select on table
  public.integration_accounts, public.external_library_entries, public.import_runs,
  public.import_suggestions
to authenticated;

-- service_role: privilégios explícitos (ADR-038, emenda 9.2). As Edge Functions usam RPCs, mas a
-- credencial e a leitura de contas precisam funcionar mesmo sem os padrões do ambiente.
grant select, insert, update, delete on table
  public.integration_accounts, public.integration_credentials, public.external_library_entries,
  public.import_runs, public.import_suggestions
to service_role;

create policy integration_accounts_select_own on public.integration_accounts
  for select to authenticated using (user_id = (select auth.uid()));
create policy external_library_entries_select_own on public.external_library_entries
  for select to authenticated using (user_id = (select auth.uid()));
create policy import_runs_select_own on public.import_runs
  for select to authenticated using (user_id = (select auth.uid()));
create policy import_suggestions_select_own on public.import_suggestions
  for select to authenticated using (user_id = (select auth.uid()));
-- integration_credentials: RLS ligada e nenhuma policy (nega tudo ao cliente).

-- ---------------------------------------------------------------------------
-- 5. Imutabilidade [E]: atualização do snapshot da fonte no mesmo dia (só IMPORT)
-- ---------------------------------------------------------------------------

create or replace function private.tg_event_immutable()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if tg_op = 'DELETE' and pg_catalog.pg_trigger_depth() > 1 then
    return old;
  end if;
  if tg_op = 'UPDATE'
     and pg_catalog.current_setting('app.merge_reassign', true) = 'on'
     and (pg_catalog.to_jsonb(new) - 'user_game_id') = (pg_catalog.to_jsonb(old) - 'user_game_id') then
    return new;
  end if;
  if tg_op = 'UPDATE'
     and tg_table_name = 'playtime_snapshots'
     and pg_catalog.current_setting('app.manual_playtime_correction', true) = 'on'
     and (pg_catalog.to_jsonb(old) ->> 'source') = 'MANUAL'
     and (pg_catalog.to_jsonb(new) - array['total_seconds', 'as_of', 'as_of_date'])
         = (pg_catalog.to_jsonb(old) - array['total_seconds', 'as_of', 'as_of_date']) then
    return new;
  end if;
  -- Sincronizar de novo no mesmo dia atualiza o snapshot da fonte (ADR-061): só linhas IMPORT.
  if tg_op = 'UPDATE'
     and tg_table_name = 'playtime_snapshots'
     and pg_catalog.current_setting('app.import_playtime_refresh', true) = 'on'
     and (pg_catalog.to_jsonb(old) ->> 'origin') = 'IMPORT'
     and (pg_catalog.to_jsonb(new) - array['total_seconds', 'as_of', 'as_of_date'])
         = (pg_catalog.to_jsonb(old) - array['total_seconds', 'as_of', 'as_of_date']) then
    return new;
  end if;
  raise exception 'evento imutável: % não é permitido em %.%', tg_op, tg_table_schema, tg_table_name
    using errcode = 'P0001';
end;
$$;

-- ---------------------------------------------------------------------------
-- 6. Funções internas
-- ---------------------------------------------------------------------------

-- Loja canônica → plataforma do catálogo.
create function private.store_platform_id(p_store text)
returns uuid
language sql
stable
set search_path = ''
as $$
  select p.id from public.platforms p
  where p.slug = case p_store
    when 'steam' then 'steam' when 'epic' then 'epic' when 'gog' then 'gog'
    when 'xbox' then 'xbox' when 'playstation' then 'playstation' when 'nintendo' then 'nintendo'
    when 'ubisoft' then 'ubisoft' when 'ea' then 'ea' when 'battlenet' then 'battlenet'
    when 'itch' then 'itch' when 'amazon' then 'amazon' when 'humble' then 'humble'
    else 'other'
  end;
$$;

-- Snapshot de tempo da fonte (um por dia). Mesmo dia com total diferente: atualiza (exceção auditada).
create function private.write_source_snapshot(
  p_user_game_id uuid,
  p_user_id uuid,
  p_source public.playtime_source,
  p_seconds bigint,
  p_account_id uuid
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_now timestamptz := pg_catalog.now();
  v_existing public.playtime_snapshots;
begin
  if p_seconds is null or p_seconds <= 0 then
    return;
  end if;
  select * into v_existing from public.playtime_snapshots s
  where s.user_game_id = p_user_game_id and s.source = p_source
    and s.as_of_date = (v_now at time zone 'UTC')::date
  for update;
  if not found then
    insert into public.playtime_snapshots (id, user_id, user_game_id, source, total_seconds, as_of, origin, integration_account_id)
    values (private.uuid_generate_v7(), p_user_id, p_user_game_id, p_source, p_seconds, v_now, 'IMPORT', p_account_id);
  elsif v_existing.origin = 'IMPORT' and v_existing.total_seconds <> p_seconds then
    perform pg_catalog.set_config('app.import_playtime_refresh', 'on', true);
    update public.playtime_snapshots set total_seconds = p_seconds, as_of = v_now where id = v_existing.id;
    perform pg_catalog.set_config('app.import_playtime_refresh', 'off', true);
  end if;
end;
$$;

-- Recalcula o snapshot da fonte de um jogo a partir das entradas importadas dele:
-- Steam = a entrada Steam; Playnite = soma das entradas Playnite (fonte agregadora, ADR-016).
create function private.refresh_source_snapshot(p_user_game_id uuid, p_account_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_account public.integration_accounts;
  v_total bigint;
begin
  select * into v_account from public.integration_accounts a where a.id = p_account_id;
  if not found or v_account.source = 'CSV' then
    return;
  end if;
  select coalesce(pg_catalog.sum(e.playtime_seconds), 0) into v_total
  from public.external_library_entries e
  where e.integration_account_id = p_account_id and e.imported_user_game_id = p_user_game_id;
  perform private.write_source_snapshot(
    p_user_game_id, v_account.user_id,
    case v_account.source when 'STEAM' then 'STEAM'::public.playtime_source else 'PLAYNITE'::public.playtime_source end,
    v_total, p_account_id
  );
end;
$$;

-- Matching em servidor (ADR-011): ref externa exata = vínculo; título normalizado + ano = sugestão.
create function private.match_pending_entries(p_account_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  -- 1. Referência exata (Steam appid etc.).
  update public.external_library_entries e
  set matched_game_id = coalesce(g.merged_into_game_id, g.id),
      match_status = 'EXACT',
      candidate_game_id = null
  from public.game_external_refs r
  join public.games g on g.id = r.game_id
  where e.integration_account_id = p_account_id
    and e.state = 'PENDING'
    and e.match_status in ('NONE', 'SUGGESTED')
    and e.ref_source is not null
    and r.source = e.ref_source
    and r.external_id = e.ref_id;

  -- 2. Título normalizado + ano: só sugestão, e só quando o melhor candidato é único.
  with cand as (
    select e.id as entry_id, g.id as game_id,
      (e.release_year is not null and g.first_release_on is not null
        and pg_catalog.date_part('year', g.first_release_on)::int = e.release_year) as year_ok,
      exists (
        select 1 from public.user_games ug
        where ug.user_id = e.user_id and ug.game_id = g.id and ug.deleted_at is null
      ) as in_library
    from public.external_library_entries e
    join public.games g
      on g.normalized_title = private.normalize_title(e.title)
     and g.merged_into_game_id is null
     and (g.owner_user_id is null or g.owner_user_id = e.user_id)
    where e.integration_account_id = p_account_id
      and e.state = 'PENDING'
      and e.match_status in ('NONE', 'SUGGESTED')
  ),
  ranked as (
    select c.*,
      pg_catalog.dense_rank() over (partition by c.entry_id order by c.year_ok desc, c.in_library desc) as rnk
    from cand c
  ),
  best as (
    select r.entry_id, pg_catalog.min(r.game_id::text)::uuid as game_id, pg_catalog.count(*) as n
    from ranked r where r.rnk = 1 group by r.entry_id
  )
  update public.external_library_entries e
  set candidate_game_id = case when b.n = 1 then b.game_id end,
      match_status = case when b.n = 1 then 'SUGGESTED' else 'NONE' end
  from best b
  where e.id = b.entry_id;

  -- Entradas sem nenhum candidato voltam a NONE (reimportação depois de um jogo ser removido).
  update public.external_library_entries e
  set candidate_game_id = null, match_status = 'NONE'
  where e.integration_account_id = p_account_id and e.state = 'PENDING' and e.match_status = 'SUGGESTED'
    and not exists (
      select 1 from public.games g
      where g.normalized_title = private.normalize_title(e.title) and g.merged_into_game_id is null
        and (g.owner_user_id is null or g.owner_user_id = e.user_id)
    );

  -- Sugestões de vínculo: uma por entrada (idempotente).
  insert into public.import_suggestions (user_id, integration_account_id, entry_id, kind, candidate_game_id, payload)
  select e.user_id, e.integration_account_id, e.id, 'LINK_GAME', e.candidate_game_id,
         pg_catalog.jsonb_build_object('title', e.title)
  from public.external_library_entries e
  where e.integration_account_id = p_account_id and e.state = 'PENDING' and e.match_status = 'SUGGESTED'
  on conflict (entry_id, kind) do update
    set candidate_game_id = excluded.candidate_game_id
    where public.import_suggestions.status = 'PENDING';

  delete from public.import_suggestions s
  using public.external_library_entries e
  where s.entry_id = e.id and s.kind = 'LINK_GAME' and s.status = 'PENDING'
    and e.integration_account_id = p_account_id and e.match_status <> 'SUGGESTED';
end;
$$;

-- ---------------------------------------------------------------------------
-- 7. RPCs
-- ---------------------------------------------------------------------------

-- Conta da fonte (cria ou reconecta). Playnite e CSV são fontes locais ('local').
create function public.integration_upsert_account(
  p_source public.integration_source,
  p_external_account_id text,
  p_display_name text default null
)
returns public.integration_accounts
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := private.require_uid();
  v_account public.integration_accounts;
  v_external text := pg_catalog.btrim(coalesce(p_external_account_id, ''));
begin
  if char_length(v_external) not between 1 and 120 then
    raise exception 'conta inválida' using errcode = '22023';
  end if;
  if p_source = 'STEAM' and v_external !~ '^[0-9]{17}$' then
    raise exception 'SteamID64 inválido' using errcode = '22023';
  end if;
  insert into public.integration_accounts (user_id, source, external_account_id, display_name)
  values (v_uid, p_source, v_external, nullif(pg_catalog.btrim(coalesce(p_display_name, '')), ''))
  on conflict (user_id, source) do update
    set external_account_id = excluded.external_account_id,
        display_name = coalesce(excluded.display_name, public.integration_accounts.display_name),
        status = 'CONNECTED',
        last_error_code = null,
        updated_at = pg_catalog.now()
  returning * into v_account;
  return v_account;
end;
$$;

-- Falha de sincronização visível na tela (nunca bloqueia o app).
create function public.integration_record_error(p_account_id uuid, p_code text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := private.require_uid();
begin
  update public.integration_accounts
  set status = 'ERROR', last_error_code = pg_catalog.left(coalesce(p_code, 'unknown'), 60),
      updated_at = pg_catalog.now()
  where id = p_account_id and user_id = v_uid and status <> 'DISCONNECTED';
end;
$$;

-- Recebe um lote do adaptador (Edge Function ou arquivo lido no navegador): grava no staging,
-- refaz o matching e atualiza os snapshots de jogos que o usuário já tem. Idempotente.
create function public.import_stage_entries(p_account_id uuid, p_entries jsonb)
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
    v_year := case when coalesce(v_el ->> 'release_year', '') ~ '^[0-9]{4}$' then (v_el ->> 'release_year')::smallint end;

    insert into public.external_library_entries (
      user_id, integration_account_id, external_game_id, title, store, platform_hint, ref_source, ref_id,
      release_year, playtime_seconds, last_played_at, completed_hint, favorite_hint, raw, fetched_at
    ) values (
      v_uid, p_account_id, v_id, v_title, v_store,
      pg_catalog.left(nullif(pg_catalog.btrim(coalesce(v_el ->> 'platform_hint', '')), ''), 80),
      v_ref_source, v_ref_id, v_year, v_seconds,
      nullif(v_el ->> 'last_played_at', '')::timestamptz,
      coalesce((v_el ->> 'completed_hint')::boolean, false),
      coalesce((v_el ->> 'favorite_hint')::boolean, false),
      '{}'::jsonb, pg_catalog.now()
    )
    on conflict (integration_account_id, external_game_id) do update
      set title = excluded.title, store = excluded.store, platform_hint = excluded.platform_hint,
          ref_source = excluded.ref_source, ref_id = excluded.ref_id, release_year = excluded.release_year,
          playtime_seconds = excluded.playtime_seconds, last_played_at = excluded.last_played_at,
          completed_hint = excluded.completed_hint, favorite_hint = excluded.favorite_hint,
          fetched_at = excluded.fetched_at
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

-- "312 jogos · 260 já ligados ao catálogo · 30 sugestões · 22 sem par".
create function public.import_summary(p_account_id uuid)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_uid uuid := private.require_uid();
  v_result jsonb;
begin
  if not exists (select 1 from public.integration_accounts a where a.id = p_account_id and a.user_id = v_uid) then
    raise exception 'conta não encontrada' using errcode = 'P0002';
  end if;
  select pg_catalog.jsonb_build_object(
    'account_id', p_account_id,
    'total', pg_catalog.count(*),
    'linked', pg_catalog.count(*) filter (where e.state = 'PENDING' and e.match_status in ('EXACT', 'CONFIRMED')),
    'suggested', pg_catalog.count(*) filter (where e.state = 'PENDING' and e.match_status = 'SUGGESTED'),
    'unmatched', pg_catalog.count(*) filter (where e.state = 'PENDING' and e.match_status = 'NONE'),
    'imported', pg_catalog.count(*) filter (where e.state = 'IMPORTED'),
    'dismissed', pg_catalog.count(*) filter (where e.state = 'DISMISSED')
  ) into v_result
  from public.external_library_entries e
  where e.integration_account_id = p_account_id and e.user_id = v_uid;
  return v_result;
end;
$$;

-- Itens da revisão (paginado): entrada + candidato/jogo ligado + se o usuário já tem o jogo.
create function public.import_review(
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

-- Decisão do dono sobre uma entrada: confirmar a sugestão, ligar a um jogo, criar manual, ignorar ou restaurar.
create function public.import_resolve_entry(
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
  elsif p_action = 'create_manual' then
    insert into public.games (id, owner_user_id, title, first_release_on, first_release_precision)
    values (
      private.uuid_generate_v7(), v_uid, v_entry.title,
      case when v_entry.release_year is not null then pg_catalog.make_date(v_entry.release_year, 1, 1) end,
      case when v_entry.release_year is not null then 'YEAR'::public.date_precision else 'UNKNOWN'::public.date_precision end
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

-- Aceita entradas ligadas (exatas ou confirmadas): cria o user_game com o status escolhido
-- (nunca COMPLETED) e origin IMPORT, ou só soma a loja a um jogo que o usuário já tem.
-- Sem XP, sem feed, sem mexer em status/notas de jogos existentes.
create function public.import_accept(
  p_account_id uuid,
  p_entry_ids uuid[] default null,
  p_status public.user_game_status default 'BACKLOG'
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := private.require_uid();
  v_account public.integration_accounts;
  v_entry public.external_library_entries;
  v_ug_id uuid;
  v_platform uuid;
  v_created uuid[] := '{}';
  v_created_n integer := 0;
  v_linked_n integer := 0;
  v_run uuid := private.uuid_generate_v7();
  v_hold public.hold_reason;
begin
  if p_status = 'COMPLETED' then
    raise exception 'a importação não marca jogos como concluídos; use as sugestões' using errcode = '22023';
  end if;
  v_hold := case when p_status = 'ON_HOLD' then 'OTHER'::public.hold_reason end;
  select * into v_account from public.integration_accounts a
  where a.id = p_account_id and a.user_id = v_uid for update;
  if not found then
    raise exception 'conta não encontrada' using errcode = 'P0002';
  end if;
  if p_entry_ids is not null and pg_catalog.cardinality(p_entry_ids) > 1000 then
    raise exception 'no máximo 1000 jogos por vez' using errcode = '22023';
  end if;

  for v_entry in
    select e.* from public.external_library_entries e
    where e.integration_account_id = p_account_id and e.user_id = v_uid
      and e.state = 'PENDING' and e.match_status in ('EXACT', 'CONFIRMED') and e.matched_game_id is not null
      and (p_entry_ids is null or e.id = any (p_entry_ids))
    order by e.title, e.id
  loop
    select ug.id into v_ug_id from public.user_games ug
    where ug.user_id = v_uid and ug.game_id = v_entry.matched_game_id and ug.deleted_at is null;

    if v_ug_id is null then
      v_ug_id := private.uuid_generate_v7();
      insert into public.user_games (id, user_id, game_id, status, hold_reason, visibility, origin)
      values (v_ug_id, v_uid, v_entry.matched_game_id, p_status, v_hold, 'PRIVATE', 'IMPORT');
      v_created := v_created || v_ug_id;
      v_created_n := v_created_n + 1;
    else
      v_linked_n := v_linked_n + 1;
    end if;

    v_platform := private.store_platform_id(v_entry.store);
    if v_platform is not null and not exists (
      select 1 from public.user_game_platforms p
      where p.user_game_id = v_ug_id and p.platform_id = v_platform and p.deleted_at is null
    ) then
      insert into public.user_game_platforms (id, user_id, user_game_id, platform_id, origin)
      values (private.uuid_generate_v7(), v_uid, v_ug_id, v_platform, 'IMPORT');
    end if;

    update public.external_library_entries
    set state = 'IMPORTED', imported_user_game_id = v_ug_id
    where id = v_entry.id;

    perform private.refresh_source_snapshot(v_ug_id, p_account_id);

    -- "Concluído"/favorito na fonte viram sugestões para o dono; nada é aplicado.
    if v_entry.completed_hint then
      insert into public.import_suggestions (
        user_id, integration_account_id, entry_id, kind, target_user_game_id, payload
      ) values (
        v_uid, p_account_id, v_entry.id, 'MARK_COMPLETED', v_ug_id,
        pg_catalog.jsonb_build_object('title', v_entry.title, 'source', v_account.source)
      ) on conflict (entry_id, kind) do update set target_user_game_id = excluded.target_user_game_id
        where public.import_suggestions.status = 'PENDING';
    end if;
    if v_entry.favorite_hint then
      insert into public.import_suggestions (
        user_id, integration_account_id, entry_id, kind, target_user_game_id, payload
      ) values (
        v_uid, p_account_id, v_entry.id, 'OTHER', v_ug_id,
        pg_catalog.jsonb_build_object('title', v_entry.title, 'hint', 'favorite', 'source', v_account.source)
      ) on conflict (entry_id, kind) do update set target_user_game_id = excluded.target_user_game_id
        where public.import_suggestions.status = 'PENDING';
    end if;
  end loop;

  if v_created_n + v_linked_n > 0 then
    insert into public.import_runs (id, user_id, integration_account_id, kind, created_user_game_ids, counts)
    values (
      v_run, v_uid, p_account_id, 'LIBRARY', v_created,
      pg_catalog.jsonb_build_object('created', v_created_n, 'linked_existing', v_linked_n, 'status', p_status)
    );
  end if;
  return pg_catalog.jsonb_build_object(
    'run_id', case when v_created_n + v_linked_n > 0 then v_run end,
    'created', v_created_n, 'linked_existing', v_linked_n
  );
end;
$$;

-- Sugestão "concluído" ou "favorito": o dono aceita ou dispensa. Aceitar a conclusão registra uma
-- conclusão sem data (origin SUGGESTION_ACCEPTED, sem XP) e declara o status por ele.
create function public.import_resolve_suggestion(p_suggestion_id uuid, p_accept boolean)
returns public.import_suggestions
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := private.require_uid();
  v_s public.import_suggestions;
  v_ug public.user_games;
begin
  select * into v_s from public.import_suggestions s
  where s.id = p_suggestion_id and s.user_id = v_uid for update;
  if not found then
    raise exception 'sugestão não encontrada' using errcode = 'P0002';
  end if;
  if v_s.status <> 'PENDING' then
    return v_s;
  end if;

  if p_accept then
    if v_s.kind = 'MARK_COMPLETED' then
      v_ug := private.lock_user_game(v_s.target_user_game_id, v_uid);
      insert into public.game_completions (
        id, user_id, user_game_id, completed_on, date_precision, visibility, origin
      ) values (
        private.uuid_generate_v7(), v_uid, v_ug.id, null, 'UNKNOWN', 'PRIVATE', 'SUGGESTION_ACCEPTED'
      );
      if v_ug.status <> 'COMPLETED' then
        update public.user_games
        set status = 'COMPLETED', hold_reason = null, status_changed_at = pg_catalog.now()
        where id = v_ug.id;
        insert into public.user_game_status_events (
          id, user_id, user_game_id, from_status, to_status, occurred_at, local_date, date_precision, origin
        ) values (
          private.uuid_generate_v7(), v_uid, v_ug.id, v_ug.status, 'COMPLETED', pg_catalog.now(), null,
          'UNKNOWN', 'SUGGESTION_ACCEPTED'
        );
      end if;
    elsif v_s.kind = 'OTHER' and v_s.payload ->> 'hint' = 'favorite' then
      v_ug := private.lock_user_game(v_s.target_user_game_id, v_uid);
      update public.user_games set favorite = true where id = v_ug.id;
    else
      raise exception 'sugestão sem ação' using errcode = 'P0001';
    end if;
  end if;

  update public.import_suggestions
  set status = case when p_accept then 'ACCEPTED'::public.suggestion_status else 'DISMISSED'::public.suggestion_status end,
      resolved_at = pg_catalog.now()
  where id = p_suggestion_id
  returning * into v_s;
  return v_s;
end;
$$;

-- Última importação ainda não desfeita, para o botão "Desfazer".
create function public.import_last_run()
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_uid uuid := private.require_uid();
  v_run public.import_runs;
begin
  select * into v_run from public.import_runs r
  where r.user_id = v_uid and r.undone_at is null
  order by r.created_at desc, r.id desc limit 1;
  if not found then
    return null;
  end if;
  return pg_catalog.jsonb_build_object(
    'id', v_run.id, 'kind', v_run.kind, 'created_at', v_run.created_at, 'counts', v_run.counts,
    'games', pg_catalog.cardinality(v_run.created_user_game_ids),
    'completions', pg_catalog.cardinality(v_run.created_completion_ids)
  );
end;
$$;

-- Desfaz a última importação só no que ela criou e o dono ainda não mexeu; o resto fica, com o motivo.
-- Vai para a lixeira (30 dias), nunca apaga de vez.
create function public.import_undo_last()
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := private.require_uid();
  v_run public.import_runs;
  v_ug public.user_games;
  v_comp public.game_completions;
  v_id uuid;
  v_title text;
  v_reason text;
  v_undone_games integer := 0;
  v_undone_completions integer := 0;
  v_kept jsonb := '[]'::jsonb;
begin
  select * into v_run from public.import_runs r
  where r.user_id = v_uid and r.undone_at is null
  order by r.created_at desc, r.id desc limit 1 for update;
  if not found then
    raise exception 'não há importação para desfazer' using errcode = 'P0002';
  end if;

  foreach v_id in array v_run.created_user_game_ids loop
    select * into v_ug from public.user_games ug where ug.id = v_id and ug.user_id = v_uid;
    if not found or v_ug.deleted_at is not null then
      continue;
    end if;
    select g.title into v_title from public.games g where g.id = v_ug.game_id;
    v_reason := case
      when v_ug.origin <> 'IMPORT' then 'o jogo foi alterado depois da importação'
      when v_ug.row_version > 1 or v_ug.favorite or v_ug.rating is not null or v_ug.review is not null
        or v_ug.progress_percent is not null or v_ug.featured_slot is not null
        then 'você já mexeu neste jogo (nota, favorito, destaque ou dados)'
      when (select pg_catalog.count(*) from public.user_game_status_events e where e.user_game_id = v_id) > 1
        then 'o status do jogo mudou'
      when exists (select 1 from public.game_sessions x where x.user_game_id = v_id and x.deleted_at is null)
        then 'há sessões registradas'
      when exists (select 1 from public.game_completions x where x.user_game_id = v_id and x.deleted_at is null)
        then 'há conclusões registradas'
      when exists (select 1 from public.game_moments x where x.user_game_id = v_id and x.deleted_at is null)
        or exists (select 1 from public.captures x where x.user_game_id = v_id and x.deleted_at is null)
        or exists (select 1 from public.user_game_achievements x where x.user_game_id = v_id and x.deleted_at is null)
        then 'há momentos, capturas ou conquistas'
      when exists (select 1 from public.game_purchases x where x.user_game_id = v_id and x.deleted_at is null)
        or exists (select 1 from public.user_game_private_notes x where x.user_game_id = v_id and x.deleted_at is null)
        or exists (select 1 from public.collection_games x where x.user_game_id = v_id and x.deleted_at is null)
        then 'há compras, observações ou listas'
      when exists (
        select 1 from public.playtime_snapshots s where s.user_game_id = v_id and s.origin <> 'IMPORT'
      ) then 'há tempo declarado por você'
      else null
    end;
    if v_reason is null then
      perform public.trash_item('user_game', v_id);
      update public.external_library_entries
      set state = 'PENDING', imported_user_game_id = null
      where imported_user_game_id = v_id and user_id = v_uid;
      v_undone_games := v_undone_games + 1;
    else
      v_kept := v_kept || pg_catalog.jsonb_build_array(pg_catalog.jsonb_build_object('title', v_title, 'reason', v_reason));
    end if;
  end loop;

  foreach v_id in array v_run.created_completion_ids loop
    select * into v_comp from public.game_completions c where c.id = v_id and c.user_id = v_uid;
    if not found or v_comp.deleted_at is not null then
      continue;
    end if;
    select g.title into v_title
    from public.user_games ug join public.games g on g.id = ug.game_id where ug.id = v_comp.user_game_id;
    v_reason := case
      when v_comp.row_version > 1 or v_comp.origin <> 'IMPORT' then 'a conclusão foi editada depois da importação'
      when exists (select 1 from public.completion_participants p where p.completion_id = v_id and p.deleted_at is null)
        then 'há participantes na conclusão'
      when exists (select 1 from public.user_games ug where ug.id = v_comp.user_game_id and ug.status = 'COMPLETED')
        and (select pg_catalog.count(*) from public.game_completions c2
             where c2.user_game_id = v_comp.user_game_id and c2.deleted_at is null) = 1
        then 'é a única conclusão de um jogo marcado como concluído'
      else null
    end;
    if v_reason is null then
      perform public.trash_item('completion', v_id);
      v_undone_completions := v_undone_completions + 1;
    else
      v_kept := v_kept || pg_catalog.jsonb_build_array(pg_catalog.jsonb_build_object('title', v_title, 'reason', v_reason));
    end if;
  end loop;

  update public.import_runs set undone_at = pg_catalog.now() where id = v_run.id;
  return pg_catalog.jsonb_build_object(
    'undone_games', v_undone_games, 'undone_completions', v_undone_completions, 'kept', v_kept
  );
end;
$$;

-- Desconectar: credenciais apagadas, conta DISCONNECTED; jogos, snapshots e origin ficam.
-- O staging pode ser removido (só o que ainda não virou jogo) ou mantido.
create function public.disconnect_integration(
  p_source public.integration_source,
  p_remove_staging boolean default false
)
returns public.integration_accounts
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := private.require_uid();
  v_account public.integration_accounts;
begin
  select * into v_account from public.integration_accounts a
  where a.user_id = v_uid and a.source = p_source for update;
  if not found then
    raise exception 'conta não encontrada' using errcode = 'P0002';
  end if;
  delete from public.integration_credentials where integration_account_id = v_account.id;
  if p_remove_staging then
    delete from public.external_library_entries e
    where e.integration_account_id = v_account.id and e.state <> 'IMPORTED';
  end if;
  update public.integration_accounts
  set status = 'DISCONNECTED', last_error_code = null, updated_at = pg_catalog.now()
  where id = v_account.id
  returning * into v_account;
  return v_account;
end;
$$;

-- Tempo por fonte de um jogo, com a loja de origem ("Playnite/Epic 10 h").
create function public.game_import_sources(p_user_game_id uuid)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_uid uuid := private.require_uid();
begin
  return coalesce((
    select pg_catalog.jsonb_agg(pg_catalog.jsonb_build_object(
      'source', a.source, 'store', e.store, 'playtime_seconds', e.playtime_seconds,
      'last_played_at', e.last_played_at
    ) order by e.store, e.id)
    from public.external_library_entries e
    join public.integration_accounts a on a.id = e.integration_account_id
    where e.user_id = v_uid and e.imported_user_game_id = p_user_game_id and e.state = 'IMPORTED'
  ), '[]'::jsonb);
end;
$$;

-- ---------------------------------------------------------------------------
-- 8. LGPD e grants
-- ---------------------------------------------------------------------------

insert into private.personal_data_registry (table_name, owner_column, in_export, deletion) values
  ('integration_accounts', 'user_id', true, 'CASCADE de profiles; desconectar mantém a conta como DISCONNECTED'),
  ('integration_credentials', 'user_id', false, 'CASCADE de profiles e da conta; apagada ao desconectar; nunca exportada'),
  ('external_library_entries', 'user_id', true, 'CASCADE de profiles e da conta; removível ao desconectar'),
  ('import_runs', 'user_id', true, 'CASCADE de profiles'),
  ('import_suggestions', 'user_id', true, 'CASCADE de profiles, da entrada e do jogo');

revoke execute on all functions in schema private from public;
grant execute on function private.store_platform_id(text) to authenticated, service_role;

revoke all on function
  public.integration_upsert_account(public.integration_source, text, text),
  public.integration_record_error(uuid, text),
  public.import_stage_entries(uuid, jsonb),
  public.import_summary(uuid),
  public.import_review(uuid, text, integer, integer),
  public.import_resolve_entry(uuid, text, uuid),
  public.import_accept(uuid, uuid[], public.user_game_status),
  public.import_resolve_suggestion(uuid, boolean),
  public.import_last_run(),
  public.import_undo_last(),
  public.disconnect_integration(public.integration_source, boolean),
  public.game_import_sources(uuid)
from public, anon, authenticated;

grant execute on function
  public.integration_upsert_account(public.integration_source, text, text),
  public.integration_record_error(uuid, text),
  public.import_stage_entries(uuid, jsonb),
  public.import_summary(uuid),
  public.import_review(uuid, text, integer, integer),
  public.import_resolve_entry(uuid, text, uuid),
  public.import_accept(uuid, uuid[], public.user_game_status),
  public.import_resolve_suggestion(uuid, boolean),
  public.import_last_run(),
  public.import_undo_last(),
  public.disconnect_integration(public.integration_source, boolean),
  public.game_import_sources(uuid)
to authenticated, service_role;
