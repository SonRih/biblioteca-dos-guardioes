-- Fase 14.3C — biblioteca grande (ADR-077).
--
-- 1.474 jogos na Steam do amigo do dono. Medido com 1.500 jogos (scripts/library-load.mjs):
-- - my_library() devolvia a biblioteca inteira numa chamada; o PostgREST corta em 1.000 linhas
--   (max_rows), então quem tinha mais de 1.000 jogos via só 1.000, sem aviso. Agora é paginada por
--   (created_at, id), até 500 por página; o app pede as páginas em sequência.
-- - stats_library_value: a lista de jogos do painel vem em no máximo 500 (antes até 2.000); os
--   totais continuam sobre a biblioteca inteira.
-- Nenhum índice novo: o filtro por dono já usa user_games_user_game_active_key e o volume por dono
-- (milhares) ordena em memória.

drop function public.my_library();

CREATE FUNCTION public.my_library(p_limit integer DEFAULT 500, p_after_created_at timestamp with time zone DEFAULT NULL::timestamp with time zone, p_after_id uuid DEFAULT NULL::uuid)
 RETURNS TABLE(user_game_id uuid, game_id uuid, title text, cover_url text, banner_url text, first_release_on date, first_release_precision date_precision, is_manual boolean, status user_game_status, hold_reason hold_reason, status_note text, status_changed_at timestamp with time zone, tracking_mode tracking_mode, featured_slot smallint, favorite boolean, rating numeric(3,1), completion_rating_avg numeric(3,1), completion_rating_count integer, progress_percent smallint, visibility visibility, added_on date, platform_ids uuid[], genre_ids uuid[], completion_count integer, playtime_seconds bigint, last_session_on date, last_activity_at timestamp with time zone, created_at timestamp with time zone)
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
    m.created_at
  from mine m
  join public.games g on g.id = m.game_id
  left join playtime pt on pt.user_game_id = m.id
  order by m.created_at, m.id;
$function$;

revoke all on function public.my_library(integer, timestamp with time zone, uuid) from public, anon;
grant execute on function public.my_library(integer, timestamp with time zone, uuid) to authenticated, service_role;

create or replace function public.stats_library_value(p_platform_id uuid default null, p_limit integer default 1000)
returns jsonb
language plpgsql
stable
security invoker
set search_path = ''
as $$
declare
  v_uid uuid := (select auth.uid());
  v_currency text;
  v_limit integer := least(greatest(coalesce(p_limit, 500), 1), 500);
  v_result jsonb;
