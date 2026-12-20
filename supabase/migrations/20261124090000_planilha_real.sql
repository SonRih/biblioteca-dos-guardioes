-- Fase 14.3A — planilhas reais (ADR-075, doc 04 §game_completions, doc 18 regra 32).
--
-- - game_completions.difficulty: dificuldade declarada (texto curto, até 40 caracteres, nula por
--   padrão). Segue a visibilidade da conclusão, como a nota (não é coluna privada).
-- - save_completion ganha p_difficulty (nulo = manter; vazio = apagar), para não apagar a dificuldade
--   quando um cliente antigo (fila offline) reenviar uma edição sem ela.
-- - import_completions: dificuldade (completa a vazia, sem sobrescrever), platform_id (catálogo ou
--   personalizada do próprio dono, criada na prévia) e o slug só casa plataformas do catálogo.
-- - stats_completions: by_difficulty e without_difficulty; stats_completion_games: grupo 'difficulty'.

-- ---------------------------------------------------------------------------
-- 1. Coluna
-- ---------------------------------------------------------------------------

alter table public.game_completions
  add column difficulty text,
  add constraint game_completions_difficulty_shape check (
    difficulty is null
    or (char_length(difficulty) between 1 and 40
        and difficulty = pg_catalog.btrim(difficulty)
        and difficulty !~ '[[:cntrl:]]')
  );

comment on column public.game_completions.difficulty is
  'Dificuldade declarada pelo dono (Fácil, Normal, Difícil, Muito difícil ou outro texto; Fase 14.3A, ADR-075).';

-- Escrita direta segue as mesmas regras da nota (o app grava por RPC).
grant insert (difficulty) on table public.game_completions to authenticated;
grant update (difficulty) on table public.game_completions to authenticated;

-- Chave da dificuldade: sem maiúsculas, acentos e espaços repetidos ("Difícil" = "dificil").
create function private.difficulty_key(p_value text)
returns text
language sql
immutable
strict
parallel safe
set search_path = ''
as $$
  select pg_catalog.regexp_replace(
    pg_catalog.btrim(pg_catalog.lower(extensions.unaccent('extensions.unaccent'::regdictionary, p_value))),
    '\s+', ' ', 'g'
  );
$$;

revoke all on function private.difficulty_key(text) from public, anon, authenticated;
grant execute on function private.difficulty_key(text) to authenticated, service_role;

-- ---------------------------------------------------------------------------
-- 2. save_completion com p_difficulty
-- ---------------------------------------------------------------------------

drop function public.save_completion(p_completion_id uuid, p_user_game_id uuid, p_date_precision date_precision, p_completed_on date, p_kind completion_kind, p_mode play_mode, p_platform_id uuid, p_duration_seconds integer, p_rating numeric, p_notes text, p_visibility visibility, p_participants text[], p_mark_completed boolean, p_friend_ids uuid[]);

CREATE OR REPLACE FUNCTION public.save_completion(p_completion_id uuid, p_user_game_id uuid, p_date_precision date_precision, p_completed_on date DEFAULT NULL::date, p_kind completion_kind DEFAULT 'MAIN'::completion_kind, p_mode play_mode DEFAULT 'SOLO'::play_mode, p_platform_id uuid DEFAULT NULL::uuid, p_duration_seconds integer DEFAULT NULL::integer, p_rating numeric DEFAULT NULL::numeric, p_notes text DEFAULT NULL::text, p_visibility visibility DEFAULT NULL::visibility, p_participants text[] DEFAULT NULL::text[], p_mark_completed boolean DEFAULT true, p_friend_ids uuid[] DEFAULT NULL::uuid[], p_difficulty text DEFAULT NULL::text)
 RETURNS game_completions
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  v_uid uuid := private.require_uid();
  v_ug public.user_games;
  v_completion public.game_completions;
  v_names text[];
  v_batch uuid := private.uuid_generate_v7();
  v_friend uuid;
  v_difficulty text;
