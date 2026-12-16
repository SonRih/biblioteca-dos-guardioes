-- Fase 12.1 / Etapa 12.1A — importação que liga os jogos de verdade (ADR-065, emenda das ADR-061/064).
--
-- A biblioteca real do dono tem centenas de jogos e o catálogo quase vazio: sem esta etapa, quase tudo
-- caía em "sem par". Aqui o servidor procura os jogos da própria biblioteca do dono no IGDB, em lotes,
-- e o resultado continua sendo SUGESTÃO ou vínculo EXATO por referência externa:
--
--   - external_library_entries.igdb_checked_at: o lote já procurou esta entrada (retomada após falha).
--   - external_library_entries.igdb_candidate: melhor candidato do IGDB por título + ano (ainda NÃO é
--     um jogo do catálogo: só vira jogo, pela importação idempotente, quando o dono aceita).
--   - import_link_record: grava o resultado de um lote (a ligação por appid/GOG já foi feita pela
--     service role em game_external_refs; aqui o matching a reconhece como EXACT).
--   - import_high_confidence: entradas com título normalizado idêntico E ano igual.
--   - import_igdb_reject: "Não é" (a entrada volta para "sem par", sem repetir a busca).
--   - import_manual_games: jogos manuais do dono, para procurar no IGDB e fundir (merge_game, reversível).
--   - Cota 'link' por usuário no registro operacional do catálogo.
--
-- Nada altera status, conclusões, notas ou avaliações; nada gera XP (origin continua IMPORT).

-- ---------------------------------------------------------------------------
-- 1. Colunas
-- ---------------------------------------------------------------------------

alter table public.external_library_entries
  add column igdb_checked_at timestamptz,
  add column igdb_candidate jsonb;

alter table public.external_library_entries
  add constraint external_library_entries_igdb_candidate check (
    igdb_candidate is null or (
      pg_catalog.jsonb_typeof(igdb_candidate) = 'object'
      and pg_catalog.octet_length(igdb_candidate::text) <= 1500
    )
  );

comment on column public.external_library_entries.igdb_candidate is
  'Melhor candidato do IGDB por título + ano: {id, title, year, cover_url}. Sugestão; o jogo só entra no catálogo quando o dono aceita (ADR-065).';

create index external_library_entries_igdb_todo_idx
  on public.external_library_entries (integration_account_id)
  where state = 'PENDING' and match_status = 'NONE' and igdb_checked_at is null;

-- A cota por usuário das buscas em lote usa o mesmo registro operacional de abuso do catálogo.
alter table private.catalog_rate_events drop constraint catalog_rate_events_action;
alter table private.catalog_rate_events
  add constraint catalog_rate_events_action check (action in ('search', 'import', 'steam', 'link'));

-- ---------------------------------------------------------------------------
-- 2. Matching: sugestões do IGDB sobrevivem à nova rodada; referência exata as substitui
-- ---------------------------------------------------------------------------

