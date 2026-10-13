-- Fase 4 / Etapa 4A — adicionar jogos (doc 07, ADR-011, ADR-012, ADR-016).
--
-- 1. Defaults nas colunas preenchidas por trigger (pendência da Fase 2): os
--    tipos gerados deixam de exigi-las no INSERT; o trigger continua a autoridade.
-- 2. search_games: busca unificada (catálogo + manuais visíveis), trigram.
-- 3. create_manual_game e add_to_library: escrita atômica e idempotente
--    (SECURITY INVOKER: grants por coluna e RLS do próprio usuário).
-- 4. set_manual_playtime: correção do total MANUAL no mesmo dia como exceção
--    explícita e auditada ao [E] (decisão aprovada; doc 04 §6).

-- ---------------------------------------------------------------------------
-- 1. Defaults (o trigger sobrescreve server_seq, storage_path; visibilidade
--    padrão = a do usuário da sessão; sem sessão, PRIVATE)
-- ---------------------------------------------------------------------------

alter table public.user_games alter column server_seq set default 0;
alter table public.user_game_private_notes alter column server_seq set default 0;
alter table public.user_game_platforms alter column server_seq set default 0;
alter table public.user_game_status_events alter column server_seq set default 0;
alter table public.game_sessions alter column server_seq set default 0;
alter table public.playtime_snapshots alter column server_seq set default 0;
alter table public.game_completions alter column server_seq set default 0;
alter table public.completion_participants alter column server_seq set default 0;
alter table public.game_moments alter column server_seq set default 0;
alter table public.captures alter column server_seq set default 0;
alter table public.user_game_achievements alter column server_seq set default 0;
alter table public.user_settings alter column server_seq set default 0;

alter table public.captures alter column storage_path set default '';

alter table public.user_games
  alter column visibility set default private.default_visibility(auth.uid(), 'game');
alter table public.game_completions
  alter column visibility set default private.default_visibility(auth.uid(), 'completion');
alter table public.game_moments
  alter column visibility set default private.default_visibility(auth.uid(), 'moment');
alter table public.captures
  alter column visibility set default private.default_visibility(auth.uid(), 'capture');

-- O DEFAULT roda com o papel de quem insere.
grant execute on function private.default_visibility(uuid, text) to authenticated, service_role;

-- ---------------------------------------------------------------------------
-- 2. Busca unificada
-- ---------------------------------------------------------------------------

-- Jogos visíveis ao usuário (RLS de games) que casam com o termo, mais
-- relevantes primeiro. Jogos fundidos ficam de fora (use o destino).
create function public.search_games(p_query text, p_limit integer default 20)
returns table (
  id uuid,
  title text,
  first_release_on date,
  first_release_precision public.date_precision,
  cover_url text,
  tracking_hint public.tracking_mode,
  is_manual boolean,
  user_game_id uuid,
  related jsonb,
  score real
)
language sql
stable
security invoker
set search_path = ''
as $$
  with q as (
    select private.normalize_title(p_query) as term
  ),
  matches as (
    select g.*, extensions.word_similarity(q.term, g.normalized_title) as sim
    from public.games g, q
    where q.term <> ''
      and g.merged_into_game_id is null
      and (
        g.normalized_title like '%' || q.term || '%'
        or extensions.word_similarity(q.term, g.normalized_title) > 0.45
      )
  )
  select
    m.id,
    m.title,
    m.first_release_on,
    m.first_release_precision,
    m.cover_url,
    m.tracking_hint,
    m.owner_user_id is not null,
    (select ug.id from public.user_games ug
      where ug.game_id = m.id and ug.user_id = (select auth.uid()) and ug.deleted_at is null),
    coalesce((
      select pg_catalog.jsonb_agg(pg_catalog.jsonb_build_object(
        'id', o.id, 'title', o.title, 'relation', r.relation_type,
        'direction', case when r.from_game_id = m.id then 'to' else 'from' end
      ) order by o.title)
      from public.game_relations r
      join public.games o on o.id = case when r.from_game_id = m.id then r.to_game_id else r.from_game_id end
      where r.from_game_id = m.id or r.to_game_id = m.id
    ), '[]'::jsonb),
    (case when m.normalized_title = (select term from q) then 2 else 0 end
      + case when m.normalized_title like (select term from q) || '%' then 1 else 0 end
      + m.sim)::real as score
  from matches m
  order by 9 desc, m.title
  limit least(greatest(coalesce(p_limit, 20), 1), 50);
$$;

-- ---------------------------------------------------------------------------
-- 3. Jogo manual e adicionar à biblioteca
-- ---------------------------------------------------------------------------

