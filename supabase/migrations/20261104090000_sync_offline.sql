-- Fase 10 (ADR-058): sincronização offline.
--
-- 1. sync_pull: pull incremental agregado por server_seq, só do próprio usuário, com tombstones.
-- 2. sync_set_status e sync_update_user_game: escritas com versão/valores base. Com a base
--    desatualizada, mescla campo a campo; campo declarado mudado nos dois lados devolve
--    CONFLICT e nada é aplicado (o usuário decide). Visibilidade: a mais restritiva vence.
-- 3. As demais RPCs de escrita da jornada já eram idempotentes pelo id do cliente; a prova
--    está em supabase/tests/database/300_sync_idempotencia.test.sql.
--
-- Grants explícitos (ADR-038, emenda 9.2): nada depende de padrão do ambiente.

-- ---------------------------------------------------------------------------
-- 1. sync_pull
-- ---------------------------------------------------------------------------

create function public.sync_pull(
  p_cursor bigint default 0,
  p_limit integer default 500,
  p_with_progress boolean default true
)
returns jsonb
language plpgsql
stable
security invoker
set search_path = ''
as $$
declare
  v_uid uuid := (select auth.uid());
  v_limit integer := least(greatest(coalesce(p_limit, 500), 1), 1000);
  v_cursor bigint := greatest(coalesce(p_cursor, 0), 0);
  v_rows jsonb;
  v_count integer;
  v_last bigint;
  v_progress jsonb := null;
begin
  if v_uid is null then
    raise exception 'autenticação necessária' using errcode = '42501';
  end if;

  with u as (
    (select x.server_seq, 'user_games'::text as t, pg_catalog.to_jsonb(x) as r from public.user_games x
      where x.user_id = v_uid and x.server_seq > v_cursor order by x.server_seq limit v_limit + 1)
    union all
    (select x.server_seq, 'user_game_status_events', pg_catalog.to_jsonb(x) from public.user_game_status_events x
      where x.user_id = v_uid and x.server_seq > v_cursor order by x.server_seq limit v_limit + 1)
    union all
    (select x.server_seq, 'user_game_private_notes', pg_catalog.to_jsonb(x) from public.user_game_private_notes x
      where x.user_id = v_uid and x.server_seq > v_cursor order by x.server_seq limit v_limit + 1)
    union all
    (select x.server_seq, 'user_game_platforms', pg_catalog.to_jsonb(x) from public.user_game_platforms x
      where x.user_id = v_uid and x.server_seq > v_cursor order by x.server_seq limit v_limit + 1)
    union all
    (select x.server_seq, 'game_sessions', pg_catalog.to_jsonb(x) from public.game_sessions x
      where x.user_id = v_uid and x.server_seq > v_cursor order by x.server_seq limit v_limit + 1)
    union all
    (select x.server_seq, 'playtime_snapshots', pg_catalog.to_jsonb(x) from public.playtime_snapshots x
      where x.user_id = v_uid and x.server_seq > v_cursor order by x.server_seq limit v_limit + 1)
    union all
    (select x.server_seq, 'game_completions', pg_catalog.to_jsonb(x) from public.game_completions x
      where x.user_id = v_uid and x.server_seq > v_cursor order by x.server_seq limit v_limit + 1)
    union all
    (select x.server_seq, 'completion_participants', pg_catalog.to_jsonb(x) from public.completion_participants x
      where x.user_id = v_uid and x.server_seq > v_cursor order by x.server_seq limit v_limit + 1)
    union all
    (select x.server_seq, 'game_moments', pg_catalog.to_jsonb(x) from public.game_moments x
      where x.user_id = v_uid and x.server_seq > v_cursor order by x.server_seq limit v_limit + 1)
    union all
    (select x.server_seq, 'captures', pg_catalog.to_jsonb(x) from public.captures x
      where x.user_id = v_uid and x.server_seq > v_cursor order by x.server_seq limit v_limit + 1)
    union all
    (select x.server_seq, 'user_game_achievements', pg_catalog.to_jsonb(x) from public.user_game_achievements x
      where x.user_id = v_uid and x.server_seq > v_cursor order by x.server_seq limit v_limit + 1)
    union all
    (select x.server_seq, 'collections', pg_catalog.to_jsonb(x) from public.collections x
      where x.user_id = v_uid and x.server_seq > v_cursor order by x.server_seq limit v_limit + 1)
    union all
    (select x.server_seq, 'collection_games', pg_catalog.to_jsonb(x) from public.collection_games x
      where x.user_id = v_uid and x.server_seq > v_cursor order by x.server_seq limit v_limit + 1)
    union all
    (select x.server_seq, 'wishlist_items', pg_catalog.to_jsonb(x) from public.wishlist_items x
      where x.user_id = v_uid and x.server_seq > v_cursor order by x.server_seq limit v_limit + 1)
    union all
    (select x.server_seq, 'game_purchases', pg_catalog.to_jsonb(x) from public.game_purchases x
      where x.user_id = v_uid and x.server_seq > v_cursor order by x.server_seq limit v_limit + 1)
  ),
  page as (
    select * from u order by server_seq, t limit v_limit + 1
  )
  select (select pg_catalog.count(*)::integer from page),
         (select coalesce(pg_catalog.jsonb_agg(pg_catalog.jsonb_build_object('t', p.t, 'r', p.r, 'seq', p.server_seq)
                                               order by p.server_seq, p.t), '[]'::jsonb)
          from (select * from page order by server_seq, t limit v_limit) p)
  into v_count, v_rows;

  select coalesce(pg_catalog.max((e ->> 'seq')::bigint), v_cursor)
  into v_last
  from pg_catalog.jsonb_array_elements(v_rows) e;

  if p_with_progress then
    v_progress := pg_catalog.jsonb_build_object(
      'xp', public.xp_progress(),
      'achievements', public.my_achievements()
    );
  end if;

  return pg_catalog.jsonb_build_object(
    'cursor', v_last,
    'has_more', v_count > v_limit,
    'rows', v_rows,
    'progress', v_progress
  );