create or replace function private.match_pending_entries(p_account_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  -- 1. Referência exata (Steam appid, GOG etc.).
  update public.external_library_entries e
  set matched_game_id = coalesce(g.merged_into_game_id, g.id),
      match_status = 'EXACT',
      candidate_game_id = null,
      igdb_candidate = null
  from public.game_external_refs r
  join public.games g on g.id = r.game_id
  where e.integration_account_id = p_account_id
    and e.state = 'PENDING'
    and e.match_status in ('NONE', 'SUGGESTED')
    and e.ref_source is not null
    and r.source = e.ref_source
    and r.external_id = e.ref_id;

  -- 2. Título normalizado + ano no catálogo: só sugestão, e só quando o melhor candidato é único.
  with cand as (
    select e.id as entry_id, g.id as game_id,
      (e.release_year is not null and g.first_release_on is not null
        and pg_catalog.date_part('year', g.first_release_on)::int = e.release_year) as year_ok,
      exists (
        select 1 from public.user_games ug
        where ug.user_id = e.user_id and ug.game_id = g.id and ug.deleted_at is null
      ) as in_library
    from public.external_library_entries e
    join public.games g
      on g.normalized_title = private.normalize_title(e.title)
     and g.merged_into_game_id is null
     and (g.owner_user_id is null or g.owner_user_id = e.user_id)
    where e.integration_account_id = p_account_id
      and e.state = 'PENDING'
      and e.match_status in ('NONE', 'SUGGESTED')
  ),
  ranked as (
    select c.*,
      pg_catalog.dense_rank() over (partition by c.entry_id order by c.year_ok desc, c.in_library desc) as rnk
    from cand c
  ),
  best as (
    select r.entry_id, pg_catalog.min(r.game_id::text)::uuid as game_id, pg_catalog.count(*) as n
    from ranked r where r.rnk = 1 group by r.entry_id
  )
  update public.external_library_entries e
  set candidate_game_id = case when b.n = 1 then b.game_id end,
      igdb_candidate = case when b.n = 1 then null else e.igdb_candidate end,
      match_status = case
        when b.n = 1 then 'SUGGESTED'
        when e.igdb_candidate is not null then 'SUGGESTED'
        else 'NONE'
      end
  from best b
  where e.id = b.entry_id;

  -- Sem candidato nenhum no catálogo (nem do IGDB): volta a NONE (jogo removido depois, por exemplo).
  update public.external_library_entries e
  set candidate_game_id = null, match_status = 'NONE'
  where e.integration_account_id = p_account_id and e.state = 'PENDING' and e.match_status = 'SUGGESTED'
    and e.igdb_candidate is null
    and not exists (
      select 1 from public.games g
      where g.normalized_title = private.normalize_title(e.title) and g.merged_into_game_id is null
        and (g.owner_user_id is null or g.owner_user_id = e.user_id)
    );

  -- Sugestões de vínculo com o catálogo: uma por entrada (idempotente). As do IGDB não são jogos ainda.
  insert into public.import_suggestions (user_id, integration_account_id, entry_id, kind, candidate_game_id, payload)
  select e.user_id, e.integration_account_id, e.id, 'LINK_GAME', e.candidate_game_id,
         pg_catalog.jsonb_build_object('title', e.title)
  from public.external_library_entries e
  where e.integration_account_id = p_account_id and e.state = 'PENDING' and e.match_status = 'SUGGESTED'
    and e.candidate_game_id is not null
  on conflict (entry_id, kind) do update
    set candidate_game_id = excluded.candidate_game_id
    where public.import_suggestions.status = 'PENDING';

  delete from public.import_suggestions s
  using public.external_library_entries e
  where s.entry_id = e.id and s.kind = 'LINK_GAME' and s.status = 'PENDING'
    and e.integration_account_id = p_account_id
    and (e.match_status <> 'SUGGESTED' or e.candidate_game_id is null);
end;
$$;

-- ---------------------------------------------------------------------------
-- 3. Resumo e revisão
-- ---------------------------------------------------------------------------

-- Título normalizado idêntico E ano igual: o único critério do "aceitar em lote".
create function private.entry_is_high_confidence(p_entry public.external_library_entries)
returns boolean
language sql
stable
set search_path = ''
as $$
  select p_entry.state = 'PENDING'
    and p_entry.match_status = 'SUGGESTED'
    and p_entry.candidate_game_id is null
    and p_entry.igdb_candidate is not null
    and p_entry.release_year is not null
    and (p_entry.igdb_candidate ->> 'year') ~ '^[0-9]{4}$'
    and (p_entry.igdb_candidate ->> 'year')::int = p_entry.release_year
    and private.normalize_title(p_entry.igdb_candidate ->> 'title') = private.normalize_title(p_entry.title);
$$;

create or replace function public.import_summary(p_account_id uuid)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_uid uuid := private.require_uid();
  v_result jsonb;
begin
  if not exists (select 1 from public.integration_accounts a where a.id = p_account_id and a.user_id = v_uid) then
    raise exception 'conta não encontrada' using errcode = 'P0002';
  end if;
  select pg_catalog.jsonb_build_object(
    'account_id', p_account_id,
    'total', pg_catalog.count(*),
    'linked', pg_catalog.count(*) filter (where e.state = 'PENDING' and e.match_status in ('EXACT', 'CONFIRMED')),
    'suggested', pg_catalog.count(*) filter (where e.state = 'PENDING' and e.match_status = 'SUGGESTED'),
    'unmatched', pg_catalog.count(*) filter (where e.state = 'PENDING' and e.match_status = 'NONE'),
    'imported', pg_catalog.count(*) filter (where e.state = 'IMPORTED'),
    'dismissed', pg_catalog.count(*) filter (where e.state = 'DISMISSED'),
    'igdb_pending', pg_catalog.count(*) filter (
      where e.state = 'PENDING' and e.match_status = 'NONE' and e.igdb_checked_at is null
    ),
    'high_confidence', pg_catalog.count(*) filter (where private.entry_is_high_confidence(e))
  ) into v_result
  from public.external_library_entries e
  where e.integration_account_id = p_account_id and e.user_id = v_uid;
  return v_result;
end;
$$;

create or replace function public.import_review(
  p_account_id uuid,
  p_filter text default 'linked',
  p_limit integer default 50,
  p_offset integer default 0
)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_uid uuid := private.require_uid();
  v_limit integer := least(greatest(coalesce(p_limit, 50), 1), 200);
  v_offset integer := greatest(coalesce(p_offset, 0), 0);
  v_result jsonb;
begin
  if p_filter not in ('linked', 'suggested', 'unmatched', 'imported', 'dismissed') then
    raise exception 'filtro inválido' using errcode = '22023';
  end if;
  if not exists (select 1 from public.integration_accounts a where a.id = p_account_id and a.user_id = v_uid) then
    raise exception 'conta não encontrada' using errcode = 'P0002';
  end if;
  select coalesce(pg_catalog.jsonb_agg(row_json order by ord), '[]'::jsonb) into v_result
  from (
    select pg_catalog.row_number() over (order by e.title, e.id) as ord,
      pg_catalog.jsonb_build_object(
        'id', e.id, 'title', e.title, 'store', e.store, 'platform_hint', e.platform_hint,
        'playtime_seconds', e.playtime_seconds, 'last_played_at', e.last_played_at,
        'release_year', e.release_year, 'completed_hint', e.completed_hint,
        'favorite_hint', e.favorite_hint, 'match_status', e.match_status, 'state', e.state,
        'igdb_checked', e.igdb_checked_at is not null,
        'igdb', case when e.match_status = 'SUGGESTED' then e.igdb_candidate end,
        'high_confidence', private.entry_is_high_confidence(e),
        'game', case when coalesce(e.matched_game_id, e.candidate_game_id) is null then null else
          pg_catalog.jsonb_build_object(
            'id', g.id, 'title', g.title, 'cover_url', g.cover_url,
            'year', pg_catalog.date_part('year', g.first_release_on)::int,
            'is_manual', g.owner_user_id is not null,
            'in_library', exists (
              select 1 from public.user_games ug
              where ug.user_id = v_uid and ug.game_id = g.id and ug.deleted_at is null
            )
          ) end
      ) as row_json
    from public.external_library_entries e
    left join public.games g on g.id = coalesce(e.matched_game_id, e.candidate_game_id)
    where e.integration_account_id = p_account_id and e.user_id = v_uid
      and case p_filter
        when 'linked' then e.state = 'PENDING' and e.match_status in ('EXACT', 'CONFIRMED')
        when 'suggested' then e.state = 'PENDING' and e.match_status = 'SUGGESTED'
        when 'unmatched' then e.state = 'PENDING' and e.match_status = 'NONE'
        when 'imported' then e.state = 'IMPORTED'
        else e.state = 'DISMISSED'
      end
    order by e.title, e.id
    limit v_limit offset v_offset
  ) q;
  return v_result;
end;
$$;

-- ---------------------------------------------------------------------------
-- 4. Resultado de um lote de buscas no IGDB
-- ---------------------------------------------------------------------------

-- p_results: [{ "entry_id": uuid, "candidate": { "id": "123", "title": "…", "year": 2018|null, "cover_url": "https://images.igdb.com/…"|null } | null }]
-- Marca as entradas como procuradas (retomada), reaplica o matching (referências exatas ligadas pela
-- service role passam a EXACT) e guarda o melhor candidato só das que continuam sem par.
create function public.import_link_record(p_account_id uuid, p_results jsonb)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := private.require_uid();
  v_el jsonb;
  v_id uuid;
  v_candidate jsonb;
  v_cover text;
  v_year int;
begin
  if not exists (select 1 from public.integration_accounts a where a.id = p_account_id and a.user_id = v_uid) then
    raise exception 'conta não encontrada' using errcode = 'P0002';
  end if;
  if p_results is null or pg_catalog.jsonb_typeof(p_results) <> 'array'
     or pg_catalog.jsonb_array_length(p_results) not between 1 and 100 then
    raise exception 'lote inválido: de 1 a 100 resultados' using errcode = '22023';
  end if;

  -- Valida tudo antes de gravar.
  for v_el in select value from pg_catalog.jsonb_array_elements(p_results) loop
    if pg_catalog.jsonb_typeof(v_el) <> 'object' or coalesce(v_el ->> 'entry_id', '') !~ '^[0-9a-f-]{36}$' then
      raise exception 'resultado inválido' using errcode = '22023';
    end if;
    v_candidate := v_el -> 'candidate';
    if v_candidate is not null and pg_catalog.jsonb_typeof(v_candidate) <> 'null' then
      v_cover := v_candidate ->> 'cover_url';
      if pg_catalog.jsonb_typeof(v_candidate) <> 'object'
         or coalesce(v_candidate ->> 'id', '') !~ '^[1-9][0-9]{0,11}$'
         or char_length(coalesce(v_candidate ->> 'title', '')) not between 1 and 300
         or (v_candidate ->> 'year' is not null and (v_candidate ->> 'year') !~ '^[0-9]{4}$')
         or (v_cover is not null and (v_cover !~ '^https://images\.igdb\.com/[A-Za-z0-9/._-]{1,200}$')) then
        raise exception 'candidato inválido' using errcode = '22023';
      end if;
    end if;
  end loop;

  update public.external_library_entries e
  set igdb_checked_at = pg_catalog.now()
  where e.integration_account_id = p_account_id and e.user_id = v_uid and e.state = 'PENDING'
    and e.id in (
      select (r.value ->> 'entry_id')::uuid from pg_catalog.jsonb_array_elements(p_results) r
    );

  perform private.match_pending_entries(p_account_id);

  for v_el in select value from pg_catalog.jsonb_array_elements(p_results) loop
    v_candidate := v_el -> 'candidate';
    if v_candidate is null or pg_catalog.jsonb_typeof(v_candidate) = 'null' then
      continue;
    end if;
    v_id := (v_el ->> 'entry_id')::uuid;
    v_year := case when (v_candidate ->> 'year') ~ '^[0-9]{4}$' then (v_candidate ->> 'year')::int end;
    update public.external_library_entries e
    set igdb_candidate = pg_catalog.jsonb_build_object(
          'id', v_candidate ->> 'id',
          'title', v_candidate ->> 'title',
          'year', v_year,
          'cover_url', v_candidate ->> 'cover_url'
        ),
        match_status = 'SUGGESTED'
    where e.id = v_id and e.integration_account_id = p_account_id and e.user_id = v_uid
      and e.state = 'PENDING' and e.match_status = 'NONE';
  end loop;

  return public.import_summary(p_account_id);
end;
$$;

-- Entradas de alta confiança (título normalizado idêntico e ano igual): total e o próximo lote.
create function public.import_high_confidence(p_account_id uuid, p_limit integer default 15)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_uid uuid := private.require_uid();
  v_limit integer := least(greatest(coalesce(p_limit, 15), 1), 50);
  v_total integer;
  v_items jsonb;
begin
  if not exists (select 1 from public.integration_accounts a where a.id = p_account_id and a.user_id = v_uid) then
    raise exception 'conta não encontrada' using errcode = 'P0002';
  end if;
  select pg_catalog.count(*) into v_total
  from public.external_library_entries e
  where e.integration_account_id = p_account_id and e.user_id = v_uid and private.entry_is_high_confidence(e);
  select coalesce(pg_catalog.jsonb_agg(pg_catalog.jsonb_build_object(
      'entry_id', q.id, 'igdb_id', q.igdb_candidate ->> 'id') order by q.title, q.id), '[]'::jsonb)
  into v_items
  from (
    select e.id, e.title, e.igdb_candidate
    from public.external_library_entries e
    where e.integration_account_id = p_account_id and e.user_id = v_uid and private.entry_is_high_confidence(e)
    order by e.title, e.id
    limit v_limit
  ) q;
  return pg_catalog.jsonb_build_object('total', v_total, 'items', v_items);
end;
$$;

-- "Não é este": a entrada volta para "sem par" sem repetir a busca (o dono ainda pode buscar à mão).
create function public.import_igdb_reject(p_entry_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := private.require_uid();
  v_found integer;
begin
  update public.external_library_entries
  set igdb_candidate = null, match_status = 'NONE', igdb_checked_at = pg_catalog.now()
  where id = p_entry_id and user_id = v_uid and state = 'PENDING' and match_status = 'SUGGESTED'
    and candidate_game_id is null and igdb_candidate is not null;
  get diagnostics v_found = row_count;
  if v_found = 0 then
    raise exception 'não há sugestão do IGDB para dispensar' using errcode = 'P0002';
  end if;
end;
$$;

-- Jogos manuais do dono que estão na biblioteca (candidatos a ligar ao catálogo pela fusão reversível).
create function public.import_manual_games(p_limit integer default 50, p_offset integer default 0)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_uid uuid := private.require_uid();
  v_limit integer := least(greatest(coalesce(p_limit, 50), 1), 200);
  v_offset integer := greatest(coalesce(p_offset, 0), 0);
  v_result jsonb;
begin
  select coalesce(pg_catalog.jsonb_agg(pg_catalog.jsonb_build_object(
      'game_id', q.game_id, 'user_game_id', q.user_game_id, 'title', q.title, 'year', q.year
    ) order by q.title, q.game_id), '[]'::jsonb)
  into v_result
  from (
    select g.id as game_id, ug.id as user_game_id, g.title,
      pg_catalog.date_part('year', g.first_release_on)::int as year
    from public.games g
    join public.user_games ug on ug.game_id = g.id and ug.user_id = v_uid and ug.deleted_at is null
    where g.owner_user_id = v_uid and g.merged_into_game_id is null
    order by g.title, g.id
    limit v_limit offset v_offset
  ) q;
  return v_result;
end;
$$;

-- ---------------------------------------------------------------------------
-- 5. Grants (ADR-038): clientes autenticados e service_role; nunca anon
-- ---------------------------------------------------------------------------

revoke all on function
  public.import_link_record(uuid, jsonb),
  public.import_high_confidence(uuid, integer),
  public.import_igdb_reject(uuid),
  public.import_manual_games(integer, integer)
from public, anon, authenticated;

grant execute on function
  public.import_link_record(uuid, jsonb),
  public.import_high_confidence(uuid, integer),
  public.import_igdb_reject(uuid),
  public.import_manual_games(integer, integer)
to authenticated, service_role;

revoke execute on function private.entry_is_high_confidence(public.external_library_entries) from public;
grant execute on function private.entry_is_high_confidence(public.external_library_entries)
  to authenticated, service_role;
