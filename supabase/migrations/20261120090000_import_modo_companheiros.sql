-- Fase 14.2A — importação de zerados com companheiros (ADR-071).
--
-- import_completions: a conclusão importada e ainda "solo" passa a co-op quando a
-- planilha traz o modo co-op ("completar dados" para o modo, só nesse caso), e a prévia devolve
-- `new_partners` (nomes que ainda não são companheiros e viram companheiros ao importar).
-- Mesma assinatura e grants.

create or replace function public.import_completions(p_rows jsonb, p_commit boolean default false, p_run_id uuid default null)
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
  v_kind public.completion_kind;
  v_rating numeric;
  v_note text;
  v_dur integer;
  v_names text[];
  v_mark boolean;
  v_game_id uuid;
  v_ug_id uuid;
  v_ug public.user_games;
  v_in_library boolean;
  v_status text;
  v_game_title text;
  v_comp_id uuid;
  v_ex public.game_completions;
  v_fills text[];
  v_status_pending boolean;
  v_rating_game boolean;
  v_new_game boolean;
  v_marked boolean;
  v_results jsonb := '[]'::jsonb;
  v_new_games uuid[] := '{}';
  v_new_comps uuid[] := '{}';
  v_account uuid;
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
    v_kind := coalesce(nullif(v_el ->> 'kind', ''), 'MAIN')::public.completion_kind;
    v_rating := nullif(v_el ->> 'rating', '')::numeric;
    if v_rating is not null and (v_rating not between 1 and 10 or v_rating * 2 <> pg_catalog.trunc(v_rating * 2)) then
      raise exception 'linha inválida: nota' using errcode = '22023';
    end if;
    v_dur := nullif(v_el ->> 'duration_seconds', '')::integer;
    if v_dur is not null and v_dur not between 1 and 3600000 then
      raise exception 'linha inválida: tempo' using errcode = '22023';
    end if;
    v_note := nullif(pg_catalog.btrim(coalesce(v_el ->> 'note', '')), '');
    if v_note is not null and char_length(v_note) > 5000 then
      raise exception 'linha inválida: observação' using errcode = '22023';
    end if;
    v_mark := coalesce((v_el ->> 'mark_completed')::boolean, false);

    -- Parceiros por nome: sem vazios, sem repetir (ignorando maiúsculas), até 20.
    v_names := '{}';
    if pg_catalog.jsonb_typeof(v_el -> 'partners') = 'array' then
      select coalesce(pg_catalog.array_agg(d.name order by d.ord), '{}') into v_names
      from (
        select distinct on (pg_catalog.lower(pg_catalog.btrim(t.name)))
          pg_catalog.btrim(t.name) as name, t.ord
        from pg_catalog.jsonb_array_elements_text(v_el -> 'partners') with ordinality as t(name, ord)
        where pg_catalog.btrim(t.name) <> ''
        order by pg_catalog.lower(pg_catalog.btrim(t.name)), t.ord
      ) d;
      if pg_catalog.cardinality(v_names) > 20
         or exists (
           select 1 from pg_catalog.unnest(v_names) n(name)
           where char_length(n.name) > 80 or n.name ~ '[[:cntrl:]]'
         ) then
        raise exception 'linha inválida: parceiros' using errcode = '22023';
      end if;
    end if;

    v_platform_id := null;
    if nullif(v_el ->> 'platform', '') is not null then
      select p.id into v_platform_id from public.platforms p where p.slug = v_el ->> 'platform';
    end if;

    v_game_id := null; v_ug_id := null; v_in_library := false; v_game_title := null; v_status := 'NOT_FOUND';
    v_ex := null; v_fills := '{}'; v_status_pending := false; v_rating_game := false;
    v_new_game := false; v_marked := false; v_ug := null;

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
      select * into v_ug from public.user_games ug
      where ug.user_id = v_uid and ug.game_id = v_game_id and ug.deleted_at is null;
      v_ug_id := v_ug.id;
      v_in_library := v_ug_id is not null;
      if v_in_library then
        -- Conclusão igual já registrada: mesmo jogo, data e precisão; o tipo só separa quando o dono já mexeu.
        select * into v_ex from public.game_completions c
        where c.user_game_id = v_ug_id and c.deleted_at is null
          and c.date_precision = v_prec and c.completed_on is not distinct from v_date
          and (c.kind = v_kind or (c.kind = 'MAIN' and c.row_version = 1))
        order by (c.kind = v_kind) desc, c.created_at
        limit 1;
        if v_ex.id is not null then
          if v_dur is not null and v_ex.duration_seconds is null then v_fills := v_fills || 'duration'::text; end if;
          if v_rating is not null and v_ex.rating is null then v_fills := v_fills || 'rating'::text; end if;
          if v_kind <> v_ex.kind and v_ex.kind = 'MAIN' and v_ex.row_version = 1 then v_fills := v_fills || 'kind'::text; end if;
          -- Co-op só entra quando a conclusão veio de importação e ainda é o "solo" de fábrica; a prévia mostra e o dono pode manter solo.
          if v_mode <> 'SOLO' and v_ex.mode = 'SOLO' and v_ex.origin = 'IMPORT' then v_fills := v_fills || 'mode'::text; end if;
          if v_platform_id is not null and v_ex.platform_id is null then v_fills := v_fills || 'platform'::text; end if;
          if v_note is not null and not exists (select 1 from public.completion_notes cn where cn.completion_id = v_ex.id) then v_fills := v_fills || 'note'::text; end if;
          if pg_catalog.cardinality(v_names) > 0 and not exists (
            select 1 from public.completion_participants p where p.completion_id = v_ex.id and p.deleted_at is null
          ) then v_fills := v_fills || 'partners'::text; end if;
          v_status := 'DUPLICATE';
        end if;
        v_status_pending := v_ug.status <> 'COMPLETED';
        v_rating_game := v_rating is not null and v_ug.rating is null;
        if v_ex.id is not null and (pg_catalog.cardinality(v_fills) > 0 or v_status_pending or v_rating_game) then
          v_status := 'COMPLETABLE';
        end if;
      else
        v_rating_game := v_rating is not null;
      end if;
    else
      v_rating_game := v_rating is not null;
    end if;

    if p_commit and v_status not in ('DUPLICATE') then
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

      if v_status = 'COMPLETABLE' then
        -- Completa só o que está vazio.
        if v_fills && array['duration', 'rating', 'kind', 'platform', 'mode'] then
          update public.game_completions c
          set duration_seconds = case when 'duration' = any (v_fills) then v_dur else c.duration_seconds end,
              rating = case when 'rating' = any (v_fills) then v_rating else c.rating end,
              kind = case when 'kind' = any (v_fills) then v_kind else c.kind end,
              mode = case when 'mode' = any (v_fills) then v_mode else c.mode end,
              platform_id = case when 'platform' = any (v_fills) then v_platform_id else c.platform_id end
          where c.id = v_ex.id;
        end if;
        if 'note' = any (v_fills) then
          perform private.set_completion_note(v_uid, v_ex.id, v_note);
        end if;
        if 'partners' = any (v_fills) then
          insert into public.completion_participants (id, user_id, completion_id, kind, display_name, origin)
          select private.uuid_generate_v7(), v_uid, v_ex.id, 'GUEST', n.name, 'IMPORT'
          from pg_catalog.unnest(v_names) with ordinality as n(name, ord) order by n.ord;
        end if;
        v_comp_id := v_ex.id;
        v_status := 'UPDATED';
      elsif v_status in ('FOUND', 'SUGGESTED', 'NOT_FOUND') and v_game_id is not null then
        if v_ug_id is null then
          v_ug_id := private.uuid_generate_v7();
          v_new_game := true;
          -- Jogo novo: "Concluído" declarado pelo dono nesta tela, com a visibilidade padrão dele;
          -- a nota da planilha vira "Sua avaliação" (o jogo ainda não tem uma).
          insert into public.user_games (id, user_id, game_id, status, visibility, origin, rating)
          values (
            v_ug_id, v_uid, v_game_id, 'COMPLETED', private.default_visibility(v_uid, 'game'), 'IMPORT', v_rating
          );
          v_new_games := v_new_games || v_ug_id;
        end if;
        v_comp_id := private.uuid_generate_v7();
        insert into public.game_completions (
          id, user_id, user_game_id, completed_on, date_precision, kind, mode, platform_id, duration_seconds,
          rating, visibility, origin
        ) values (
          v_comp_id, v_uid, v_ug_id, v_date, v_prec, v_kind, v_mode, v_platform_id, v_dur, v_rating,
          private.default_visibility(v_uid, 'completion'), 'IMPORT'
        );
        if v_note is not null then
          perform private.set_completion_note(v_uid, v_comp_id, v_note);
        end if;
        if pg_catalog.cardinality(v_names) > 0 then
          insert into public.completion_participants (id, user_id, completion_id, kind, display_name, origin)
          select private.uuid_generate_v7(), v_uid, v_comp_id, 'GUEST', n.name, 'IMPORT'
          from pg_catalog.unnest(v_names) with ordinality as n(name, ord) order by n.ord;
        end if;
        v_new_comps := v_new_comps || v_comp_id;
        v_status := 'IMPORTED';
      end if;

      -- Dados declarados nesta tela para um jogo que já estava na biblioteca.
      if v_status in ('IMPORTED', 'UPDATED') and not v_new_game then
        v_ug := private.lock_user_game(v_ug_id, v_uid);
        if v_rating_game and v_ug.rating is null then
          update public.user_games set rating = v_rating where id = v_ug_id;
        else
          v_rating_game := false;
        end if;
        if v_mark and v_ug.status <> 'COMPLETED' then
          perform private.apply_status(v_ug, 'COMPLETED', null, v_ug.status_note, null, v_date, v_prec);
          v_marked := true;
        end if;
      end if;
    end if;

    v_results := v_results || pg_catalog.jsonb_build_array(pg_catalog.jsonb_build_object(
      'line', v_line, 'title', v_title, 'status', v_status, 'game_id', v_game_id,
      'game_title', v_game_title, 'in_library', v_in_library,
      'game_status', case when v_ug.id is not null then v_ug.status::text end,
      'game_rating_will_set', v_rating_game,
      'status_pending', v_status_pending,
      'fills', pg_catalog.to_jsonb(v_fills),
      -- Nomes que ainda não são companheiros: viram companheiros ao importar (14.2A).
      'new_partners', (
        select coalesce(pg_catalog.jsonb_agg(n.name order by n.ord), '[]'::jsonb)
        from pg_catalog.unnest(v_names) with ordinality as n(name, ord)
        where not exists (
          select 1 from public.companions c
          where c.user_id = v_uid and c.deleted_at is null and c.name_key = private.companion_key(n.name)
        )
      ),
      'new_game', v_new_game,
      'marked_completed', v_marked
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
  end if;
  if p_commit then
    update public.integration_accounts set last_sync_at = pg_catalog.now() where id = v_account;
  end if;
  return v_results;
end;
$$;