end;
$$;

comment on function public.sync_pull(bigint, integer, boolean) is
  'Pull incremental (ADR-058): linhas do próprio usuário com server_seq > cursor, com tombstones, paginado.';

-- ---------------------------------------------------------------------------
-- 2. Escritas com base de conflito
-- ---------------------------------------------------------------------------

create function private.visibility_rank(p_value text)
returns integer
language sql
immutable
set search_path = ''
as $$
  select case p_value when 'PRIVATE' then 0 when 'FRIENDS' then 1 when 'PUBLIC' then 2 else 0 end;
$$;

-- Muda o status declarado com o status base (o que o aparelho viu). Reenvio do mesmo
-- evento devolve APPLIED sem repetir nada; mudado em outro aparelho para outro valor, CONFLICT.
create function public.sync_set_status(
  p_user_game_id uuid,
  p_status public.user_game_status,
  p_event_id uuid,
  p_expected_status public.user_game_status,
  p_hold_reason public.hold_reason default null,
  p_note text default null,
  p_local_date date default null,
  p_date_precision public.date_precision default 'DAY'
)
returns jsonb
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_ug public.user_games;
begin
  if (select auth.uid()) is null then
    raise exception 'autenticação necessária' using errcode = '42501';
  end if;

  -- Reenvio: o próprio set_status é idempotente pelo id do evento.
  if exists (select 1 from public.user_game_status_events e where e.id = p_event_id) then
    perform public.set_status(p_user_game_id, p_status, p_event_id, p_hold_reason, p_note, p_local_date, p_date_precision);
    select * into v_ug from public.user_games where id = p_user_game_id;
    return pg_catalog.jsonb_build_object('result', 'APPLIED', 'row_version', v_ug.row_version);
  end if;

  select * into v_ug from public.user_games ug where ug.id = p_user_game_id and ug.deleted_at is null;
  if not found then
    raise exception 'jogo não encontrado' using errcode = 'P0002';
  end if;

  if p_expected_status is not null
     and v_ug.status is distinct from p_expected_status
     and v_ug.status is distinct from p_status then
    return pg_catalog.jsonb_build_object(
      'result', 'CONFLICT',
      'row_version', v_ug.row_version,
      'conflicts', pg_catalog.jsonb_build_object(
        'status', pg_catalog.jsonb_build_object(
          'base', p_expected_status, 'mine', p_status, 'server', v_ug.status,
          'server_hold_reason', v_ug.hold_reason, 'mine_hold_reason', p_hold_reason
        )
      )
    );
  end if;

  select * into v_ug from public.set_status(p_user_game_id, p_status, p_event_id, p_hold_reason, p_note, p_local_date, p_date_precision);
  return pg_catalog.jsonb_build_object('result', 'APPLIED', 'row_version', v_ug.row_version);
end;
$$;

-- Campos mutáveis do user_game, com versão e valores base. Chaves aceitas em p_changes:
-- tracking_mode, visibility, rating, progress_percent, review, excluded_playtime_sources,
-- forced_playtime_sources. Versão igual: aplica tudo. Versão desatualizada: campo que o servidor
-- não mudou desde a base é aplicado; campo mudado nos dois lados com valores diferentes é
-- CONFLICT (nada é aplicado); visibilidade: a mais restritiva vence.
create function public.sync_update_user_game(
  p_user_game_id uuid,
  p_base_version integer,
  p_base jsonb,
  p_changes jsonb
)
returns jsonb
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_ug public.user_games;
  v_cur jsonb;
  v_key text;
  v_conflicts jsonb := '{}'::jsonb;
  v_visibility text;
  v_adjusted boolean := false;
  v_stale boolean;
  v_allowed constant text[] := array[
    'tracking_mode', 'visibility', 'rating', 'progress_percent', 'review',
    'excluded_playtime_sources', 'forced_playtime_sources'
  ];
