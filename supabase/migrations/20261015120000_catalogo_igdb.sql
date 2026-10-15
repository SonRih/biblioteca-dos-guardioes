-- Fase 4.5 / Etapa 4.5A — busca no IGDB (ADR-041).
--
-- 1. Taxonomia de plataformas: família "PC" e as plataformas do IGDB como
--    filhas das famílias (doc 04 §4), com o igdb_id para o mapeamento.
-- 2. Cache curto de respostas da fonte por termo normalizado (dado global).
-- 3. Limite por usuário das funções do catálogo (log operacional de 1 dia).
-- 4. Token de app da integração guardado no Vault (nunca em tabela).
-- 5. Saúde da conexão (dado global, sem detalhes do provedor).
-- 6. catalog_lookup: quais referências externas já estão no catálogo e na
--    biblioteca de quem busca.
--
-- Tudo de 2 a 6 é só da service role (Edge Functions). Clientes não têm acesso.

-- ---------------------------------------------------------------------------
-- 1. Plataformas
-- ---------------------------------------------------------------------------

-- PC entra como família própria (não é loja): jogos de catálogo existem no PC
-- sem dizer em qual loja. Lojas continuam sendo onde o usuário tem o jogo.
update public.platforms set sort_order = sort_order + 1 where sort_order >= 4;

insert into public.platforms (slug, name, kind, sort_order) values
  ('pc', 'PC', 'OTHER', 4);

-- Filhas: mapeamento de dimensão (igdb_id não é identidade). O app mostra as
-- famílias nos formulários; as filhas aparecem nos dados vindos do catálogo.
insert into public.platforms (slug, name, kind, parent_id, igdb_id, sort_order)
select v.slug, v.name, f.kind, f.id, v.igdb_id, v.sort_order
from (values
  ('windows', 'PC (Windows)', 'pc', 6, 1),
  ('mac', 'Mac', 'pc', 14, 2),
  ('linux', 'Linux', 'pc', 3, 3),
  ('ps5', 'PS5', 'playstation', 167, 1),
  ('ps4', 'PS4', 'playstation', 48, 2),
  ('ps3', 'PS3', 'playstation', 9, 3),
  ('ps2', 'PS2', 'playstation', 8, 4),
  ('ps1', 'PS1', 'playstation', 7, 5),
  ('ps-vita', 'PS Vita', 'playstation', 46, 6),
  ('psp', 'PSP', 'playstation', 38, 7),
  ('xbox-series', 'Xbox Series X|S', 'xbox', 169, 1),
  ('xbox-one', 'Xbox One', 'xbox', 49, 2),
  ('xbox-360', 'Xbox 360', 'xbox', 12, 3),
  ('xbox-original', 'Xbox (original)', 'xbox', 11, 4),
  ('switch-2', 'Switch 2', 'nintendo', 508, 1),
  ('switch', 'Switch', 'nintendo', 130, 2),
  ('wii-u', 'Wii U', 'nintendo', 41, 3),
  ('wii', 'Wii', 'nintendo', 5, 4),
  ('3ds', '3DS', 'nintendo', 37, 5),
  ('ds', 'DS', 'nintendo', 20, 6),
  ('gamecube', 'GameCube', 'nintendo', 21, 7),
  ('n64', 'Nintendo 64', 'nintendo', 4, 8),
  ('snes', 'Super Nintendo', 'nintendo', 19, 9),
  ('nes', 'NES', 'nintendo', 18, 10)
) as v (slug, name, family, igdb_id, sort_order)
join public.platforms f on f.slug = v.family;

-- ---------------------------------------------------------------------------
-- 2. Cache de respostas da fonte (termo normalizado → candidatos, sem dado de usuário)
-- ---------------------------------------------------------------------------

create table private.catalog_search_cache (
  cache_key text primary key,
  payload jsonb not null,
  expires_at timestamptz not null,
  created_at timestamptz not null default now(),
  constraint catalog_search_cache_key_length check (char_length(cache_key) between 1 and 200)
);

create index catalog_search_cache_expires_at_idx on private.catalog_search_cache (expires_at);

revoke all on table private.catalog_search_cache from public, anon, authenticated;

