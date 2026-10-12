-- Fase 1 / Etapa 1A — base do schema.
--
-- Conteúdo:
--   - extensões usadas pelo domínio (citext, pg_trgm, unaccent) no schema `extensions`;
--   - schema `private` para funções internas, fora da API (ADR-038);
--   - enums da Fase 1 (doc 04 §3);
--   - UUID v7 próprio e validação de versão (ADR-020);
--   - validadores reutilizáveis (data parcial, fuso IANA, título normalizado);
--   - sequência `sync_seq` e triggers das colunas padrão [S] e dos eventos [E] (doc 04 §2.2/§2.3).

create extension if not exists citext with schema extensions;
create extension if not exists pg_trgm with schema extensions;
create extension if not exists unaccent with schema extensions;

-- ---------------------------------------------------------------------------
-- Schema interno (ADR-038). Não está em `api.schemas`, logo não vira endpoint.
-- USAGE é necessário porque políticas, defaults e CHECKs executam como o papel
-- que faz a consulta; EXECUTE é concedido função a função.
-- ---------------------------------------------------------------------------

create schema private;

revoke all on schema private from public;
grant usage on schema private to anon, authenticated, service_role;

-- Toda função nasce executável por PUBLIC, e `alter default privileges ... in
-- schema` não remove esse padrão global (só acrescenta). Por isso cada migration
-- que cria funções em `private` termina com `revoke execute on all functions`.

-- ---------------------------------------------------------------------------
-- Enums da Fase 1 (doc 04 §3). Extensíveis apenas por migration.
-- A ordem de `visibility` é da mais para a menos restritiva: `least()` dá a
-- visibilidade efetiva de uma cadeia (ADR-018).
-- ---------------------------------------------------------------------------

create type public.visibility as enum ('PRIVATE', 'FRIENDS', 'PUBLIC');
create type public.data_origin as enum ('MANUAL', 'IMPORT', 'SUGGESTION_ACCEPTED', 'SYSTEM');
create type public.date_precision as enum ('DAY', 'MONTH', 'YEAR', 'UNKNOWN');
create type public.user_game_status as enum ('BACKLOG', 'PLAYING', 'ON_HOLD', 'DROPPED', 'COMPLETED');
create type public.hold_reason as enum ('WAITING_GROUP', 'WAITING_CONTENT', 'TAKING_BREAK', 'OTHER');
create type public.tracking_mode as enum ('STORY', 'OPEN_ENDED');
create type public.completion_kind as enum ('MAIN', 'MAIN_PLUS_EXTRAS', 'FULL', 'CHALLENGE', 'OTHER');
create type public.play_mode as enum ('SOLO', 'COOP_LOCAL', 'COOP_ONLINE');
create type public.participant_kind as enum ('USER', 'GUEST', 'REMOVED');
create type public.participant_status as enum ('PENDING', 'ACCEPTED', 'DECLINED');
create type public.moment_type as enum ('MOMENT', 'MILESTONE', 'FUNNY', 'OTHER');
create type public.playtime_source as enum ('MANUAL', 'STEAM', 'GOG', 'EPIC', 'PLAYNITE', 'OTHER');
create type public.session_source as enum ('MANUAL', 'IMPORT');
create type public.external_source as enum ('IGDB', 'STEAM', 'GOG', 'EPIC', 'PLAYNITE', 'OTHER');
create type public.game_relation_type as enum ('REMAKE_OF', 'REMASTER_OF', 'PORT_OF', 'EDITION_OF', 'SEQUEL_OF');
create type public.platform_kind as enum ('PC_STORE', 'CONSOLE', 'MOBILE', 'OTHER');
create type public.app_role as enum ('CURATOR', 'ADMIN');

-- ---------------------------------------------------------------------------
-- UUID v7 (ADR-020, RFC 9562). PG 17 não tem `uuidv7()` nativo.
--
-- Layout: 48 bits de Unix ms | versão 7 | 12 bits de fração do ms (método 3 da
-- RFC: ordena também dentro do mesmo milissegundo) | variante 10 | 62 bits aleatórios.
-- Os bits aleatórios e a variante vêm de `gen_random_uuid()`.
-- ---------------------------------------------------------------------------

create function private.uuid_generate_v7()
returns uuid
language plpgsql
volatile
parallel safe
set search_path = ''
as $$
declare
  v_us bigint := floor(extract(epoch from clock_timestamp()) * 1000000)::bigint;
  v_ms bigint := v_us / 1000;
  v_sub integer := ((v_us % 1000) * 4096 / 1000)::integer;
  v_bytes bytea := pg_catalog.uuid_send(pg_catalog.gen_random_uuid());
begin
  v_bytes := overlay(v_bytes placing substring(pg_catalog.int8send(v_ms) from 3 for 6) from 1 for 6);
  v_bytes := pg_catalog.set_byte(v_bytes, 6, (7 << 4) | (v_sub >> 8));
  v_bytes := pg_catalog.set_byte(v_bytes, 7, v_sub & 255);
  return pg_catalog.encode(v_bytes, 'hex')::uuid;
end;
$$;

comment on function private.uuid_generate_v7() is
  'UUID v7 (RFC 9562) gerado no servidor para catálogo e registros de sistema (ADR-020).';

-- Validação de versão dos IDs recebidos do cliente: versão 7 e variante RFC 9562.
create function private.uuid_is_v7(p_id uuid)
returns boolean
language sql
immutable
strict
parallel safe
set search_path = ''
as $$
  select pg_catalog.get_byte(pg_catalog.uuid_send(p_id), 6) >> 4 = 7
     and pg_catalog.get_byte(pg_catalog.uuid_send(p_id), 8) >> 6 = 2;
$$;

