-- Fase 8.5 / Etapa 8.5A — cronômetro de sessão com estado no servidor (ADR-052).
--
-- - active_sessions: no máximo uma por usuário; started_at do servidor.
-- - start_session / switch_session_game / stop_session / cancel_session:
--   únicas escritas. stop_session calcula a duração no servidor e cria a
--   game_session pelo mesmo INSERT das manuais (XP pela regra de sessão).
-- - Status nunca muda aqui (ADR-012).

create table public.active_sessions (
  user_id uuid primary key references public.profiles (id) on delete cascade,
  -- Vira o id da game_session ao encerrar (stop idempotente).
  id uuid not null unique,
  user_game_id uuid not null references public.user_games (id) on delete cascade,
  platform_id uuid references public.platforms (id) on delete set null,
  started_at timestamptz not null default now(),
  created_at timestamptz not null default now(),
  constraint active_sessions_id_v7 check (private.uuid_is_v7(id))
);

comment on table public.active_sessions is
  'Cronômetro em andamento (ADR-052): uma por usuário, started_at do servidor. Escrita só por RPC.';

create index active_sessions_user_game_id_idx on public.active_sessions (user_game_id);
create index active_sessions_platform_id_idx on public.active_sessions (platform_id);

alter table public.active_sessions enable row level security;
revoke all on table public.active_sessions from anon, authenticated;
grant select on table public.active_sessions to authenticated;

create policy active_sessions_select_own on public.active_sessions
  for select to authenticated using (user_id = (select auth.uid()));

-- Jogo na lixeira descarta o cronômetro dele (restaurar não o reativa).
create function private.tg_user_games_trash_active_session()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if new.deleted_at is not null and old.deleted_at is null then
    delete from public.active_sessions where user_game_id = new.id;
  end if;
  return null;
end;
$$;

create trigger user_games_trash_active_session after update of deleted_at on public.user_games
  for each row execute function private.tg_user_games_trash_active_session();

-- ---------------------------------------------------------------------------
-- RPCs
-- ---------------------------------------------------------------------------

create function public.start_session(p_session_id uuid, p_user_game_id uuid, p_platform_id uuid default null)
returns public.active_sessions
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := private.require_uid();
  v_active public.active_sessions;
begin
  if p_session_id is null or not private.uuid_is_v7(p_session_id) then
    raise exception 'p_session_id deve ser UUID v7' using errcode = '22023';
  end if;
  perform private.lock_user_game(p_user_game_id, v_uid);

  select * into v_active from public.active_sessions a where a.user_id = v_uid for update;
  if found then
    if v_active.id = p_session_id then
      return v_active;
    end if;
    raise exception 'já existe uma sessão em andamento'
      using errcode = 'P0001', hint = 'session_active';
  end if;
  if exists (select 1 from public.game_sessions s where s.id = p_session_id) then
    raise exception 'p_session_id já usado' using errcode = '23505';
  end if;

  insert into public.active_sessions (user_id, id, user_game_id, platform_id, started_at)
  values (v_uid, p_session_id, p_user_game_id, p_platform_id, pg_catalog.now())
  returning * into v_active;
  return v_active;
end;
$$;

-- Iniciou no jogo errado: troca o jogo e mantém o started_at.
create function public.switch_session_game(p_user_game_id uuid)
returns public.active_sessions
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := private.require_uid();
  v_active public.active_sessions;
begin
  perform private.lock_user_game(p_user_game_id, v_uid);
  update public.active_sessions set user_game_id = p_user_game_id, platform_id = null
  where user_id = v_uid
  returning * into v_active;
  if not found then
    raise exception 'nenhuma sessão em andamento' using errcode = 'P0002';
  end if;
  return v_active;
end;
$$;