create function public.catalog_cache_get(p_key text)
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select c.payload from private.catalog_search_cache c
  where c.cache_key = p_key and c.expires_at > now();
$$;

-- Grava (ou renova) a entrada; TTL entre 1 s e 1 h; payload até 512 kB.
-- Aproveita para apagar entradas vencidas (em lotes pequenos).
create function public.catalog_cache_put(p_key text, p_payload jsonb, p_ttl_seconds integer)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if p_payload is null or pg_catalog.pg_column_size(p_payload) > 524288 then
    raise exception 'payload do cache inválido' using errcode = '22023';
  end if;
  insert into private.catalog_search_cache (cache_key, payload, expires_at)
  values (
    p_key,
    p_payload,
    now() + pg_catalog.make_interval(secs => least(greatest(coalesce(p_ttl_seconds, 0), 1), 3600))
  )
  on conflict (cache_key) do update
    set payload = excluded.payload, expires_at = excluded.expires_at, created_at = now();
  delete from private.catalog_search_cache
  where cache_key in (
    select c.cache_key from private.catalog_search_cache c
    where c.expires_at <= now()
    limit 100
  );
end;
$$;

-- ---------------------------------------------------------------------------
-- 3. Limite por usuário (janela deslizante). Guarda só usuário, ação e instante,
--    por no máximo 1 dia; some com a conta (CASCADE). Não entra na exportação:
--    é log operacional de proteção contra abuso (doc 05).
-- ---------------------------------------------------------------------------

create table private.catalog_rate_events (
  user_id uuid not null references public.profiles (id) on delete cascade,
  action text not null,
  created_at timestamptz not null default now(),
  constraint catalog_rate_events_action check (action in ('search', 'import'))
);

create index catalog_rate_events_user_action_idx
  on private.catalog_rate_events (user_id, action, created_at);
create index catalog_rate_events_created_at_idx on private.catalog_rate_events (created_at);

revoke all on table private.catalog_rate_events from public, anon, authenticated;

-- Consome uma unidade da cota; `false` quando o usuário já atingiu o limite.
create function public.consume_catalog_quota(
  p_user_id uuid,
  p_action text,
  p_limit integer,
  p_window_seconds integer
)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_used integer;
begin
  if p_user_id is null or p_limit is null or p_limit < 1
    or p_window_seconds is null or p_window_seconds not between 1 and 86400 then
    raise exception 'cota inválida' using errcode = '22023';
  end if;
  -- Uma chamada por vez para o mesmo usuário e ação (contagem consistente).
  perform pg_catalog.pg_advisory_xact_lock(
    pg_catalog.hashtextextended('catalog_quota:' || p_user_id::text || ':' || p_action, 0)
  );
  delete from private.catalog_rate_events e
  where e.created_at < now() - interval '1 day'
    and e.ctid in (
      select o.ctid from private.catalog_rate_events o
      where o.created_at < now() - interval '1 day'
      limit 500
    );
  select count(*) into v_used
  from private.catalog_rate_events e
  where e.user_id = p_user_id
    and e.action = p_action
    and e.created_at > now() - pg_catalog.make_interval(secs => p_window_seconds);
  if v_used >= p_limit then
    return false;
  end if;
  insert into private.catalog_rate_events (user_id, action) values (p_user_id, p_action);
  return true;
end;
$$;

-- ---------------------------------------------------------------------------
-- 4. Token de app da integração (client credentials) no Vault. Nunca em
--    tabela comum, log ou resposta. O segredo é JSON: token + expiração.
-- ---------------------------------------------------------------------------

create function public.integration_app_token(p_source public.external_source)
returns table (access_token text, expires_at timestamptz)
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_secret jsonb;
begin
  select s.decrypted_secret::jsonb into v_secret
  from vault.decrypted_secrets s
  where s.name = 'integration_app_token_' || pg_catalog.lower(p_source::text);
  if v_secret is null then
    return;
  end if;
  return query select v_secret ->> 'access_token', (v_secret ->> 'expires_at')::timestamptz;
end;
$$;

