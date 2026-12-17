-- Fase 13D: tempo das lojas nas estatísticas e na página do jogo (ADR-064 emenda, doc 18 regra 20).
--
-- - external_library_entries.playtime_2weeks_seconds: tempo das últimas 2 semanas da Steam
--   (GetOwnedGames). last_played_at (rtime_last_played) já existia e é atualizado a cada sincronização.
-- - import_set_recent_playtime: grava as "2 semanas" depois do lote (o RPC de lote não muda).
-- - game_import_sources: devolve também a data da sincronização e as 2 semanas.
-- - integration_accounts.sync_on_open (desligado por padrão) e set_sync_on_open: o próprio usuário
--   liga "Sincronizar a Steam ao abrir o app (no máximo 1x por dia)".
-- - stats_game_totals: leitura "Total por jogo" da aba Tempo. Não distribui horas por dia nem por
--   ano: lista os jogos jogados no período com o total acumulado deles e a última vez jogado.

alter table public.external_library_entries
  add column playtime_2weeks_seconds bigint,
  add constraint external_library_entries_2weeks check (
    playtime_2weeks_seconds is null or playtime_2weeks_seconds between 0 and 360000000
  );

alter table public.integration_accounts
  add column sync_on_open boolean not null default false;

comment on column public.integration_accounts.sync_on_open is
  'Opt-in do dono: a Steam é sincronizada ao abrir o app, no máximo 1x por dia, disparada por ele (ADR-064).';

create function public.import_set_recent_playtime(p_account_id uuid, p_items jsonb)
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := private.require_uid();
  v_el jsonb;
  v_count integer := 0;
begin
  if not exists (
    select 1 from public.integration_accounts a where a.id = p_account_id and a.user_id = v_uid
  ) then
    raise exception 'conta não encontrada' using errcode = 'P0002';
  end if;
  if p_items is null or pg_catalog.jsonb_typeof(p_items) <> 'array'
     or pg_catalog.jsonb_array_length(p_items) > 500 then
    raise exception 'lote inválido: até 500 jogos' using errcode = '22023';
  end if;
  for v_el in select value from pg_catalog.jsonb_array_elements(p_items) loop
    if pg_catalog.jsonb_typeof(v_el) <> 'object'
       or coalesce(v_el ->> 'seconds', '') !~ '^[0-9]{1,9}$'
       or char_length(coalesce(v_el ->> 'id', '')) not between 1 and 160 then
      raise exception 'entrada inválida' using errcode = '22023';
    end if;
    update public.external_library_entries e
    set playtime_2weeks_seconds = (v_el ->> 'seconds')::bigint
    where e.integration_account_id = p_account_id and e.user_id = v_uid
      and e.external_game_id = v_el ->> 'id';
    v_count := v_count + 1;
  end loop;
  return v_count;
end;
$$;

create function public.set_sync_on_open(p_account_id uuid, p_enabled boolean)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := private.require_uid();
begin
  if p_enabled is null then
    raise exception 'valor inválido' using errcode = '22023';
  end if;
  update public.integration_accounts
  set sync_on_open = p_enabled, updated_at = pg_catalog.now()
  where id = p_account_id and user_id = v_uid and source = 'STEAM';
  if not found then
    raise exception 'conta não encontrada' using errcode = 'P0002';
  end if;
end;
$$;

create or replace function public.game_import_sources(p_user_game_id uuid)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_uid uuid := private.require_uid();
begin
  return coalesce((
    select pg_catalog.jsonb_agg(pg_catalog.jsonb_build_object(
      'source', a.source, 'store', e.store, 'playtime_seconds', e.playtime_seconds,
      'last_played_at', e.last_played_at, 'synced_at', e.fetched_at,
      'playtime_2weeks_seconds', e.playtime_2weeks_seconds
    ) order by e.store, e.id)
    from public.external_library_entries e
    join public.integration_accounts a on a.id = e.integration_account_id
    where e.user_id = v_uid and e.imported_user_game_id = p_user_game_id and e.state = 'IMPORTED'
  ), '[]'::jsonb);
end;
$$;