create function public.stop_session(
  p_session_id uuid,
  p_note text default null,
  p_confirm_long boolean default false,
  p_duration_seconds integer default null
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := private.require_uid();
  v_active public.active_sessions;
  v_elapsed integer;
  v_duration integer;
  v_saved public.game_sessions;
begin
  select * into v_active from public.active_sessions a
  where a.user_id = v_uid and a.id = p_session_id
  for update;

  if not found then
    -- Repetição depois de gravada: devolve a sessão já criada.
    select * into v_saved from public.game_sessions s where s.id = p_session_id and s.user_id = v_uid;
    if found then
      return pg_catalog.jsonb_build_object(
        'status', 'SAVED', 'session_id', v_saved.id, 'duration_seconds', v_saved.duration_seconds
      );
    end if;
    raise exception 'sessão não encontrada' using errcode = 'P0002';
  end if;

  v_elapsed := floor(extract(epoch from pg_catalog.now() - v_active.started_at))::integer;

  if v_elapsed < 60 then
    delete from public.active_sessions where user_id = v_uid;
    return pg_catalog.jsonb_build_object(
      'status', 'TOO_SHORT', 'session_id', v_active.id, 'duration_seconds', v_elapsed
    );
  end if;

  if v_elapsed > 43200 and not coalesce(p_confirm_long, false) then
    return pg_catalog.jsonb_build_object(
      'status', 'NEEDS_CONFIRMATION', 'session_id', v_active.id, 'duration_seconds', v_elapsed
    );
  end if;

  -- O ajuste só diminui a duração calculada (nunca inventa horas).
  if p_duration_seconds is not null and (p_duration_seconds < 60 or p_duration_seconds > v_elapsed) then
    raise exception 'a duração ajustada precisa ficar entre 1 min e o tempo do cronômetro'
      using errcode = '22023';
  end if;
  v_duration := least(coalesce(p_duration_seconds, v_elapsed), 86400);

  insert into public.game_sessions (
    id, user_id, user_game_id, local_date, tz, started_at, ended_at, duration_seconds,
    platform_id, note, source, origin
  ) values (
    v_active.id, v_uid, v_active.user_game_id,
    private.user_local_date(v_uid, v_active.started_at), private.user_timezone(v_uid),
    v_active.started_at, v_active.started_at + pg_catalog.make_interval(secs => v_duration), v_duration,
    v_active.platform_id, nullif(pg_catalog.btrim(p_note), ''), 'MANUAL', 'MANUAL'
  );
  delete from public.active_sessions where user_id = v_uid;

  return pg_catalog.jsonb_build_object(
    'status', 'SAVED', 'session_id', v_active.id, 'duration_seconds', v_duration
  );
end;
$$;

create function public.cancel_session()
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := private.require_uid();
begin
  delete from public.active_sessions where user_id = v_uid;
  return found;
end;
$$;

-- Sessão em andamento com a hora do servidor (o relógio da tela corrige a
-- diferença) e o número da sessão no jogo. NULL sem cronômetro.
create function public.current_session()
returns jsonb
language sql
stable
security invoker
set search_path = ''
as $$
  select pg_catalog.jsonb_build_object(
    'id', a.id,
    'user_game_id', a.user_game_id,
    'platform_id', a.platform_id,
    'started_at', a.started_at,
    'server_now', pg_catalog.now(),
    'title', g.title,
    'cover_url', g.cover_url,
    'session_number', 1 + (
      select count(*) from public.game_sessions s
      where s.user_game_id = a.user_game_id and s.deleted_at is null
    )
  )
  from public.active_sessions a
  join public.user_games ug on ug.id = a.user_game_id
  join public.games g on g.id = ug.game_id
  where a.user_id = (select auth.uid());
$$;

-- ---------------------------------------------------------------------------
-- LGPD e grants
-- ---------------------------------------------------------------------------

insert into private.personal_data_registry (table_name, owner_column, in_export, deletion) values
  ('active_sessions', 'user_id', true, 'CASCADE de profiles e do user_game; descartada com o jogo na lixeira');

revoke execute on all functions in schema private from public;

revoke all on function
  public.start_session(uuid, uuid, uuid),
  public.switch_session_game(uuid),
  public.stop_session(uuid, text, boolean, integer),
  public.cancel_session(),
  public.current_session()
from public, anon;

grant execute on function
  public.start_session(uuid, uuid, uuid),
  public.switch_session_game(uuid),
  public.stop_session(uuid, text, boolean, integer),
  public.cancel_session(),
  public.current_session()
to authenticated;
