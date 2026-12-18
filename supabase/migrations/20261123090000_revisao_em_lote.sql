-- Fase 14.2D — Revisar o que entrou (ADR-074): tabela de revisão e edição em lote com desfazer.
-- - review_items: os jogos que entraram por importação (origin IMPORT), com os dados para conferir e os
--   filtros prontos ("sem nota", "sem tempo", "co-op sem companheiros", "manuais sem capa",
--   "Na fila com conclusão", "solo com companheiros"), mais as contagens de cada filtro.
-- - review_apply: aplica as mesmas mudanças a vários jogos do dono (máximo 500), idempotente, e devolve
--   o que havia antes para o desfazer.
-- - review_undo: devolve o estado anterior (só de jogos do dono).
-- Nada é decidido sozinho: o servidor só aplica o que o dono mandou.

create function public.review_items(
  p_filter text default 'all',
  p_limit integer default 500,
  p_offset integer default 0
)
returns jsonb
language plpgsql
stable
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
  v_result jsonb;
begin
  if v_uid is null then
    raise exception 'não autenticado' using errcode = '42501';
  end if;
  if p_filter is null or p_filter not in
     ('all', 'no_rating', 'no_time', 'coop_no_companions', 'manual_no_cover',
      'backlog_with_completion', 'solo_with_companions') then
    raise exception 'filtro inválido' using errcode = '22023';
  end if;
  if p_limit is null or p_limit < 1 or p_limit > 500 or p_offset is null or p_offset < 0 then
    raise exception 'paginação inválida' using errcode = '22023';
  end if;

  with base as (
    select ug.id as user_game_id, ug.game_id, gm.title, gm.cover_url,
           (gm.owner_user_id is not null) as is_manual,
           ug.status, ug.tracking_mode, ug.rating, ug.visibility, ug.primary_platform_id,
           pf.name as platform_name, ug.created_at,
           coalesce(c.n, 0) as completions,
           coalesce(c.duration, 0) as duration_seconds,
           c.rating_avg, c.min_mode, c.max_mode,
           coalesce(c.any_coop, false) as any_coop,
           coalesce(cmp.names, array[]::text[]) as companions,
           exists (
             select 1 from public.game_sessions s
             where s.user_game_id = ug.id and s.deleted_at is null
           ) as has_sessions
    from public.user_games ug
    join public.games gm on gm.id = ug.game_id
    left join public.platforms pf on pf.id = ug.primary_platform_id
    left join lateral (
      select count(*) as n, coalesce(sum(gc.duration_seconds), 0) as duration,
             round(avg(gc.rating), 1) as rating_avg,
             min(gc.mode::text) as min_mode, max(gc.mode::text) as max_mode,
             bool_or(gc.mode <> 'SOLO') as any_coop
      from public.game_completions gc
      where gc.user_game_id = ug.id and gc.deleted_at is null
    ) c on true
    left join lateral (
      select array_agg(distinct coalesce(cm.name, p.display_name)) as names
      from public.game_completions gc
      join public.completion_participants p on p.completion_id = gc.id
        and p.deleted_at is null and p.kind = 'GUEST'
      left join public.companions cm on cm.id = p.companion_id and cm.deleted_at is null
      where gc.user_game_id = ug.id and gc.deleted_at is null
    ) cmp on true
    where ug.user_id = v_uid and ug.deleted_at is null and ug.origin = 'IMPORT'
  ),
  flagged as (
    select b.*,
      (coalesce(b.rating, b.rating_avg) is null) as f_no_rating,
      (b.duration_seconds = 0 and not b.has_sessions) as f_no_time,
      (b.any_coop and pg_catalog.cardinality(b.companions) = 0) as f_coop_no_companions,
      (b.is_manual and b.cover_url is null) as f_manual_no_cover,
      (b.status = 'BACKLOG' and b.completions > 0) as f_backlog_with_completion,
      (pg_catalog.cardinality(b.companions) > 0 and b.completions > 0 and not b.any_coop) as f_solo_with_companions
    from base b
  ),
  picked as (
    select f.* from flagged f
    where case p_filter
      when 'all' then true
      when 'no_rating' then f.f_no_rating
      when 'no_time' then f.f_no_time
      when 'coop_no_companions' then f.f_coop_no_companions
      when 'manual_no_cover' then f.f_manual_no_cover
      when 'backlog_with_completion' then f.f_backlog_with_completion
      when 'solo_with_companions' then f.f_solo_with_companions
    end
  )
  select jsonb_build_object(
    'filter', p_filter,
    'total', (select count(*) from picked),
    'counts', jsonb_build_object(
      'all', (select count(*) from flagged),
      'no_rating', (select count(*) from flagged where f_no_rating),
      'no_time', (select count(*) from flagged where f_no_time),
      'coop_no_companions', (select count(*) from flagged where f_coop_no_companions),
      'manual_no_cover', (select count(*) from flagged where f_manual_no_cover),
      'backlog_with_completion', (select count(*) from flagged where f_backlog_with_completion),
      'solo_with_companions', (select count(*) from flagged where f_solo_with_companions)
    ),
    'items', (
      select coalesce(jsonb_agg(jsonb_build_object(
        'user_game_id', x.user_game_id, 'game_id', x.game_id, 'title', x.title, 'cover_url', x.cover_url,
        'is_manual', x.is_manual, 'status', x.status, 'tracking_mode', x.tracking_mode,
        'rating', x.rating, 'completion_rating_avg', x.rating_avg, 'visibility', x.visibility,
        'platform_id', x.primary_platform_id, 'platform_name', x.platform_name,
        'completions', x.completions, 'duration_seconds', x.duration_seconds,
        'mode', case when x.completions = 0 then null
                     when x.min_mode = x.max_mode then x.min_mode else 'MIXED' end,
        'companions', to_jsonb(x.companions[1:6])
      ) order by x.created_at desc, x.title), '[]'::jsonb)
      from (select * from picked order by created_at desc, title limit p_limit offset p_offset) x
    )
  ) into v_result;

  return v_result;