-- ---------------------------------------------------------------------------
-- Validadores reutilizáveis.
-- ---------------------------------------------------------------------------

-- Data parcial (doc 04 §2.4): UNKNOWN ⇔ data nula; MONTH guarda o dia 1;
-- YEAR guarda 1º de janeiro.
create function private.is_valid_partial_date(p_date date, p_precision public.date_precision)
returns boolean
language sql
immutable
parallel safe
set search_path = ''
as $$
  select case
    when p_precision is null then false
    when p_precision = 'UNKNOWN' then p_date is null
    when p_date is null then false
    when p_precision = 'DAY' then true
    when p_precision = 'MONTH' then extract(day from p_date) = 1
    when p_precision = 'YEAR' then extract(day from p_date) = 1 and extract(month from p_date) = 1
  end;
$$;

-- Fuso IANA conhecido pelo servidor. Consulta o catálogo de fusos, por isso STABLE.
create function private.is_valid_timezone(p_tz text)
returns boolean
language sql
stable
strict
parallel safe
set search_path = ''
as $$
  select exists (select 1 from pg_catalog.pg_timezone_names where name = p_tz);
$$;

-- Título normalizado para busca e matching (ADR-011): minúsculas, sem acento,
-- sem apóstrofos ("let's" → "lets"), demais pontuações viram espaço, espaços
-- colapsados. `unaccent` com dicionário explícito é determinístico, o que
-- permite usar a função em coluna gerada.
create function private.normalize_title(p_title text)
returns text
language sql
immutable
strict
parallel safe
set search_path = ''
as $$
  select pg_catalog.btrim(
    pg_catalog.regexp_replace(
      pg_catalog.regexp_replace(
        pg_catalog.regexp_replace(
          pg_catalog.lower(extensions.unaccent('extensions.unaccent'::regdictionary, p_title)),
          '[''’‘`´]', '', 'g'
        ),
        '[[:punct:]™®©“”–—…·¡¿]', ' ', 'g'
      ),
      '\s+', ' ', 'g'
    )
  );
$$;

-- Usadas em DEFAULT, CHECK e colunas geradas: executam com o papel de quem escreve.
grant execute on function
  private.uuid_generate_v7(),
  private.uuid_is_v7(uuid),
  private.is_valid_partial_date(date, public.date_precision),
  private.is_valid_timezone(text),
  private.normalize_title(text)
to anon, authenticated, service_role;

-- ---------------------------------------------------------------------------
-- Sincronização (doc 04 §2.2, ADR-029): `server_seq` vem de uma sequência
-- global para o pull incremental. Só os triggers (SECURITY DEFINER) a usam.
-- ---------------------------------------------------------------------------

create sequence private.sync_seq as bigint;

revoke all on sequence private.sync_seq from public, anon, authenticated;

-- Colunas padrão [S]: id, user_id, created_at, updated_at, row_version, server_seq.
-- O servidor é dono de created_at/updated_at/row_version/server_seq (sobrescreve o
-- que vier); id e user_id são identidade e não mudam.
create function private.tg_sync_columns()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if tg_op = 'INSERT' then
    if not private.uuid_is_v7(new.id) then
      raise exception 'id deve ser UUID v7 (%.%)', tg_table_schema, tg_table_name
        using errcode = 'check_violation';
    end if;
    new.created_at := pg_catalog.now();
    new.updated_at := new.created_at;
    new.row_version := 1;
  else
    if new.id is distinct from old.id or new.user_id is distinct from old.user_id then
      raise exception 'id e user_id são imutáveis (%.%)', tg_table_schema, tg_table_name
        using errcode = 'P0001';
    end if;
    new.created_at := old.created_at;
    new.updated_at := pg_catalog.now();
    new.row_version := old.row_version + 1;
  end if;
  new.server_seq := pg_catalog.nextval('private.sync_seq');
  return new;
end;
$$;

-- Eventos [E] (doc 04 §2.3): na inserção, o servidor define created_at e server_seq.
create function private.tg_event_insert()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not private.uuid_is_v7(new.id) then
    raise exception 'id deve ser UUID v7 (%.%)', tg_table_schema, tg_table_name
      using errcode = 'check_violation';
  end if;
  new.created_at := pg_catalog.now();
  new.server_seq := pg_catalog.nextval('private.sync_seq');
  return new;
end;
$$;

-- Eventos [E] não aceitam UPDATE nem DELETE. A única remoção é a cascata do pai
-- (expurgo da lixeira ou exclusão de conta), que chega por trigger de FK
-- (pg_trigger_depth() > 1). DELETE direto, inclusive por service role, falha.
create function private.tg_event_immutable()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if tg_op = 'DELETE' and pg_catalog.pg_trigger_depth() > 1 then
    return old;
  end if;
  raise exception 'evento imutável: % não é permitido em %.%', tg_op, tg_table_schema, tg_table_name
    using errcode = 'P0001';
end;
$$;

-- Tabelas com apenas created_at/updated_at (catálogo, perfil): servidor é o dono.
create function private.tg_touch_timestamps()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if tg_op = 'INSERT' then
    new.created_at := pg_catalog.now();
    new.updated_at := new.created_at;
  else
    new.created_at := old.created_at;
    new.updated_at := pg_catalog.now();
  end if;
  return new;
end;
$$;

comment on function private.tg_sync_columns() is 'Colunas padrão [S] (doc 04 §2.2).';
comment on function private.tg_event_insert() is 'Inserção de eventos [E] (doc 04 §2.3).';
comment on function private.tg_event_immutable() is 'Eventos [E] não aceitam UPDATE/DELETE, salvo cascata (doc 04 §2.3).';

-- Nenhuma função interna executável por PUBLIC (ADR-030). Grants explícitos acima continuam.
revoke execute on all functions in schema private from public;
