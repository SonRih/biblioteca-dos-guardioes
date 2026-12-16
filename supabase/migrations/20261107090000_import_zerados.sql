-- Fase 12D: importação da planilha de zerados (ADR-061, ADR-063, doc 08).
-- Conclusões entram só depois da confirmação do dono, com origin IMPORT, sem XP, sem feed.

-- ---------------------------------------------------------------------------
-- 1. Desfazer: conclusões da própria importação não impedem desfazer o jogo criado por ela
--    (substitui a função da 12B; mesma assinatura).
-- ---------------------------------------------------------------------------

create or replace function public.import_undo_last()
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
      when exists (
        select 1 from public.game_completions x
        where x.user_game_id = v_id and x.deleted_at is null and x.id <> all (v_run.created_completion_ids)
      ) then 'há conclusões registradas'
      when exists (
        select 1 from public.game_completions x
        where x.user_game_id = v_id and x.deleted_at is null and x.id = any (v_run.created_completion_ids)
          and (x.row_version > 1 or x.origin <> 'IMPORT')
      ) then 'uma conclusão foi editada depois da importação'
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

-- ---------------------------------------------------------------------------
-- 2. Prévia e confirmação das conclusões
-- ---------------------------------------------------------------------------

-- Cada linha: line, title, year?, date_on?, precision (DAY|MONTH|YEAR|UNKNOWN), platform? (slug), mode?, rating?,
-- note?, game_id? (jogo confirmado pelo dono), create? (criar jogo novo como Concluído).
-- Resultado por linha (FOUND = já na biblioteca por título normalizado; SUGGESTED = catálogo, o dono confirma;
-- NOT_FOUND; DUPLICATE = mesma conclusão já registrada; IMPORTED/SKIPPED só no commit).
create function public.import_completions(p_rows jsonb, p_commit boolean default false, p_run_id uuid default null)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := private.require_uid();
  v_el jsonb;
  v_line integer;
  v_title text;
  v_norm text;
  v_year integer;
  v_date date;
  v_prec public.date_precision;
  v_platform_id uuid;
  v_mode public.play_mode;
  v_rating smallint;
  v_note text;
  v_game_id uuid;
  v_ug_id uuid;
  v_in_library boolean;
  v_status text;
  v_game_title text;
  v_comp_id uuid;
  v_results jsonb := '[]'::jsonb;
  v_new_games uuid[] := '{}';
  v_new_comps uuid[] := '{}';
  v_account uuid;
  v_ug_vis public.visibility;