begin
  if v_uid is null then
    raise exception 'autenticação necessária' using errcode = '42501';
  end if;
  select coalesce((select s.currency from public.user_settings s where s.user_id = v_uid), 'BRL')
  into v_currency;

  with mine as (
    -- Nota consolidada (14.2B): a do jogo; sem ela, a média das notas das conclusões (derivada).
    select ug.id, ug.game_id,
           coalesce(ug.rating, (
             select round(avg(c.rating), 1) from public.game_completions c
             where c.user_game_id = ug.id and c.deleted_at is null and c.rating is not null
           )) as rating,
           g.title, g.cover_url,
           case when g.app_type = 'GAME' then 'GAME' when g.app_type = 'DEMO' then 'DEMO' else 'OTHER' end as product,
           private.stats_game_on_platform(ug.id, ug.primary_platform_id, p_platform_id) as in_scope
    from public.user_games ug
    join public.games g on g.id = ug.game_id
    where ug.user_id = v_uid and ug.deleted_at is null
  ),
  secs as (
    select b.user_game_id, coalesce(sum(b.total_seconds) filter (where b.included), 0)::bigint as seconds
    from public.playtime_breakdown(array(select id from mine)) b
    group by b.user_game_id
  ),
  buys as (
    select p.user_game_id,
           sum(p.amount) filter (where p.currency = v_currency) as paid,
           count(*) filter (where p.currency <> v_currency) as other_currency
    from public.game_purchases p
    where p.user_id = v_uid and p.deleted_at is null and p.user_game_id in (select id from mine)
    group by p.user_game_id
  ),
  priced as (
    select m.id as user_game_id,
      coalesce(
        (select o.amount from public.price_observations o
         where o.game_id = m.game_id and o.source = 'STEAM' and o.country = 'BR' and o.currency = v_currency limit 1),
        (select min(o.amount) from public.price_observations o
         where o.game_id = m.game_id and o.country = 'BR' and o.currency = v_currency)
      ) as current_price,
      (select l.amount from public.price_lows l
       where l.game_id = m.game_id and l.country = 'BR' and l.currency = v_currency) as low_price,
      coalesce((select d.is_free from public.game_store_data d where d.game_id = m.game_id), false) as is_free
    from mine m
  ),
  base as (
    select m.id, m.title, m.cover_url, m.product, m.rating, m.in_scope,
           coalesce(s.seconds, 0) as seconds, b.paid, coalesce(b.other_currency, 0) as other_currency,
           p.current_price, p.low_price, p.is_free,
           case
             when b.paid is not null then b.paid
             when p.is_free then 0
             when p.low_price is not null then least(p.low_price, coalesce(p.current_price, p.low_price))
             else p.current_price
           end as cost,
           case
             when b.paid is not null then 'PAID'
             when p.is_free then 'FREE'
             when p.low_price is not null then 'LOW'
             when p.current_price is not null then 'CURRENT'
             else 'NONE'
           end as basis
    from mine m
    left join secs s on s.user_game_id = m.id
    left join buys b on b.user_game_id = m.id
    join priced p on p.user_game_id = m.id
  ),
  scoped as (select * from base where in_scope),
  games as (select * from scoped where product = 'GAME'),
  -- Leituras de custo por hora (soma do custo ÷ soma das horas; só jogos com custo conhecido).
  readings as (
    select 'all' as k, count(*) as n, coalesce(sum(cost), 0) as cost, coalesce(sum(seconds), 0)::bigint as secs,
           count(*) filter (where basis in ('LOW', 'CURRENT')) as estimated
    from games where cost is not null
    union all
    select 'paid', count(*), coalesce(sum(cost), 0), coalesce(sum(seconds), 0)::bigint,
           count(*) filter (where basis in ('LOW', 'CURRENT'))
    from games where cost is not null and cost > 0
    union all
    select 'played', count(*), coalesce(sum(cost), 0), coalesce(sum(seconds), 0)::bigint,
           count(*) filter (where basis in ('LOW', 'CURRENT'))
    from games where cost is not null and seconds > 0
  ),
  plat as (
    select up.user_game_id, up.platform_id, pf.name, pf.sort_order
    from public.user_game_platforms up
    join public.platforms pf on pf.id = up.platform_id
    where up.user_id = v_uid and up.deleted_at is null and up.user_game_id in (select id from mine)
  ),
  by_plat as (
    select coalesce(pl.platform_id::text, 'none') as pid, coalesce(pl.name, 'Sem plataforma informada') as pname,
           min(coalesce(pl.sort_order, 9999)) as ord,
           count(*) as n, count(*) filter (where g.seconds > 0) as played, coalesce(sum(g.seconds), 0)::bigint as secs,
           coalesce(sum(g.current_price), 0) as value_current,
           coalesce(sum(coalesce(g.low_price, g.current_price)), 0) as value_low,
           coalesce(sum(g.paid), 0) as paid,
           coalesce(sum(g.cost) filter (where g.cost is not null), 0) as cost,
           coalesce(sum(g.seconds) filter (where g.cost is not null), 0)::bigint as cost_secs
    from base g
    left join plat pl on pl.user_game_id = g.id
    where g.product = 'GAME'
    group by coalesce(pl.platform_id::text, 'none'), coalesce(pl.name, 'Sem plataforma informada')
  )
  select pg_catalog.jsonb_build_object(
    'currency', v_currency,
    'games', (select count(*) from games),
    'played', (select count(*) from games where seconds > 0),
    'hours', pg_catalog.jsonb_build_object(
      'total', (select coalesce(sum(seconds), 0) from scoped),
      'paid', (select coalesce(sum(seconds), 0) from games where cost > 0),
      'free', (select coalesce(sum(seconds), 0) from games where cost = 0),
      'unknown', (select coalesce(sum(seconds), 0) from games where cost is null),
      'demo', (select coalesce(sum(seconds), 0) from scoped where product = 'DEMO'),
      'other', (select coalesce(sum(seconds), 0) from scoped where product = 'OTHER')
    ),
    'demos', (select count(*) from scoped where product = 'DEMO'),
    'others', (select count(*) from scoped where product = 'OTHER'),
    'value_current', (select coalesce(sum(current_price), 0) from games),
    'value_current_known', (select count(*) from games where current_price is not null),
    'value_low', (select coalesce(sum(coalesce(low_price, current_price)), 0) from games),
    'value_low_known', (select count(*) from games where low_price is not null),
    'value_low_fallback', (select count(*) from games where low_price is null and current_price is not null),
    'paid_total', (select coalesce(sum(paid), 0) from scoped),
    'paid_known', (select count(*) from games where paid is not null),
    'other_currency_games', (select count(*) from games where other_currency > 0 and paid is null),
    'average_price_all', (select round(avg(cost), 2) from games where cost is not null),
    'average_price_paid', (select round(avg(cost), 2) from games where cost > 0),
    'cost_known', (select count(*) from games where cost is not null),
    'cost_estimated', (select count(*) from games where basis in ('LOW', 'CURRENT')),
    'cost_per_hour', (
      select coalesce(pg_catalog.jsonb_object_agg(r.k, pg_catalog.jsonb_build_object(
        'games', r.n, 'cost', r.cost, 'seconds', r.secs, 'estimated', r.estimated,
        'per_hour', case when r.secs > 0 then round(r.cost / (r.secs / 3600.0), 2) end
      )), '{}'::jsonb) from readings r
    ),
    'by_platform', coalesce((
      select pg_catalog.jsonb_agg(pg_catalog.jsonb_build_object(
        'platform_id', case when x.pid = 'none' then null else x.pid end, 'name', x.pname,
        'games', x.n, 'played', x.played, 'seconds', x.secs, 'value_current', x.value_current,
        'value_low', x.value_low, 'paid', x.paid,
        'cost_per_hour', case when x.cost_secs > 0 then round(x.cost / (x.cost_secs / 3600.0), 2) end
      ) order by x.ord, x.pname)
      from (select * from by_plat order by ord, pname limit 60) x
    ), '[]'::jsonb),
    'items_total', (select count(*) from scoped),
    'items', coalesce((
      select pg_catalog.jsonb_agg(pg_catalog.jsonb_build_object(
        'user_game_id', t.id, 'title', t.title, 'cover_url', t.cover_url, 'product', t.product,
        'cost', t.cost, 'basis', t.basis, 'seconds', t.seconds, 'rating', t.rating,
        'cost_per_hour', case when t.product = 'GAME' and t.cost > 0 and t.seconds >= 3600
                              then round(t.cost / (t.seconds / 3600.0), 2) end,
        'kind', case
                  when t.product = 'DEMO' then 'DEMO'
                  when t.product = 'OTHER' then 'OTHER'
                  when t.cost is null then 'NO_PRICE'
                  when t.cost = 0 then 'FREE'
                  when t.seconds < 3600 then 'LITTLE_TIME'
                  else 'COUNTED'
                end,
        'platforms', coalesce((select pg_catalog.jsonb_agg(pl.name order by pl.sort_order, pl.name)
                               from plat pl where pl.user_game_id = t.id), '[]'::jsonb)
      ) order by t.title, t.id)
      from (select * from scoped order by title, id limit v_limit) t
    ), '[]'::jsonb)
  ) into v_result;
  return v_result;
end;
$$;

revoke all on function public.stats_library_value(uuid, integer) from public, anon;
grant execute on function public.stats_library_value(uuid, integer) to authenticated, service_role;