end;
$$;

-- ---------------------------------------------------------------------------
-- review_apply: as mesmas mudanças para vários jogos do dono.
-- Chaves aceitas: status (sem ON_HOLD), tracking_mode, rating (null limpa), platform_id, visibility,
-- mode e duration_seconds (nas conclusões; o tempo só entra em jogo com uma única conclusão) e
-- companions (nomes somados a todas as conclusões dos jogos).
-- ---------------------------------------------------------------------------

create function public.review_apply(p_ids uuid[], p_changes jsonb)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := private.require_uid();
  v_keys text[];
  v_status public.user_game_status;
  v_tracking public.tracking_mode;
  v_visibility public.visibility;
  v_mode public.play_mode;
  v_platform uuid;
  v_rating numeric;
  v_duration integer;
  v_names text[] := array[]::text[];
  v_found uuid[];
  v_changed uuid[] := array[]::uuid[];
  v_blocked integer := 0;
  v_ambiguous integer := 0;
  v_previous jsonb := '[]'::jsonb;
  v_added uuid[] := array[]::uuid[];
  v_ug public.user_games;
  v_id uuid;
  v_before jsonb;
  v_dirty boolean;
  v_n integer;
  v_comp record;
  v_name text;
  v_pid uuid;
  v_last record;
begin
  if p_ids is null or pg_catalog.cardinality(p_ids) = 0 then
    raise exception 'nenhum jogo informado' using errcode = '22023';
  end if;
  if pg_catalog.cardinality(p_ids) > 500 then
    raise exception 'no máximo 500 jogos por vez' using errcode = '22023';
  end if;
  if p_changes is null or jsonb_typeof(p_changes) <> 'object' or p_changes = '{}'::jsonb then
    raise exception 'nenhuma mudança informada' using errcode = '22023';
  end if;
  select array_agg(k) into v_keys from jsonb_object_keys(p_changes) k;
  if exists (
    select 1 from pg_catalog.unnest(v_keys) k
    where k not in ('status', 'tracking_mode', 'rating', 'platform_id', 'visibility', 'mode',
                    'duration_seconds', 'companions')
  ) then
    raise exception 'mudança não permitida' using errcode = '22023';
  end if;

  if p_changes ? 'status' then
    v_status := (p_changes ->> 'status')::public.user_game_status;
    if v_status = 'ON_HOLD' then
      raise exception 'pausa exige um motivo: faça pelo jogo' using errcode = '22023';
    end if;
  end if;
  if p_changes ? 'tracking_mode' then
    v_tracking := (p_changes ->> 'tracking_mode')::public.tracking_mode;
  end if;
  if p_changes ? 'visibility' then
    v_visibility := (p_changes ->> 'visibility')::public.visibility;
  end if;
  if p_changes ? 'mode' then
    v_mode := (p_changes ->> 'mode')::public.play_mode;
  end if;
  if p_changes ? 'platform_id' and jsonb_typeof(p_changes -> 'platform_id') <> 'null' then
    v_platform := (p_changes ->> 'platform_id')::uuid;
    if not exists (select 1 from public.platforms pl where pl.id = v_platform) then
      raise exception 'plataforma inexistente' using errcode = '22023';
    end if;
  end if;
  if p_changes ? 'rating' and jsonb_typeof(p_changes -> 'rating') <> 'null' then
    v_rating := (p_changes ->> 'rating')::numeric;
    if v_rating < 1 or v_rating > 10 or (v_rating * 2) <> trunc(v_rating * 2) then
      raise exception 'nota inválida: de 1 a 10, em passos de 0,5' using errcode = '22023';
    end if;
  end if;
  if p_changes ? 'duration_seconds' then
    v_duration := (p_changes ->> 'duration_seconds')::integer;
    if v_duration < 60 or v_duration > 8640000 then
      raise exception 'tempo inválido' using errcode = '22023';
    end if;
  end if;
  if p_changes ? 'companions' then
    select coalesce(array_agg(distinct btrim(n)), array[]::text[]) into v_names
    from jsonb_array_elements_text(p_changes -> 'companions') n
    where btrim(n) <> '';
    if pg_catalog.cardinality(v_names) > 10
       or exists (select 1 from pg_catalog.unnest(v_names) n where char_length(n) > 80 or n ~ '[[:cntrl:]]') then
      raise exception 'companheiros inválidos' using errcode = '22023';
    end if;
  end if;

  -- Só os jogos do dono; o resto é descartado em silêncio (e contado em "skipped").
  select coalesce(array_agg(ug.id), array[]::uuid[]) into v_found
  from public.user_games ug
  where ug.user_id = v_uid and ug.deleted_at is null and ug.id = any (p_ids);

  foreach v_id in array v_found loop
    select * into v_ug from public.user_games where id = v_id for update;
    v_dirty := false;

    -- O que havia antes (para o desfazer).
    select jsonb_build_object(
      'user_game_id', v_ug.id, 'status', v_ug.status, 'hold_reason', v_ug.hold_reason,
      'tracking_mode', v_ug.tracking_mode, 'rating', v_ug.rating,
      'platform_id', v_ug.primary_platform_id, 'visibility', v_ug.visibility,
      'completions', coalesce((
        select jsonb_agg(jsonb_build_object('id', gc.id, 'mode', gc.mode, 'duration_seconds', gc.duration_seconds))
        from public.game_completions gc where gc.user_game_id = v_ug.id and gc.deleted_at is null
      ), '[]'::jsonb)
    ) into v_before;
    v_previous := v_previous || v_before;

    if p_changes ? 'tracking_mode' and v_ug.tracking_mode is distinct from v_tracking then
      update public.user_games set tracking_mode = v_tracking where id = v_id;
      v_dirty := true;
    end if;
    if p_changes ? 'visibility' and v_ug.visibility is distinct from v_visibility then
      update public.user_games set visibility = v_visibility where id = v_id;
      v_dirty := true;
    end if;
    if p_changes ? 'rating' and v_ug.rating is distinct from v_rating then
      update public.user_games set rating = v_rating where id = v_id;
      v_dirty := true;
    end if;
    if p_changes ? 'platform_id' and v_ug.primary_platform_id is distinct from v_platform then
      update public.user_games set primary_platform_id = v_platform where id = v_id;
      v_dirty := true;
    end if;

    if p_changes ? 'status' and v_ug.status is distinct from v_status then
      if v_status = 'COMPLETED' then
        select gc.completed_on, gc.date_precision into v_last
        from public.game_completions gc
        where gc.user_game_id = v_id and gc.deleted_at is null
        order by gc.completed_on desc nulls last limit 1;
        if not found then
          v_blocked := v_blocked + 1;
        else
          perform private.apply_status(
            v_ug, v_status, null, null, private.uuid_generate_v7(),
            case when v_last.date_precision = 'DAY' then v_last.completed_on end,
            case when v_last.completed_on is not null and v_last.date_precision <> 'UNKNOWN'
                 then v_last.date_precision else 'DAY' end
          );
          v_dirty := true;
        end if;
      else
        perform private.apply_status(v_ug, v_status, null, null, private.uuid_generate_v7(), null, 'DAY');
        v_dirty := true;
      end if;
    end if;

    if p_changes ? 'mode' then
      update public.game_completions set mode = v_mode
      where user_game_id = v_id and deleted_at is null and mode is distinct from v_mode;
      get diagnostics v_n = row_count;
      v_dirty := v_dirty or v_n > 0;
    end if;

    if p_changes ? 'duration_seconds' then
      if (select count(*) from public.game_completions gc
          where gc.user_game_id = v_id and gc.deleted_at is null) = 1 then
        update public.game_completions set duration_seconds = v_duration
        where user_game_id = v_id and deleted_at is null and duration_seconds is distinct from v_duration;
        get diagnostics v_n = row_count;
        v_dirty := v_dirty or v_n > 0;
      else
        v_ambiguous := v_ambiguous + 1;
      end if;
    end if;

    if pg_catalog.cardinality(v_names) > 0 then
      for v_comp in
        select gc.id from public.game_completions gc
        where gc.user_game_id = v_id and gc.deleted_at is null
      loop
        foreach v_name in array v_names loop
          if not exists (
            select 1 from public.completion_participants p
            where p.completion_id = v_comp.id and p.deleted_at is null and p.kind = 'GUEST'
              and private.companion_key(p.display_name) = private.companion_key(v_name)
          ) then
            v_pid := private.uuid_generate_v7();
            insert into public.completion_participants (id, user_id, completion_id, kind, display_name, origin)
            values (v_pid, v_uid, v_comp.id, 'GUEST', v_name, 'MANUAL');
            v_added := v_added || v_pid;
            v_dirty := true;
          end if;
        end loop;
      end loop;
    end if;

    if v_dirty then
      v_changed := v_changed || v_id;
    end if;
  end loop;

  return jsonb_build_object(
    'requested', pg_catalog.cardinality(p_ids),
    'changed', pg_catalog.cardinality(v_changed),
    'skipped', pg_catalog.cardinality(p_ids) - pg_catalog.cardinality(v_found),
    'blocked', v_blocked,
    'ambiguous', v_ambiguous,
    'changed_ids', to_jsonb(v_changed),
    'previous', (select coalesce(jsonb_agg(p), '[]'::jsonb) from jsonb_array_elements(v_previous) p
                 where (p ->> 'user_game_id')::uuid = any (v_changed)),
    'added_participants', to_jsonb(v_added)
  );