begin
  if p_rows is null or pg_catalog.jsonb_typeof(p_rows) <> 'array'
     or pg_catalog.jsonb_array_length(p_rows) not between 1 and 500 then
    raise exception 'lote inválido: de 1 a 500 linhas' using errcode = '22023';
  end if;
  if p_commit and p_run_id is not null and not private.uuid_is_v7(p_run_id) then
    raise exception 'identificador inválido' using errcode = '22023';
  end if;

  if p_commit then
    insert into public.integration_accounts (user_id, source, external_account_id, display_name)
    values (v_uid, 'CSV', 'planilha', 'Planilha de zerados')
    on conflict (user_id, source) do update set status = 'CONNECTED', updated_at = pg_catalog.now()
    returning id into v_account;
  end if;

  for v_el in select value from pg_catalog.jsonb_array_elements(p_rows) loop
    if pg_catalog.jsonb_typeof(v_el) <> 'object' then
      raise exception 'linha inválida' using errcode = '22023';
    end if;
    v_line := coalesce(nullif(v_el ->> 'line', '')::integer, 0);
    v_title := pg_catalog.btrim(coalesce(v_el ->> 'title', ''));
    if char_length(v_title) not between 1 and 300 then
      raise exception 'linha inválida: título' using errcode = '22023';
    end if;
    v_norm := private.normalize_title(v_title);
    v_year := case when coalesce(v_el ->> 'year', '') ~ '^[0-9]{4}$' then (v_el ->> 'year')::integer end;
    v_prec := coalesce(nullif(v_el ->> 'precision', ''), 'UNKNOWN')::public.date_precision;
    v_date := nullif(v_el ->> 'date_on', '')::date;
    if not private.is_valid_partial_date(v_date, v_prec) then
      raise exception 'linha inválida: data' using errcode = '22023';
    end if;
    v_mode := coalesce(nullif(v_el ->> 'mode', ''), 'SOLO')::public.play_mode;
    v_rating := nullif(v_el ->> 'rating', '')::smallint;
    if v_rating is not null and v_rating not between 1 and 10 then
      raise exception 'linha inválida: nota' using errcode = '22023';
    end if;
    v_note := nullif(pg_catalog.btrim(coalesce(v_el ->> 'note', '')), '');
    if v_note is not null and char_length(v_note) > 5000 then
      raise exception 'linha inválida: observação' using errcode = '22023';
    end if;
    v_platform_id := null;
    if nullif(v_el ->> 'platform', '') is not null then
      select p.id into v_platform_id from public.platforms p where p.slug = v_el ->> 'platform';
    end if;

    v_game_id := null; v_ug_id := null; v_in_library := false; v_game_title := null; v_status := 'NOT_FOUND';

    -- 1. Jogo confirmado pelo dono (catálogo ou manual dele).
    if nullif(v_el ->> 'game_id', '') is not null then
      select g.id, g.title into v_game_id, v_game_title from public.games g
      where g.id = (v_el ->> 'game_id')::uuid and g.merged_into_game_id is null
        and (g.owner_user_id is null or g.owner_user_id = v_uid);
      if v_game_id is null then
        raise exception 'jogo não encontrado' using errcode = 'P0002';
      end if;
      v_status := 'FOUND';
    end if;

    -- 2. Já na biblioteca, pelo título normalizado.
    if v_game_id is null then
      select ug.game_id, g.title into v_game_id, v_game_title
      from public.user_games ug join public.games g on g.id = ug.game_id
      where ug.user_id = v_uid and ug.deleted_at is null and g.normalized_title = v_norm
      order by (v_year is not null and pg_catalog.date_part('year', g.first_release_on)::int = v_year) desc, ug.created_at
      limit 1;
      if v_game_id is not null then
        v_status := 'FOUND';
      end if;
    end if;

    -- 3. Catálogo: só sugestão.
    if v_game_id is null then
      select g.id, g.title into v_game_id, v_game_title from public.games g
      where g.normalized_title = v_norm and g.merged_into_game_id is null and g.owner_user_id is null
      order by (v_year is not null and pg_catalog.date_part('year', g.first_release_on)::int = v_year) desc, g.id
      limit 1;
      if v_game_id is not null then
        v_status := 'SUGGESTED';
      end if;
    end if;

    if v_game_id is not null then
      select ug.id into v_ug_id from public.user_games ug
      where ug.user_id = v_uid and ug.game_id = v_game_id and ug.deleted_at is null;
      v_in_library := v_ug_id is not null;
      -- Conclusão igual já registrada (mesmo jogo, data, precisão e tipo).
      if v_in_library and exists (
        select 1 from public.game_completions c
        where c.user_game_id = v_ug_id and c.deleted_at is null and c.kind = 'MAIN'
          and c.date_precision = v_prec and c.completed_on is not distinct from v_date
      ) then
        v_status := 'DUPLICATE';
      end if;
    end if;

    if p_commit and v_status <> 'DUPLICATE' then
      if v_status = 'SUGGESTED' and nullif(v_el ->> 'game_id', '') is null then
        v_status := 'SKIPPED';   -- sugestão não confirmada
      elsif v_status = 'NOT_FOUND' then
        if coalesce((v_el ->> 'create')::boolean, false) then
          v_game_id := private.uuid_generate_v7();
          insert into public.games (id, owner_user_id, title) values (v_game_id, v_uid, v_title);
          v_game_title := v_title;
        else
          v_status := 'SKIPPED';
        end if;
      end if;

      if v_status in ('FOUND', 'SUGGESTED', 'NOT_FOUND') and v_game_id is not null then
        if v_ug_id is null then
          v_ug_id := private.uuid_generate_v7();
          -- Jogo novo: "Concluído" declarado pelo dono nesta tela; privado.
          insert into public.user_games (id, user_id, game_id, status, visibility, origin)
          values (v_ug_id, v_uid, v_game_id, 'COMPLETED', 'PRIVATE', 'IMPORT');
          v_new_games := v_new_games || v_ug_id;
        end if;
        select ug.visibility into v_ug_vis from public.user_games ug where ug.id = v_ug_id;
        v_comp_id := private.uuid_generate_v7();
        insert into public.game_completions (
          id, user_id, user_game_id, completed_on, date_precision, kind, mode, platform_id, rating, visibility, origin
        ) values (
          v_comp_id, v_uid, v_ug_id, v_date, v_prec, 'MAIN', v_mode, v_platform_id, v_rating, v_ug_vis, 'IMPORT'
        );
        if v_note is not null then
          perform private.set_completion_note(v_uid, v_comp_id, v_note);
        end if;
        v_new_comps := v_new_comps || v_comp_id;
        v_status := 'IMPORTED';
      end if;
    end if;

    v_results := v_results || pg_catalog.jsonb_build_array(pg_catalog.jsonb_build_object(
      'line', v_line, 'title', v_title, 'status', v_status, 'game_id', v_game_id,
      'game_title', v_game_title, 'in_library', v_in_library
    ));
  end loop;

  if p_commit and pg_catalog.cardinality(v_new_comps) > 0 then
    insert into public.import_runs (id, user_id, integration_account_id, kind, created_user_game_ids, created_completion_ids, counts)
    values (
      coalesce(p_run_id, private.uuid_generate_v7()), v_uid, v_account, 'COMPLETIONS', v_new_games, v_new_comps,
      pg_catalog.jsonb_build_object('completions', pg_catalog.cardinality(v_new_comps), 'games', pg_catalog.cardinality(v_new_games))
    )
    on conflict (id) do update
      set created_user_game_ids = public.import_runs.created_user_game_ids || excluded.created_user_game_ids,
          created_completion_ids = public.import_runs.created_completion_ids || excluded.created_completion_ids,
          counts = pg_catalog.jsonb_build_object(
            'completions', pg_catalog.cardinality(public.import_runs.created_completion_ids || excluded.created_completion_ids),
            'games', pg_catalog.cardinality(public.import_runs.created_user_game_ids || excluded.created_user_game_ids))
      where public.import_runs.user_id = v_uid and public.import_runs.undone_at is null;
    update public.integration_accounts set last_sync_at = pg_catalog.now() where id = v_account;
  end if;
  return v_results;
end;
$$;

revoke all on function public.import_completions(jsonb, boolean, uuid) from public, anon;
grant execute on function public.import_completions(jsonb, boolean, uuid) to authenticated, service_role;