begin
  if p_completion_id is null or not private.uuid_is_v7(p_completion_id) then
    raise exception 'p_completion_id deve ser UUID v7' using errcode = '22023';
  end if;
  -- Dificuldade (14.3A): nulo = manter (edição) ou nenhuma (criação); vazio = apagar.
  if p_difficulty is not null then
    v_difficulty := nullif(pg_catalog.regexp_replace(pg_catalog.btrim(p_difficulty), '\s+', ' ', 'g'), '');
    if v_difficulty is not null and (char_length(v_difficulty) > 40 or v_difficulty ~ '[[:cntrl:]]') then
      raise exception 'dificuldade com mais de 40 caracteres' using errcode = '22023';
    end if;
  end if;
  if pg_catalog.char_length(p_notes) > 5000 then
    raise exception 'observações com mais de 5000 caracteres' using errcode = '22023';
  end if;

  -- Participantes: nomes sem espaços nas pontas, sem vazios e sem repetir
  -- (ignorando maiúsculas), na ordem enviada. Nulo = não mexer; vazio = nenhum.
  if p_participants is not null then
    select coalesce(pg_catalog.array_agg(d.name order by d.ord), '{}')
    into v_names
    from (
      select distinct on (pg_catalog.lower(pg_catalog.btrim(t.name)))
        pg_catalog.btrim(t.name) as name, t.ord
      from pg_catalog.unnest(p_participants) with ordinality as t(name, ord)
      where pg_catalog.btrim(coalesce(t.name, '')) <> ''
      order by pg_catalog.lower(pg_catalog.btrim(t.name)), t.ord
    ) d;
    if pg_catalog.cardinality(v_names) > 20 then
      raise exception 'no máximo 20 participantes por conclusão' using errcode = '22023';
    end if;
  end if;

  select * into v_completion from public.game_completions c where c.id = p_completion_id for update;

  if found then
    -- Edição: mesma conclusão, do mesmo dono e do mesmo jogo, fora da lixeira.
    if v_completion.user_id <> v_uid or v_completion.user_game_id <> p_user_game_id then
      raise exception 'p_completion_id já usado em outra mutação' using errcode = '23505';
    end if;
    if v_completion.deleted_at is not null then
      raise exception 'conclusão não encontrada' using errcode = 'P0002';
    end if;
    v_ug := private.lock_user_game(p_user_game_id, v_uid);

    update public.game_completions
    set completed_on = p_completed_on,
        date_precision = p_date_precision,
        kind = p_kind,
        mode = p_mode,
        platform_id = p_platform_id,
        duration_seconds = p_duration_seconds,
        rating = p_rating,
        difficulty = case when p_difficulty is null then difficulty else v_difficulty end,
        visibility = coalesce(p_visibility, visibility)
    where id = p_completion_id
    returning * into v_completion;
  else
    v_ug := private.lock_user_game(p_user_game_id, v_uid);

    insert into public.game_completions (
      id, user_id, user_game_id, completed_on, date_precision, kind, mode, platform_id,
      duration_seconds, rating, difficulty, visibility
    ) values (
      p_completion_id, v_uid, v_ug.id, p_completed_on, p_date_precision, p_kind, p_mode, p_platform_id,
      p_duration_seconds, p_rating, v_difficulty, p_visibility
    )
    returning * into v_completion;

    if p_mark_completed and v_ug.status <> 'COMPLETED' then
      perform private.apply_status(
        v_ug, 'COMPLETED', null, v_ug.status_note, null, p_completed_on, p_date_precision
      );
    end if;
  end if;

  perform private.set_completion_note(v_uid, p_completion_id, p_notes);

  if v_names is not null then
    -- Quem saiu da lista vai para a lixeira (num lote próprio, desfazível).
    update public.completion_participants p
    set deleted_at = pg_catalog.now(), deleted_batch_id = v_batch
    where p.completion_id = p_completion_id
      and p.deleted_at is null
      and p.kind = 'GUEST'
      and not exists (
        select 1 from pg_catalog.unnest(v_names) as n(name)
        where pg_catalog.lower(n.name) = pg_catalog.lower(p.display_name)
      );

    -- Quem continua só tem a grafia atualizada.
    update public.completion_participants p
    set display_name = n.name
    from pg_catalog.unnest(v_names) as n(name)
    where p.completion_id = p_completion_id
      and p.deleted_at is null
      and p.kind = 'GUEST'
      and pg_catalog.lower(p.display_name) = pg_catalog.lower(n.name)
      and p.display_name <> n.name;

    insert into public.completion_participants (id, user_id, completion_id, kind, display_name)
    select private.uuid_generate_v7(), v_uid, p_completion_id, 'GUEST', n.name
    from pg_catalog.unnest(v_names) with ordinality as n(name, ord)
    where not exists (
      select 1 from public.completion_participants p
      where p.completion_id = p_completion_id
        and p.deleted_at is null
        and pg_catalog.lower(p.display_name) = pg_catalog.lower(n.name)
    )
    order by n.ord;
  end if;

  -- Amigos marcados (ADR-014, 9B): nulo = não mexer; vazio = nenhum. Quem sai da
  -- lista vai para a lixeira no mesmo lote; quem entra nasce pendente.
  if p_friend_ids is not null then
    update public.completion_participants p
    set deleted_at = pg_catalog.now(), deleted_batch_id = v_batch
    where p.completion_id = p_completion_id
      and p.deleted_at is null
      and p.kind = 'USER'
      and not (p.participant_user_id = any (p_friend_ids));

    foreach v_friend in array p_friend_ids loop
      perform private.tag_friend(v_uid, p_completion_id, v_friend);
    end loop;
  end if;

  return v_completion;