end;
$$;

-- ---------------------------------------------------------------------------
-- review_undo: devolve o que havia antes (só jogos e conclusões do dono).
-- ---------------------------------------------------------------------------

create function public.review_undo(p_previous jsonb, p_added_participants uuid[] default null)
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := private.require_uid();
  v_item jsonb;
  v_comp jsonb;
  v_ug public.user_games;
  v_n integer := 0;
  v_status public.user_game_status;
begin
  if p_previous is null or jsonb_typeof(p_previous) <> 'array' then
    raise exception 'desfazer inválido' using errcode = '22023';
  end if;
  if jsonb_array_length(p_previous) > 500 then
    raise exception 'no máximo 500 jogos por vez' using errcode = '22023';
  end if;

  for v_item in select * from jsonb_array_elements(p_previous) loop
    select * into v_ug from public.user_games
    where id = (v_item ->> 'user_game_id')::uuid and user_id = v_uid and deleted_at is null for update;
    if not found then
      continue;
    end if;
    update public.user_games set
      tracking_mode = (v_item ->> 'tracking_mode')::public.tracking_mode,
      visibility = (v_item ->> 'visibility')::public.visibility,
      rating = (v_item ->> 'rating')::numeric,
      primary_platform_id = (v_item ->> 'platform_id')::uuid
    where id = v_ug.id;
    v_status := (v_item ->> 'status')::public.user_game_status;
    if v_ug.status is distinct from v_status and v_status <> 'ON_HOLD' then
      perform private.apply_status(v_ug, v_status, null, null, private.uuid_generate_v7(), null, 'DAY');
    end if;
    for v_comp in select * from jsonb_array_elements(v_item -> 'completions') loop
      update public.game_completions set
        mode = (v_comp ->> 'mode')::public.play_mode,
        duration_seconds = (v_comp ->> 'duration_seconds')::integer
      where id = (v_comp ->> 'id')::uuid and user_id = v_uid and user_game_id = v_ug.id;
    end loop;
    v_n := v_n + 1;
  end loop;

  if p_added_participants is not null and pg_catalog.cardinality(p_added_participants) > 0 then
    update public.completion_participants set deleted_at = now()
    where id = any (p_added_participants) and user_id = v_uid and deleted_at is null and kind = 'GUEST';
  end if;
  return v_n;
end;
$$;

revoke all on function public.review_items(text, integer, integer) from public, anon;
grant execute on function public.review_items(text, integer, integer) to authenticated, service_role;
revoke all on function public.review_apply(uuid[], jsonb) from public, anon;
grant execute on function public.review_apply(uuid[], jsonb) to authenticated, service_role;
revoke all on function public.review_undo(jsonb, uuid[]) from public, anon;
grant execute on function public.review_undo(jsonb, uuid[]) to authenticated, service_role;