-- Cria um jogo manual do usuário com gêneros e plataformas. Idempotente pelo id.
create function public.create_manual_game(
  p_game_id uuid,
  p_title text,
  p_first_release_on date default null,
  p_first_release_precision public.date_precision default 'UNKNOWN',
  p_cover_url text default null,
  p_banner_url text default null,
  p_tracking_hint public.tracking_mode default null,
  p_genre_ids uuid[] default '{}',
  p_platform_ids uuid[] default '{}',
  p_primary_genre_id uuid default null
)
returns public.games
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_uid uuid := (select auth.uid());
  v_game public.games;
begin
  if v_uid is null then
    raise exception 'autenticação necessária' using errcode = '42501';
  end if;

  select * into v_game from public.games g where g.id = p_game_id;
  if found then
    if v_game.owner_user_id is distinct from v_uid then
      raise exception 'p_game_id já usado' using errcode = '23505';
    end if;
    return v_game;
  end if;

  insert into public.games (
    id, owner_user_id, title, first_release_on, first_release_precision, cover_url, banner_url, tracking_hint
  ) values (
    p_game_id, v_uid, pg_catalog.btrim(p_title), p_first_release_on, p_first_release_precision,
    nullif(pg_catalog.btrim(p_cover_url), ''), nullif(pg_catalog.btrim(p_banner_url), ''), p_tracking_hint
  )
  returning * into v_game;

  insert into public.game_genres (game_id, genre_id, is_primary)
  select p_game_id, gid, gid = p_primary_genre_id
  from unnest(coalesce(p_genre_ids, '{}')) as gid
  on conflict do nothing;

  insert into public.game_platforms (game_id, platform_id)
  select p_game_id, pid from unnest(coalesce(p_platform_ids, '{}')) as pid
  on conflict do nothing;

  return v_game;
end;
$$;

-- Adiciona um jogo à biblioteca com status inicial declarado (ADR-012), plataformas
-- e, se COMPLETED, uma conclusão mínima (data pode ser desconhecida, ADR-013) na
-- mesma transação. Idempotente pelo id do user_game.
create function public.add_to_library(
  p_user_game_id uuid,
  p_game_id uuid,
  p_status public.user_game_status default 'BACKLOG',
  p_hold_reason public.hold_reason default null,
  p_tracking_mode public.tracking_mode default 'STORY',
  p_platform_ids uuid[] default '{}',
  p_visibility public.visibility default null,
  p_completion_id uuid default null,
  p_completed_on date default null,
  p_completed_precision public.date_precision default 'UNKNOWN'
)
returns public.user_games
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_uid uuid := (select auth.uid());
  v_ug public.user_games;
begin
  if v_uid is null then
    raise exception 'autenticação necessária' using errcode = '42501';
  end if;

  select * into v_ug from public.user_games ug where ug.id = p_user_game_id;
  if found then
    if v_ug.user_id <> v_uid then
      raise exception 'p_user_game_id já usado' using errcode = '23505';
    end if;
    return v_ug;
  end if;

  if p_status = 'COMPLETED' and p_completion_id is null then
    raise exception 'COMPLETED exige a conclusão (p_completion_id)' using errcode = '22023';
  end if;

  insert into public.user_games (id, user_id, game_id, status, hold_reason, tracking_mode, visibility)
  values (
    p_user_game_id, v_uid, p_game_id, p_status, p_hold_reason, p_tracking_mode,
    coalesce(p_visibility, private.default_visibility(v_uid, 'game'))
  )
  returning * into v_ug;

  insert into public.user_game_platforms (id, user_id, user_game_id, platform_id)
  select private.uuid_generate_v7(), v_uid, p_user_game_id, pid
  from unnest(coalesce(p_platform_ids, '{}')) as pid;

  if p_status = 'COMPLETED' then
    insert into public.game_completions (id, user_id, user_game_id, completed_on, date_precision)
    values (p_completion_id, v_uid, p_user_game_id, p_completed_on, p_completed_precision);
  end if;

  return v_ug;
end;
$$;

-- ---------------------------------------------------------------------------
-- 4. Total MANUAL de tempo de jogo (ADR-016) com correção no mesmo dia
-- ---------------------------------------------------------------------------

-- Auditoria das correções: o valor substituído nunca se perde.
create table public.playtime_snapshot_corrections (
  id uuid primary key default private.uuid_generate_v7(),
  user_id uuid not null references public.profiles (id) on delete cascade,
  snapshot_id uuid not null references public.playtime_snapshots (id) on delete cascade,
  previous_total_seconds bigint not null,
  new_total_seconds bigint not null,
  corrected_at timestamptz not null default now(),
  constraint playtime_snapshot_corrections_id_v7 check (private.uuid_is_v7(id))
);

comment on table public.playtime_snapshot_corrections is
  'Correções no mesmo dia do total MANUAL (exceção auditada ao [E], doc 04 §6).';