create function public.save_integration_app_token(
  p_source public.external_source,
  p_access_token text,
  p_expires_at timestamptz
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_name text := 'integration_app_token_' || pg_catalog.lower(p_source::text);
  v_value text;
  v_id uuid;
begin
  if p_access_token is null or char_length(p_access_token) not between 1 and 1000 or p_expires_at is null then
    raise exception 'token inválido' using errcode = '22023';
  end if;
  v_value := pg_catalog.jsonb_build_object('access_token', p_access_token, 'expires_at', p_expires_at)::text;
  perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended(v_name, 0));
  select s.id into v_id from vault.secrets s where s.name = v_name;
  if v_id is null then
    perform vault.create_secret(v_value, v_name, 'Token de app da integração (Edge Functions; ADR-041)');
  else
    perform vault.update_secret(v_id, v_value);
  end if;
end;
$$;

-- ---------------------------------------------------------------------------
-- 5. Saúde da conexão (Configurações → Saúde das conexões). Só instantes e um
--    código interno curto; nada do provedor é exposto ao usuário.
-- ---------------------------------------------------------------------------

create table private.integration_health (
  source public.external_source primary key,
  last_success_at timestamptz,
  last_failure_at timestamptz,
  last_failure_code text,
  updated_at timestamptz not null default now(),
  constraint integration_health_code_format check (last_failure_code ~ '^[a-z0-9_]{1,60}$')
);

revoke all on table private.integration_health from public, anon, authenticated;

create function public.record_integration_health(
  p_source public.external_source,
  p_ok boolean,
  p_code text default null
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into private.integration_health as h (source, last_success_at, last_failure_at, last_failure_code)
  values (
    p_source,
    case when p_ok then now() end,
    case when not p_ok then now() end,
    case when not p_ok then coalesce(p_code, 'unknown') end
  )
  on conflict (source) do update set
    last_success_at = case when p_ok then now() else h.last_success_at end,
    last_failure_at = case when not p_ok then now() else h.last_failure_at end,
    last_failure_code = case when not p_ok then coalesce(p_code, 'unknown') else h.last_failure_code end,
    updated_at = now();
end;
$$;

create function public.integration_health(p_source public.external_source)
returns table (last_success_at timestamptz, last_failure_at timestamptz)
language sql
stable
security definer
set search_path = ''
as $$
  select h.last_success_at, h.last_failure_at
  from private.integration_health h
  where h.source = p_source;
$$;

-- ---------------------------------------------------------------------------
-- 6. Referências externas já no catálogo (e se estão na biblioteca de quem
--    busca). O user_id vem do token, validado pela Edge Function.
-- ---------------------------------------------------------------------------

create function public.catalog_lookup(
  p_user_id uuid,
  p_source public.external_source,
  p_external_ids text[]
)
returns table (external_id text, game_id uuid, user_game_id uuid)
language sql
stable
security definer
set search_path = ''
as $$
  select
    r.external_id,
    g.id,
    (select ug.id from public.user_games ug
      where ug.user_id = p_user_id and ug.game_id = g.id and ug.deleted_at is null
      limit 1)
  from public.game_external_refs r
  join public.games g on g.id = r.game_id
  where r.source = p_source
    and r.external_id = any (p_external_ids[1:100])
    and g.owner_user_id is null;
$$;

-- ---------------------------------------------------------------------------
-- Grants: só a service role (Edge Functions).
-- ---------------------------------------------------------------------------

revoke execute on all functions in schema private from public;

revoke all on function
  public.catalog_cache_get(text),
  public.catalog_cache_put(text, jsonb, integer),
  public.consume_catalog_quota(uuid, text, integer, integer),
  public.integration_app_token(public.external_source),
  public.save_integration_app_token(public.external_source, text, timestamptz),
  public.record_integration_health(public.external_source, boolean, text),
  public.integration_health(public.external_source),
  public.catalog_lookup(uuid, public.external_source, text[])
from public, anon, authenticated;

grant execute on function
  public.catalog_cache_get(text),
  public.catalog_cache_put(text, jsonb, integer),
  public.consume_catalog_quota(uuid, text, integer, integer),
  public.integration_app_token(public.external_source),
  public.save_integration_app_token(public.external_source, text, timestamptz),
  public.record_integration_health(public.external_source, boolean, text),
  public.integration_health(public.external_source),
  public.catalog_lookup(uuid, public.external_source, text[])
to service_role;