-- "Total por jogo (lojas + sessões)": jogos jogados no período, cada um com o total acumulado
-- (ADR-016) e a última vez jogado. "Jogado no período" = sessão no período, intervalo entre
-- snapshots no período (regra 4) ou última vez jogado (loja) no período. Sem período = a vida toda.
create function public.stats_game_totals(
  p_user_id uuid default null,
  p_from date default null,
  p_to date default null,
  p_platform_id uuid default null,
  p_genre_id uuid default null,
  p_status public.user_game_status default null,
  p_tracking_mode public.tracking_mode default null,
  p_include_imports boolean default true,
  p_limit integer default 50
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
  if p_limit is null or p_limit < 1 or p_limit > 200 then
    raise exception 'limite entre 1 e 200' using errcode = '22023';
  end if;
  perform private.stats_check_period(p_from, p_to, 36600);

  with g as (
    select x.id from private.stats_scope(v_owner, p_genre_id, p_status, p_tracking_mode) x
    where private.stats_game_on_platform(x.id, x.primary_platform_id, p_platform_id)
  ),
  totals as (
    select b.user_game_id, coalesce(sum(b.total_seconds) filter (where b.included), 0)::bigint as total
    from public.playtime_breakdown(array(select id from g)) b
    group by b.user_game_id
  ),
  sess as (
    select s.user_game_id, max(s.local_date) as last_on,
           coalesce(bool_or(private.fits_period(s.local_date, 'DAY', p_from, p_to)), false) as in_period
    from private.stats_sessions(v_owner, p_platform_id, p_genre_id, p_status, p_tracking_mode, p_include_imports) s
    group by s.user_game_id
  ),
  delta as (
    select d.user_game_id, max(d.as_of_date) as last_on,
           coalesce(bool_or(private.fits_period(d.as_of_date, 'DAY', p_from, p_to)), false) as in_period
    from private.stats_snapshot_deltas(array(select id from g), p_include_imports) d
    group by d.user_game_id
  ),
  store as (
    select e.imported_user_game_id as user_game_id,
           ((max(e.last_played_at)) at time zone 'UTC')::date as last_on
    from public.external_library_entries e
    where p_include_imports and e.user_id = v_owner and e.state = 'IMPORTED'
      and e.imported_user_game_id in (select id from g) and e.last_played_at is not null
    group by e.imported_user_game_id
  ),
  played as (
    select t.user_game_id, t.total,
           nullif(greatest(sess.last_on, delta.last_on, store.last_on), null) as last_on,
           case
             when coalesce(sess.in_period, false) then 'SESSION'
             when coalesce(delta.in_period, false) then 'INTERVAL'
             when store.last_on is not null and private.fits_period(store.last_on, 'DAY', p_from, p_to) then 'LAST_PLAYED'
           end as reason
    from totals t
    left join sess on sess.user_game_id = t.user_game_id
    left join delta on delta.user_game_id = t.user_game_id
    left join store on store.user_game_id = t.user_game_id
    where t.total > 0
  ),
  picked as (
    select * from played where p_from is null or reason is not null
  )
  select pg_catalog.jsonb_build_object(
    'games', (select count(*) from picked),
    'total_seconds', (select coalesce(sum(total), 0) from picked),
    'items', coalesce((
      select pg_catalog.jsonb_agg(pg_catalog.jsonb_build_object(
        'user_game_id', x.user_game_id, 'title', gm.title, 'cover_url', gm.cover_url,
        'total_seconds', x.total, 'last_played_on', x.last_on, 'reason', x.reason
      ) order by x.total desc, gm.title)
      from (select * from picked order by total desc limit p_limit) x
      join public.user_games ug on ug.id = x.user_game_id
      join public.games gm on gm.id = ug.game_id
    ), '[]'::jsonb)
  ) into v_result;
  return v_result;
end;
$$;

revoke all on function public.import_set_recent_playtime(uuid, jsonb), public.set_sync_on_open(uuid, boolean)
  from public, anon;
grant execute on function public.import_set_recent_playtime(uuid, jsonb), public.set_sync_on_open(uuid, boolean)
  to authenticated, service_role;

revoke all on function
  public.stats_game_totals(uuid, date, date, uuid, uuid, public.user_game_status, public.tracking_mode, boolean, integer)
  from public, anon;
grant execute on function
  public.stats_game_totals(uuid, date, date, uuid, uuid, public.user_game_status, public.tracking_mode, boolean, integer)
  to authenticated, service_role;