create index playtime_snapshot_corrections_snapshot_idx on public.playtime_snapshot_corrections (snapshot_id);
create index playtime_snapshot_corrections_user_idx on public.playtime_snapshot_corrections (user_id, corrected_at);

alter table public.playtime_snapshot_corrections enable row level security;
revoke all on table public.playtime_snapshot_corrections from anon, authenticated;
grant select on table public.playtime_snapshot_corrections to authenticated;

create policy playtime_snapshot_corrections_select_own on public.playtime_snapshot_corrections
  for select to authenticated
  using (user_id = (select auth.uid()));

insert into private.personal_data_registry (table_name, owner_column, in_export, deletion)
values ('playtime_snapshot_corrections', 'user_id', true, 'CASCADE de profiles e do snapshot');

-- Exceções auditadas à imutabilidade [E]: fusão (só user_game_id) e correção do
-- total MANUAL no mesmo dia (só total_seconds/as_of de uma linha MANUAL).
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
  raise exception 'evento imutável: % não é permitido em %.%', tg_op, tg_table_schema, tg_table_name
    using errcode = 'P0001';
end;
$$;

-- Declara o total de horas (fonte MANUAL). No mesmo dia (UTC), substitui o
-- snapshot do dia e registra a correção; em outro dia, cria um novo (histórico).
-- Idempotente pelo id do snapshot.
create function public.set_manual_playtime(
  p_user_game_id uuid,
  p_snapshot_id uuid,
  p_total_seconds bigint
)
returns public.playtime_snapshots
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := private.require_uid();
  v_ug public.user_games;
  v_snapshot public.playtime_snapshots;
  v_now timestamptz := pg_catalog.now();
begin
  if p_snapshot_id is null or not private.uuid_is_v7(p_snapshot_id) then
    raise exception 'p_snapshot_id deve ser UUID v7' using errcode = '22023';
  end if;
  if p_total_seconds is null or p_total_seconds < 0 or p_total_seconds > 360000000 then
    raise exception 'total inválido' using errcode = 'check_violation';
  end if;

  select * into v_snapshot from public.playtime_snapshots s where s.id = p_snapshot_id;
  if found then
    if v_snapshot.user_id <> v_uid or v_snapshot.user_game_id <> p_user_game_id then
      raise exception 'p_snapshot_id já usado em outra mutação' using errcode = '23505';
    end if;
    return v_snapshot;
  end if;

  v_ug := private.lock_user_game(p_user_game_id, v_uid);

  select * into v_snapshot from public.playtime_snapshots s
  where s.user_game_id = v_ug.id and s.source = 'MANUAL'
    and s.as_of_date = (v_now at time zone 'UTC')::date
  for update;

  if not found then
    insert into public.playtime_snapshots (id, user_id, user_game_id, source, total_seconds, as_of)
    values (p_snapshot_id, v_uid, v_ug.id, 'MANUAL', p_total_seconds, v_now)
    returning * into v_snapshot;
    return v_snapshot;
  end if;

  if v_snapshot.total_seconds = p_total_seconds then
    return v_snapshot;
  end if;

  insert into public.playtime_snapshot_corrections (user_id, snapshot_id, previous_total_seconds, new_total_seconds)
  values (v_uid, v_snapshot.id, v_snapshot.total_seconds, p_total_seconds);

  perform pg_catalog.set_config('app.manual_playtime_correction', 'on', true);
  update public.playtime_snapshots set total_seconds = p_total_seconds, as_of = v_now
  where id = v_snapshot.id
  returning * into v_snapshot;
  perform pg_catalog.set_config('app.manual_playtime_correction', 'off', true);

  return v_snapshot;
end;
$$;

-- ---------------------------------------------------------------------------
-- Grants
-- ---------------------------------------------------------------------------

revoke execute on all functions in schema private from public;
grant execute on function private.default_visibility(uuid, text) to authenticated, service_role;

revoke all on function
  public.search_games(text, integer),
  public.create_manual_game(
    uuid, text, date, public.date_precision, text, text, public.tracking_mode, uuid[], uuid[], uuid
  ),
  public.add_to_library(
    uuid, uuid, public.user_game_status, public.hold_reason, public.tracking_mode, uuid[],
    public.visibility, uuid, date, public.date_precision
  ),
  public.set_manual_playtime(uuid, uuid, bigint)
from public, anon, authenticated;

grant execute on function
  public.search_games(text, integer),
  public.create_manual_game(
    uuid, text, date, public.date_precision, text, text, public.tracking_mode, uuid[], uuid[], uuid
  ),
  public.add_to_library(
    uuid, uuid, public.user_game_status, public.hold_reason, public.tracking_mode, uuid[],
    public.visibility, uuid, date, public.date_precision
  ),
  public.set_manual_playtime(uuid, uuid, bigint)
to authenticated;