begin
  if (select auth.uid()) is null then
    raise exception 'autenticação necessária' using errcode = '42501';
  end if;
  if p_changes is null or pg_catalog.jsonb_typeof(p_changes) <> 'object' then
    raise exception 'p_changes deve ser um objeto' using errcode = '22023';
  end if;
  for v_key in select pg_catalog.jsonb_object_keys(p_changes) loop
    if not (v_key = any (v_allowed)) then
      raise exception 'campo não permitido: %', v_key using errcode = '22023';
    end if;
  end loop;

  select * into v_ug from public.user_games ug
  where ug.id = p_user_game_id and ug.deleted_at is null for update;
  if not found then
    raise exception 'jogo não encontrado' using errcode = 'P0002';
  end if;

  v_cur := pg_catalog.to_jsonb(v_ug);
  v_stale := p_base_version is not null and v_ug.row_version <> p_base_version;

  if v_stale then
    for v_key in select pg_catalog.jsonb_object_keys(p_changes) loop
      continue when v_key = 'visibility';
      if (v_cur -> v_key) is distinct from (coalesce(p_base, '{}'::jsonb) -> v_key)
         and (v_cur -> v_key) is distinct from (p_changes -> v_key) then
        v_conflicts := v_conflicts || pg_catalog.jsonb_build_object(
          v_key, pg_catalog.jsonb_build_object(
            'base', coalesce(p_base, '{}'::jsonb) -> v_key,
            'mine', p_changes -> v_key,
            'server', v_cur -> v_key
          )
        );
      end if;
    end loop;

    if v_conflicts <> '{}'::jsonb then
      return pg_catalog.jsonb_build_object('result', 'CONFLICT', 'row_version', v_ug.row_version, 'conflicts', v_conflicts);
    end if;
  end if;

  if p_changes ? 'visibility' then
    v_visibility := p_changes ->> 'visibility';
    if v_stale and private.visibility_rank(v_cur ->> 'visibility') < private.visibility_rank(v_visibility) then
      v_visibility := v_cur ->> 'visibility';
      v_adjusted := true;
    end if;
  end if;

  update public.user_games ug
  set tracking_mode = case when p_changes ? 'tracking_mode' then (p_changes ->> 'tracking_mode')::public.tracking_mode else ug.tracking_mode end,
      visibility = case when p_changes ? 'visibility' then v_visibility::public.visibility else ug.visibility end,
      rating = case when p_changes ? 'rating' then (p_changes ->> 'rating')::smallint else ug.rating end,
      progress_percent = case when p_changes ? 'progress_percent' then (p_changes ->> 'progress_percent')::smallint else ug.progress_percent end,
      review = case when p_changes ? 'review' then p_changes ->> 'review' else ug.review end,
      excluded_playtime_sources = case when p_changes ? 'excluded_playtime_sources'
        then coalesce(array(select pg_catalog.jsonb_array_elements_text(p_changes -> 'excluded_playtime_sources'))::public.playtime_source[], '{}')
        else ug.excluded_playtime_sources end,
      forced_playtime_sources = case when p_changes ? 'forced_playtime_sources'
        then coalesce(array(select pg_catalog.jsonb_array_elements_text(p_changes -> 'forced_playtime_sources'))::public.playtime_source[], '{}')
        else ug.forced_playtime_sources end
  where ug.id = p_user_game_id
  returning * into v_ug;

  return pg_catalog.jsonb_build_object(
    'result', 'APPLIED', 'row_version', v_ug.row_version,
    'visibility_adjusted', v_adjusted,
    'visibility', v_ug.visibility
  );
end;
$$;

-- ---------------------------------------------------------------------------
-- 3. Grants explícitos
-- ---------------------------------------------------------------------------

revoke execute on all functions in schema private from public;

revoke all on function
  public.sync_pull(bigint, integer, boolean),
  public.sync_set_status(uuid, public.user_game_status, uuid, public.user_game_status, public.hold_reason, text, date, public.date_precision),
  public.sync_update_user_game(uuid, integer, jsonb, jsonb)
from public, anon;

grant execute on function
  public.sync_pull(bigint, integer, boolean),
  public.sync_set_status(uuid, public.user_game_status, uuid, public.user_game_status, public.hold_reason, text, date, public.date_precision),
  public.sync_update_user_game(uuid, integer, jsonb, jsonb)
to authenticated, service_role;

grant execute on function private.visibility_rank(text) to authenticated, service_role;