end;
$function$;

revoke all on function public.save_completion(p_completion_id uuid, p_user_game_id uuid, p_date_precision date_precision, p_completed_on date, p_kind completion_kind, p_mode play_mode, p_platform_id uuid, p_duration_seconds integer, p_rating numeric, p_notes text, p_visibility visibility, p_participants text[], p_mark_completed boolean, p_friend_ids uuid[], p_difficulty text) from public, anon;
grant execute on function public.save_completion(p_completion_id uuid, p_user_game_id uuid, p_date_precision date_precision, p_completed_on date, p_kind completion_kind, p_mode play_mode, p_platform_id uuid, p_duration_seconds integer, p_rating numeric, p_notes text, p_visibility visibility, p_participants text[], p_mark_completed boolean, p_friend_ids uuid[], p_difficulty text) to authenticated, service_role;

-- ---------------------------------------------------------------------------
-- 3. Importação de zerados: dificuldade, platform_id e slug só do catálogo
-- ---------------------------------------------------------------------------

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
  v_difficulty text;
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
    -- Dificuldade (14.3A): texto curto, sem controle; espaços repetidos viram um.
    v_difficulty := nullif(pg_catalog.regexp_replace(pg_catalog.btrim(coalesce(v_el ->> 'difficulty', '')), '\s+', ' ', 'g'), '');
    if v_difficulty is not null and (char_length(v_difficulty) > 40 or v_difficulty ~ '[[:cntrl:]]') then
      raise exception 'linha inválida: dificuldade' using errcode = '22023';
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

    -- Plataforma (14.3A): o id de uma plataforma do catálogo ou personalizada do próprio dono
    -- (criada na prévia), ou o slug de uma do catálogo. Nunca a personalizada de outra pessoa.
    v_platform_id := null;
    if nullif(v_el ->> 'platform_id', '') is not null then
      select p.id into v_platform_id from public.platforms p
      where p.id = (v_el ->> 'platform_id')::uuid and (p.owner_user_id is null or p.owner_user_id = v_uid);
      if v_platform_id is null then
        raise exception 'plataforma não encontrada' using errcode = 'P0002';
      end if;
    elsif nullif(v_el ->> 'platform', '') is not null then
      select p.id into v_platform_id from public.platforms p
      where p.slug = v_el ->> 'platform' and p.owner_user_id is null;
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
          if v_difficulty is not null and v_ex.difficulty is null then v_fills := v_fills || 'difficulty'::text; end if;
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
        if v_fills && array['duration', 'rating', 'kind', 'platform', 'mode', 'difficulty'] then
          update public.game_completions c
          set duration_seconds = case when 'duration' = any (v_fills) then v_dur else c.duration_seconds end,
              rating = case when 'rating' = any (v_fills) then v_rating else c.rating end,
              kind = case when 'kind' = any (v_fills) then v_kind else c.kind end,
              mode = case when 'mode' = any (v_fills) then v_mode else c.mode end,
              platform_id = case when 'platform' = any (v_fills) then v_platform_id else c.platform_id end,
              difficulty = case when 'difficulty' = any (v_fills) then v_difficulty else c.difficulty end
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
          rating, difficulty, visibility, origin
        ) values (
          v_comp_id, v_uid, v_ug_id, v_date, v_prec, v_kind, v_mode, v_platform_id, v_dur, v_rating,
          v_difficulty, private.default_visibility(v_uid, 'completion'), 'IMPORT'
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

revoke all on function public.import_completions(jsonb, boolean, uuid) from public, anon;
grant execute on function public.import_completions(jsonb, boolean, uuid) to authenticated, service_role;

-- ---------------------------------------------------------------------------
-- 4. Estatísticas: por dificuldade (regra 32)
-- ---------------------------------------------------------------------------

create or replace function public.stats_completions(
  p_bucket text,
  p_user_id uuid default null,
  p_from date default null,
  p_to date default null,
  p_platform_id uuid default null,
  p_genre_id uuid default null,
  p_status public.user_game_status default null,
  p_tracking_mode public.tracking_mode default null,
  p_include_imports boolean default true
)
returns jsonb
language plpgsql
stable
set search_path = ''
as $$
declare
  v_owner uuid := private.stats_owner(p_user_id);
  v_result jsonb;
begin
  if p_bucket is null or p_bucket not in ('month', 'year') then
    raise exception 'bucket inválido' using errcode = '22023';
  end if;
  perform private.stats_check_period(p_from, p_to, 36600);

  with c as (
    select x.*, private.fits_period(x.completed_on, x.date_precision, p_from, p_to) as f
    from private.stats_completions_base(v_owner, p_platform_id, p_genre_id, p_status, p_tracking_mode, p_include_imports) x
  ),
  inp as (select * from c where f),
  -- Na série mensal, só DAY/MONTH; na anual, DAY/MONTH/YEAR (regra 2).
  series_src as (
    select date_trunc(p_bucket, inp.completed_on)::date as start, inp.ordinal, inp.mode,
           inp.duration_seconds
    from inp
    where inp.date_precision <> 'UNKNOWN'
      and (p_bucket = 'year' or inp.date_precision in ('DAY', 'MONTH'))
  )
  select jsonb_build_object(
    'bucket', p_bucket,
    'period', jsonb_build_object('from', p_from, 'to', p_to),
    'series', (
      select coalesce(jsonb_agg(jsonb_build_object(
        'start', x.start, 'total', x.total, 'first', x.first, 'replays', x.total - x.first,
        'coop', x.coop, 'duration_seconds', x.duration, 'with_duration', x.with_duration
      ) order by x.start), '[]'::jsonb)
      from (select start, count(*) as total, count(*) filter (where ordinal = 1) as first,
                  count(*) filter (where mode <> 'SOLO') as coop,
                  coalesce(sum(duration_seconds), 0) as duration,
                  count(duration_seconds) as with_duration
            from series_src group by start) x
    ),
    'total', (select count(*) from inp),
    'unique_games', (select count(distinct user_game_id) from inp),
    'first', (select count(*) from inp where ordinal = 1),
    'replays', (select count(*) from inp where ordinal > 1),
    'by_kind', (select coalesce(jsonb_object_agg(k::text, n), '{}'::jsonb)
                from (select kind as k, count(*) as n from inp group by kind) x),
    'by_mode', (select coalesce(jsonb_object_agg(k::text, n), '{}'::jsonb)
                from (select mode as k, count(*) as n from inp group by mode) x),
    'by_platform', (
      select coalesce(jsonb_agg(jsonb_build_object('platform_id', x.pid, 'name', p.name, 'count', x.n)
                                order by x.n desc, p.name nulls last), '[]'::jsonb)
      from (select platform_family as pid, count(*) as n from inp group by platform_family) x
      left join public.platforms p on p.id = x.pid
    ),
    'avg_duration_seconds', (select round(avg(duration_seconds)) from inp where duration_seconds is not null),
    'with_duration', (select count(*) from inp where duration_seconds is not null),
    -- Por dificuldade (14.3A, regra 32): sem diferenciar maiúsculas e acentos; o rótulo é a grafia mais usada.
    'by_difficulty', (
      select coalesce(jsonb_agg(jsonb_build_object('key', x.k, 'label', x.label, 'count', x.n)
                                order by x.n desc, x.label), '[]'::jsonb)
      from (
        select private.difficulty_key(gc.difficulty) as k,
               mode() within group (order by gc.difficulty) as label,
               count(*) as n
        from inp join public.game_completions gc on gc.id = inp.id
        where gc.difficulty is not null
        group by 1
      ) x
    ),
    'without_difficulty', (
      select count(*) from inp join public.game_completions gc on gc.id = inp.id where gc.difficulty is null
    ),
    -- Nota média por jogo (14.2B): cada jogo conta uma vez, com a nota do jogo ou, sem ela, a média das
    -- notas das conclusões do período. Nada é contado duas vezes.
    'avg_rating', (
      select round(avg(x.r), 1) from (
        select coalesce(ug.rating, avg(inp.rating)) as r
        from inp
        join public.user_games ug on ug.id = inp.user_game_id
        group by inp.user_game_id, ug.rating
        having coalesce(ug.rating, avg(inp.rating)) is not null
      ) x
    ),
    'outside', jsonb_build_object(
      -- Sem data: fora de qualquer período (na vida toda, entram no total).
      'unknown', case when p_from is null then 0
                 else (select count(*) from c where date_precision = 'UNKNOWN') end,
      'partial', (select count(*) from c where private.overlaps_period(completed_on, date_precision, p_from, p_to)),
      -- Entraram no total, mas não cabem na série (só o ano, numa série mensal).
      'not_in_series', (select count(*) from inp where date_precision = 'UNKNOWN'
                          or (p_bucket = 'month' and date_precision = 'YEAR'))
    ),
    -- Com quem mais concluiu (14.2A): por companheiro (nomes soltos, só do dono, por RLS), somando o
    -- amigo ligado ao companheiro que confirmou a participação. Quem é amigo sem companheiro
    -- ligado entra pelo nome. A mesma pessoa conta uma vez por conclusão, mesmo como nome solto e como amigo.
    'companions', (
      select coalesce(jsonb_agg(jsonb_build_object('name', x.name, 'count', x.n, 'companion_id', x.cid)
                                order by x.n desc, x.name), '[]'::jsonb)
      from (
        select min(u.name) as name, count(distinct u.completion_id) as n, min(u.cid::text)::uuid as cid
        from (
          select p.completion_id, coalesce(cm.name, p.display_name) as name, cm.id as cid
          from public.completion_participants p
          join inp on inp.id = p.completion_id
          left join public.companions cm on cm.id = p.companion_id and cm.deleted_at is null
          where p.deleted_at is null and p.kind = 'GUEST'
          union all
          select cp.completion_id, coalesce(cm.name, cp.display_name), cm.id
          from private.confirmed_companion_users((select array_agg(inp.id) from inp)) cp
          left join public.companions cm
            on cm.linked_user_id = cp.participant_user_id and cm.user_id = v_owner and cm.deleted_at is null
        ) u
        group by lower(u.name)
        order by count(distinct u.completion_id) desc, lower(u.name)
        limit 10
      ) x
    )
  ) into v_result;

  return v_result;
end;
$$;

revoke all on function public.stats_completions(text, uuid, date, date, uuid, uuid, public.user_game_status, public.tracking_mode, boolean) from public, anon;
grant execute on function public.stats_completions(text, uuid, date, date, uuid, uuid, public.user_game_status, public.tracking_mode, boolean) to authenticated, service_role;

create or replace function public.stats_completion_games(
  p_group text,
  p_key text default null,
  p_user_id uuid default null,
  p_from date default null,
  p_to date default null,
  p_platform_id uuid default null,
  p_genre_id uuid default null,
  p_status public.user_game_status default null,
  p_tracking_mode public.tracking_mode default null,
  p_include_imports boolean default true
)
returns jsonb
language plpgsql
stable
set search_path = ''
as $$
declare
  v_owner uuid := private.stats_owner(p_user_id);
  v_result jsonb;
begin
  if p_group is null or p_group not in
     ('total', 'first', 'replays', 'coop', 'kind', 'mode', 'platform', 'platform_family', 'companion', 'difficulty') then
    raise exception 'grupo inválido' using errcode = '22023';
  end if;
  perform private.stats_check_period(p_from, p_to, 36600);

  with c as (
    select x.*, gc.platform_id as specific_platform, gc.difficulty, ug.primary_platform_id, ug.id as ugid
    from private.stats_completions_base(v_owner, p_platform_id, p_genre_id, p_status, p_tracking_mode, p_include_imports) x
    join public.game_completions gc on gc.id = x.id
    join public.user_games ug on ug.id = x.user_game_id
    where private.fits_period(x.completed_on, x.date_precision, p_from, p_to)
  ),
  picked as (
    select c.* from c
    where case p_group
      when 'total' then true
      when 'first' then c.ordinal = 1
      when 'replays' then c.ordinal > 1
      when 'coop' then c.mode <> 'SOLO'
      when 'kind' then c.kind::text = p_key
      when 'mode' then c.mode::text = p_key
      when 'platform_family' then c.platform_family is not distinct from nullif(p_key, '')::uuid
      when 'platform' then
        coalesce(c.specific_platform, private.stats_game_platform(c.ugid, c.primary_platform_id))
          is not distinct from nullif(p_key, '')::uuid
      -- Dificuldade (14.3A): a chave sem maiúsculas e acentos; vazia = conclusões sem dificuldade.
      when 'difficulty' then private.difficulty_key(c.difficulty) is not distinct from nullif(p_key, '')
      when 'companion' then
        exists (
          select 1 from public.completion_participants p
          where p.completion_id = c.id and p.deleted_at is null and p.kind = 'GUEST'
            and p.companion_id = nullif(p_key, '')::uuid
        ) or exists (
          select 1
          from private.confirmed_companion_users(array[c.id]) cp
          join public.companions cm on cm.linked_user_id = cp.participant_user_id
            and cm.user_id = v_owner and cm.deleted_at is null
          where cm.id = nullif(p_key, '')::uuid
        )
      else false end
  ),
  per_game as (
    select p.user_game_id, count(*) as n, max(p.completed_on) as last_on
    from picked p group by p.user_game_id
  )
  select jsonb_build_object(
    'group', p_group,
    'key', p_key,
    'completions', (select count(*) from picked),
    'games', (select count(*) from per_game),
    'items', (
      select coalesce(jsonb_agg(jsonb_build_object(
        'user_game_id', x.user_game_id, 'title', x.title, 'cover_url', x.cover_url,
        'count', x.n, 'last_on', x.last_on
      ) order by x.last_on desc nulls last, x.title), '[]'::jsonb)
      from (
        select g.user_game_id, gm.title, gm.cover_url, g.n, g.last_on
        from per_game g
        join public.user_games ug on ug.id = g.user_game_id
        join public.games gm on gm.id = ug.game_id
        order by g.last_on desc nulls last, gm.title
        limit 500
      ) x
    )
  ) into v_result;

  return v_result;
end;
$$;

revoke all on function public.stats_completion_games(text, text, uuid, date, date, uuid, uuid, public.user_game_status, public.tracking_mode, boolean) from public, anon;
grant execute on function public.stats_completion_games(text, text, uuid, date, date, uuid, uuid, public.user_game_status, public.tracking_mode, boolean) to authenticated, service_role;
