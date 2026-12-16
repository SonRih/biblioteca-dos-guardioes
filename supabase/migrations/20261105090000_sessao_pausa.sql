-- Fase 11 / Etapa 11B — sessão com pausa e "parei às" (ADR-060, emenda da ADR-052).
--
-- - active_sessions ganha state (RUNNING|PAUSED), accumulated_seconds (tempo jogado
--   nos trechos já fechados), resumed_at (início do trecho em andamento) e paused_at.
-- - pause_session / resume_session: idempotentes, só o servidor mede o tempo.
-- - stop_session passa a aceitar p_stopped_at ("parei às"): entre o último retomar e agora.
-- - current_session devolve o estado e o tempo acumulado.
-- Status nunca muda aqui (ADR-012); pausar e retomar não geram XP.

alter table public.active_sessions
  add column state text not null default 'RUNNING',
  add column accumulated_seconds integer not null default 0,
  add column resumed_at timestamptz,
  add column paused_at timestamptz;

update public.active_sessions set resumed_at = started_at;

alter table public.active_sessions
  alter column resumed_at set not null,
  alter column resumed_at set default now(),
  add constraint active_sessions_state_check check (state in ('RUNNING', 'PAUSED')),
  add constraint active_sessions_accumulated_check check (accumulated_seconds between 0 and 8640000),
  add constraint active_sessions_pause_consistency check (
    (state = 'RUNNING' and paused_at is null) or (state = 'PAUSED' and paused_at is not null)
  );

comment on column public.active_sessions.accumulated_seconds is
  'Segundos jogados nos trechos já fechados (ADR-060). Em RUNNING, soma-se agora − resumed_at.';

-- start_session grava resumed_at = started_at = now().
create or replace function public.start_session(p_session_id uuid, p_user_game_id uuid, p_platform_id uuid default null)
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

  insert into public.active_sessions (user_id, id, user_game_id, platform_id, started_at, resumed_at)
  values (v_uid, p_session_id, p_user_game_id, p_platform_id, pg_catalog.now(), pg_catalog.now())
  returning * into v_active;
  return v_active;
end;
$$;

-- Pausa: fecha o trecho em andamento. Repetir não faz nada.
create function public.pause_session()
returns public.active_sessions
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := private.require_uid();
  v_active public.active_sessions;
begin
  select * into v_active from public.active_sessions a where a.user_id = v_uid for update;
  if not found then
    raise exception 'nenhuma sessão em andamento' using errcode = 'P0002';
  end if;
  if v_active.state = 'PAUSED' then
    return v_active;
  end if;
  update public.active_sessions
  set state = 'PAUSED',
      accumulated_seconds = v_active.accumulated_seconds
        + greatest(0, floor(extract(epoch from pg_catalog.now() - v_active.resumed_at))::integer),
      paused_at = pg_catalog.now()
  where user_id = v_uid
  returning * into v_active;
  return v_active;
end;
$$;

-- Retomada: abre um novo trecho. Repetir não faz nada.
create function public.resume_session()
returns public.active_sessions
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := private.require_uid();
  v_active public.active_sessions;
begin
  select * into v_active from public.active_sessions a where a.user_id = v_uid for update;
  if not found then
    raise exception 'nenhuma sessão em andamento' using errcode = 'P0002';
  end if;
  if v_active.state = 'RUNNING' then
    return v_active;
  end if;
  update public.active_sessions
  set state = 'RUNNING', resumed_at = pg_catalog.now(), paused_at = null
  where user_id = v_uid
  returning * into v_active;
  return v_active;
end;
$$;

-- stop_session: o tempo jogado soma só os trechos RUNNING. "Parei às" (p_stopped_at)
-- vale entre o último retomar e agora; em PAUSED o tempo já parou e não há o que ajustar.
drop function public.stop_session(uuid, text, boolean, integer);

create function public.stop_session(
  p_session_id uuid,
  p_note text default null,
  p_confirm_long boolean default false,
  p_duration_seconds integer default null,
  p_stopped_at timestamptz default null
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := private.require_uid();
  v_active public.active_sessions;
  v_now timestamptz := pg_catalog.now();
  v_end timestamptz;
  v_played integer;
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

  if v_active.state = 'PAUSED' then
    if p_stopped_at is not null then
      raise exception 'a sessão está pausada: o tempo já parou de contar'
        using errcode = '22023', hint = 'stopped_at_paused';
    end if;
    v_end := v_active.paused_at;
    v_played := v_active.accumulated_seconds;
  else
    if p_stopped_at is not null and (p_stopped_at < v_active.resumed_at or p_stopped_at > v_now) then
      raise exception 'a hora precisa ficar entre o último retomar e agora'
        using errcode = '22023', hint = 'stopped_at_out_of_range';
    end if;
    v_end := coalesce(p_stopped_at, v_now);
    v_played := v_active.accumulated_seconds
      + greatest(0, floor(extract(epoch from v_end - v_active.resumed_at))::integer);
  end if;

  if v_played < 60 then
    -- Com "parei às" nada é descartado em silêncio: o usuário decide (descartar é explícito).
    if p_stopped_at is not null then
      raise exception 'com essa hora a sessão ficaria com menos de 1 min'
        using errcode = '22023', hint = 'stopped_at_too_early';
    end if;
    delete from public.active_sessions where user_id = v_uid;
    return pg_catalog.jsonb_build_object(
      'status', 'TOO_SHORT', 'session_id', v_active.id, 'duration_seconds', v_played
    );
  end if;

  if v_played > 43200 and not coalesce(p_confirm_long, false) then
    return pg_catalog.jsonb_build_object(
      'status', 'NEEDS_CONFIRMATION', 'session_id', v_active.id, 'duration_seconds', v_played
    );
  end if;

  -- O ajuste só diminui a duração calculada (nunca inventa horas).
  if p_duration_seconds is not null and (p_duration_seconds < 60 or p_duration_seconds > v_played) then
    raise exception 'a duração ajustada precisa ficar entre 1 min e o tempo jogado'
      using errcode = '22023';
  end if;
  v_duration := least(coalesce(p_duration_seconds, v_played), 86400);

  insert into public.game_sessions (
    id, user_id, user_game_id, local_date, tz, started_at, ended_at, duration_seconds,
    platform_id, note, source, origin
  ) values (
    v_active.id, v_uid, v_active.user_game_id,
    private.user_local_date(v_uid, v_active.started_at), private.user_timezone(v_uid),
    v_active.started_at, v_end - pg_catalog.make_interval(secs => v_played - v_duration), v_duration,
    v_active.platform_id, nullif(pg_catalog.btrim(p_note), ''), 'MANUAL', 'MANUAL'
  );
  delete from public.active_sessions where user_id = v_uid;

  return pg_catalog.jsonb_build_object(
    'status', 'SAVED', 'session_id', v_active.id, 'duration_seconds', v_duration
  );
end;
$$;

-- current_session: estado, tempo acumulado e início do trecho atual (o relógio da tela
-- soma só o trecho RUNNING, com a hora do servidor).
create or replace function public.current_session()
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
    'state', a.state,
    'accumulated_seconds', a.accumulated_seconds,
    'resumed_at', a.resumed_at,
    'paused_at', a.paused_at,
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
-- Grants
-- ---------------------------------------------------------------------------

revoke execute on all functions in schema private from public;

revoke all on function
  public.pause_session(),
  public.resume_session(),
  public.stop_session(uuid, text, boolean, integer, timestamptz)
from public, anon;

grant execute on function
  public.pause_session(),
  public.resume_session(),
  public.stop_session(uuid, text, boolean, integer, timestamptz)
to authenticated;
