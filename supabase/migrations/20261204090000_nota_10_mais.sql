-- Fase 14.6G (ADR-085): nota 10+ ("obra-prima").
--
-- A planilha do dono usa 11 para os jogos especiais (Mafia, Cyberpunk 2077, Minecraft, Skyrim…).
-- Em vez de abrir a escala (as médias passariam de 10), o jogo ganha um selo: nota 10 com
-- `masterpiece = true`, mostrado como "10+" e com a borda dourada. As conclusões continuam de 1 a 10.

alter table public.user_games
  add column masterpiece boolean not null default false;

comment on column public.user_games.masterpiece is
  'Nota 10+ (ADR-085): só vale com rating = 10; mudar a nota para outro valor tira o selo.';

grant update (masterpiece) on table public.user_games to authenticated;

-- Selo só com nota 10: qualquer outra nota (ou nenhuma) o tira, venha de onde vier a escrita.
create function private.tg_user_games_masterpiece()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if new.masterpiece and new.rating is distinct from 10 then
    new.masterpiece := false;
  end if;
  return new;
end;
$$;

revoke all on function private.tg_user_games_masterpiece() from public, anon, authenticated;

create trigger user_games_masterpiece
  before insert or update of rating, masterpiece on public.user_games
  for each row execute function private.tg_user_games_masterpiece();

-- Edição pelo app (também offline): aceita `masterpiece`.
CREATE OR REPLACE FUNCTION public.sync_update_user_game(p_user_game_id uuid, p_base_version integer, p_base jsonb, p_changes jsonb)
 RETURNS jsonb
 LANGUAGE plpgsql
 SET search_path TO ''
AS $function$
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
    'excluded_playtime_sources', 'forced_playtime_sources', 'masterpiece'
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
      rating = case when p_changes ? 'rating' then (p_changes ->> 'rating')::numeric else ug.rating end,
      masterpiece = case when p_changes ? 'masterpiece' then (p_changes ->> 'masterpiece')::boolean else ug.masterpiece end,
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
$function$;


-- my_library: + masterpiece.
drop function public.my_library(integer, timestamp with time zone, uuid);

CREATE FUNCTION public.my_library(p_limit integer DEFAULT 500, p_after_created_at timestamp with time zone DEFAULT NULL::timestamp with time zone, p_after_id uuid DEFAULT NULL::uuid)
 RETURNS TABLE(user_game_id uuid, game_id uuid, title text, cover_url text, banner_url text, first_release_on date, first_release_precision date_precision, is_manual boolean, status user_game_status, hold_reason hold_reason, status_note text, status_changed_at timestamp with time zone, tracking_mode tracking_mode, featured_slot smallint, favorite boolean, rating numeric(3,1), completion_rating_avg numeric(3,1), completion_rating_count integer, progress_percent smallint, visibility visibility, added_on date, platform_ids uuid[], genre_ids uuid[], completion_count integer, playtime_seconds bigint, last_session_on date, last_activity_at timestamp with time zone, created_at timestamp with time zone, last_completed_on date, masterpiece boolean)
 LANGUAGE sql
 STABLE
 SET search_path TO ''
AS $function$
  -- Uma página (até 500) na ordem estável (created_at, id); a próxima começa depois da última.
  with mine as (
    select ug.* from public.user_games ug
    where ug.user_id = (select auth.uid()) and ug.deleted_at is null
      and (p_after_created_at is null
           or (ug.created_at, ug.id) > (p_after_created_at, coalesce(p_after_id, '00000000-0000-0000-0000-000000000000'::uuid)))
    order by ug.created_at, ug.id
    limit least(greatest(coalesce(p_limit, 500), 1), 500)
  ),
  playtime as (
    select b.user_game_id, sum(b.total_seconds) filter (where b.included)::bigint as seconds
    from public.playtime_breakdown(array(select id from mine)) b
    group by b.user_game_id
  )
  select
    m.id, g.id, g.title, g.cover_url, g.banner_url, g.first_release_on, g.first_release_precision,
    g.owner_user_id is not null,
    m.status, m.hold_reason, m.status_note, m.status_changed_at, m.tracking_mode, m.featured_slot,
    m.favorite, m.rating,
    (select round(avg(c.rating), 1) from public.game_completions c
      where c.user_game_id = m.id and c.deleted_at is null and c.rating is not null),
    (select count(*) from public.game_completions c
      where c.user_game_id = m.id and c.deleted_at is null and c.rating is not null)::integer,
    m.progress_percent, m.visibility, m.added_on,
    array(select p.platform_id from public.user_game_platforms p
          where p.user_game_id = m.id and p.deleted_at is null order by p.created_at),
    array(select gg.genre_id from public.game_genres gg where gg.game_id = g.id
          order by gg.is_primary desc, gg.genre_id),
    (select count(*) from public.game_completions c where c.user_game_id = m.id and c.deleted_at is null)::integer,
    coalesce(pt.seconds, 0),
    (select max(s.local_date) from public.game_sessions s where s.user_game_id = m.id and s.deleted_at is null),
    greatest(
      m.status_changed_at,
      m.updated_at,
      (select max(s.created_at) from public.game_sessions s where s.user_game_id = m.id and s.deleted_at is null),
      (select max(c.created_at) from public.game_completions c where c.user_game_id = m.id and c.deleted_at is null)
    ),
    m.created_at,
    (select max(c.completed_on) from public.game_completions c
      where c.user_game_id = m.id and c.deleted_at is null and c.date_precision <> 'UNKNOWN'),
    m.masterpiece
  from mine m
  join public.games g on g.id = m.game_id
  left join playtime pt on pt.user_game_id = m.id
  order by m.created_at, m.id;
$function$;


revoke all on function public.my_library(integer, timestamp with time zone, uuid) from public, anon;
grant execute on function public.my_library(integer, timestamp with time zone, uuid) to authenticated, service_role;

-- Planilha: 11 = 10+ (a conclusão fica com 10 e o jogo ganha o selo).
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
  v_masterpiece boolean;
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
    if v_rating is not null and v_rating <> 11
       and (v_rating not between 1 and 10 or v_rating * 2 <> pg_catalog.trunc(v_rating * 2)) then
      raise exception 'linha inválida: nota' using errcode = '22023';
    end if;
    -- 10+ (14.6G, ADR-085): a planilha usa 11 para o jogo especial. A conclusão fica com 10 e o
    -- jogo ganha o selo, sem mexer nas médias.
    v_masterpiece := v_rating = 11;
    if v_masterpiece then
      v_rating := 10;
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

    -- 3. Catálogo: só sugestão. Sem o ano na planilha e com homônimos de anos diferentes (Tomb Raider
    --    1996 e 2013), não adivinha: a linha fica para o dono escolher no IGDB (14.6D, ADR-084).
    if v_game_id is null and (v_year is not null or (
      select count(distinct pg_catalog.date_part('year', g.first_release_on)) from public.games g
      where g.normalized_title = v_norm and g.merged_into_game_id is null and g.owner_user_id is null
        and g.first_release_on is not null
    ) < 2) then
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

    -- 10+: o jogo ganha o selo se a nota dele for (ou ficar) 10; nota própria diferente fica.
    if p_commit and v_masterpiece and v_ug_id is not null and v_status in ('IMPORTED', 'UPDATED') then
      update public.user_games set rating = 10, masterpiece = true
      where id = v_ug_id and coalesce(rating, 10) = 10 and not masterpiece;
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
