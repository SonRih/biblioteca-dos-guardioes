-- Fase 13.1A: importações respeitam a visibilidade padrão do usuário (hotfix).
--
-- Antes, import_accept, import_completions e a aceitação de sugestões criavam jogos e conclusões
-- como PRIVATE fixo; só a adição manual usava private.default_visibility. Quem escolheu "Amigos"
-- no onboarding importava 137 jogos que o amigo não via.
--
-- Esta migration (1) corrige as três funções para usar o padrão do usuário (tipo 'game' e
-- 'completion', como a adição manual) e (2) oferece a correção do que JÁ foi importado SOMENTE com
-- consentimento: nada muda sozinho. O candidato é auditável: origin = IMPORT, row_version = 1 (o
-- dono nunca editou o item) e visibilidade mais restritiva que o padrão atual, limitada pelo teto
-- da seção "biblioteca" do perfil. (3) Visibilidade em lote, só do dono.

alter table public.user_settings
  add column import_visibility_prompt_dismissed_at timestamptz;

comment on column public.user_settings.import_visibility_prompt_dismissed_at is
  'Quando o dono escolheu "Manter como está" no aviso de importados privados (Fase 13.1A).';

-- Importações com o padrão do usuário ------------------------------------------

create or replace function public.import_accept(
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
      values (
        v_ug_id, v_uid, v_entry.matched_game_id, p_status, v_hold,
        private.default_visibility(v_uid, 'game'), 'IMPORT'
      );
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

create or replace function public.import_resolve_suggestion(p_suggestion_id uuid, p_accept boolean)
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
        private.uuid_generate_v7(), v_uid, v_ug.id, null, 'UNKNOWN',
        private.default_visibility(v_uid, 'completion'), 'SUGGESTION_ACCEPTED'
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
          -- Jogo novo: "Concluído" declarado pelo dono nesta tela, com a visibilidade padrão dele.
          insert into public.user_games (id, user_id, game_id, status, visibility, origin)
          values (
            v_ug_id, v_uid, v_game_id, 'COMPLETED', private.default_visibility(v_uid, 'game'), 'IMPORT'
          );
          v_new_games := v_new_games || v_ug_id;
        end if;
        v_comp_id := private.uuid_generate_v7();
        insert into public.game_completions (
          id, user_id, user_game_id, completed_on, date_precision, kind, mode, platform_id, rating, visibility, origin
        ) values (
          v_comp_id, v_uid, v_ug_id, v_date, v_prec, 'MAIN', v_mode, v_platform_id, v_rating,
          private.default_visibility(v_uid, 'completion'), 'IMPORT'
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

-- ---------------------------------------------------------------------------
-- Correção com consentimento
-- ---------------------------------------------------------------------------

-- Teto de uma seção: o item nunca vale mais que o padrão do dono nem que a seção "biblioteca".
create function private.import_visibility_targets(p_user_id uuid)
returns table (game_target public.visibility, completion_target public.visibility)
language sql
stable
security definer
set search_path = ''
as $$
  select
    least(private.default_visibility(p_user_id, 'game'), private.library_visibility(p_user_id)),
    least(private.default_visibility(p_user_id, 'completion'), private.library_visibility(p_user_id));
$$;

-- Quantos itens importados e nunca editados estão mais restritos que o padrão atual.
create function public.import_visibility_overview()
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_uid uuid := private.require_uid();
  v_game public.visibility;
  v_comp public.visibility;
  v_games integer;
  v_comps integer;
  v_dismissed timestamptz;
begin
  select t.game_target, t.completion_target into v_game, v_comp from private.import_visibility_targets(v_uid) t;
  select s.import_visibility_prompt_dismissed_at into v_dismissed
  from public.user_settings s where s.user_id = v_uid;
  select pg_catalog.count(*)::integer into v_games from public.user_games ug
  where ug.user_id = v_uid and ug.deleted_at is null and ug.origin = 'IMPORT'
    and ug.row_version = 1 and ug.visibility < v_game;
  select pg_catalog.count(*)::integer into v_comps from public.game_completions c
  where c.user_id = v_uid and c.deleted_at is null and c.origin = 'IMPORT'
    and c.row_version = 1 and c.visibility < v_comp;
  return pg_catalog.jsonb_build_object(
    'games', v_games,
    'completions', v_comps,
    'current', 'PRIVATE',
    'target_game', v_game,
    'target_completion', v_comp,
    'default_game', private.default_visibility(v_uid, 'game'),
    'library_section', private.library_visibility(v_uid),
    'dismissed', v_dismissed is not null
  );
end;
$$;

-- Aplica o padrão atual só aos candidatos acima (idempotente: depois de aplicado o item deixa de
-- ser candidato). Nunca passa do teto. Devolve quantos itens mudaram.
create function public.apply_import_visibility_default()
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := private.require_uid();
  v_game public.visibility;
  v_comp public.visibility;
  v_games integer;
  v_comps integer;
begin
  select t.game_target, t.completion_target into v_game, v_comp from private.import_visibility_targets(v_uid) t;
  update public.user_games ug set visibility = v_game
  where ug.user_id = v_uid and ug.deleted_at is null and ug.origin = 'IMPORT'
    and ug.row_version = 1 and ug.visibility < v_game;
  get diagnostics v_games = row_count;
  update public.game_completions c set visibility = v_comp
  where c.user_id = v_uid and c.deleted_at is null and c.origin = 'IMPORT'
    and c.row_version = 1 and c.visibility < v_comp;
  get diagnostics v_comps = row_count;
  update public.user_settings set import_visibility_prompt_dismissed_at = pg_catalog.now()
  where user_id = v_uid;
  return pg_catalog.jsonb_build_object('games', v_games, 'completions', v_comps);
end;
$$;

-- "Manter como está": o aviso não volta. Nada muda nos itens.
create function public.dismiss_import_visibility_prompt()
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := private.require_uid();
begin
  update public.user_settings set import_visibility_prompt_dismissed_at = pg_catalog.now()
  where user_id = v_uid;
end;
$$;

-- ---------------------------------------------------------------------------
-- Visibilidade em lote (só o dono; a leitura continua pela cadeia mais restritiva)
-- ---------------------------------------------------------------------------

create function public.set_games_visibility(p_user_game_ids uuid[], p_visibility public.visibility)
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := private.require_uid();
  v_n integer;
begin
  if p_user_game_ids is null or pg_catalog.cardinality(p_user_game_ids) = 0 then
    return 0;
  end if;
  if pg_catalog.cardinality(p_user_game_ids) > 500 then
    raise exception 'no máximo 500 jogos por vez' using errcode = '22023';
  end if;
  update public.user_games ug set visibility = p_visibility
  where ug.user_id = v_uid and ug.deleted_at is null
    and ug.id = any (p_user_game_ids) and ug.visibility is distinct from p_visibility;
  get diagnostics v_n = row_count;
  return v_n;
end;
$$;

revoke all on function private.import_visibility_targets(uuid) from public, anon;
grant execute on function private.import_visibility_targets(uuid) to authenticated, service_role;
revoke all on function public.import_visibility_overview() from public, anon;
grant execute on function public.import_visibility_overview() to authenticated, service_role;
revoke all on function public.apply_import_visibility_default() from public, anon;
grant execute on function public.apply_import_visibility_default() to authenticated, service_role;
revoke all on function public.dismiss_import_visibility_prompt() from public, anon;
grant execute on function public.dismiss_import_visibility_prompt() to authenticated, service_role;
revoke all on function public.set_games_visibility(uuid[], public.visibility) from public, anon;
grant execute on function public.set_games_visibility(uuid[], public.visibility) to authenticated, service_role;
