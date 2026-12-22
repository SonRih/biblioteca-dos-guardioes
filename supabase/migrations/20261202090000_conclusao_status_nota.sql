-- Fase 14.6 (ADR-083): a conclusão declarada leva o jogo junto.
--
-- Pedido do dono (22/12/2026), que prevalece sobre as regras anteriores (doc 17):
-- 1. Registrar, importar ou juntar uma conclusão passa o jogo para Concluído, sem perguntar.
--    Antes havia um "Marcar como Concluído" que dava para desmarcar, e a junção de jogos (merge)
--    podia deixar um jogo "Na fila" com zeramento (Alan Wake e Green Hell do dono).
-- 2. Com UMA conclusão com nota e o jogo sem nota, a nota dela vira a nota do jogo. Ao zerar de
--    novo, a nota do jogo fica e a média aparece como opção ("Usar a média como minha nota").
-- Continua valendo: integração (Steam etc.) nunca cria conclusão, então nunca muda status nem nota;
-- mudar para Concluído não gera XP nem atividade no feed (só "começou a jogar" gera).
--
-- Também: my_library devolve a data da conclusão mais recente (ordenar a biblioteca por conclusão).

-- ---------------------------------------------------------------------------
-- 1. apply_status compara com o status atual da linha, não com a cópia recebida.
--    Assim o gatilho abaixo e as funções que já chamam apply_status depois de inserir a conclusão
--    (save_completion, import_completions) não duplicam a mudança nem o evento do histórico.
-- ---------------------------------------------------------------------------
create or replace function private.apply_status(
  p_ug public.user_games,
  p_status public.user_game_status,
  p_hold_reason public.hold_reason,
  p_note text,
  p_event_id uuid,
  p_local_date date,
  p_date_precision public.date_precision
)
returns public.user_games
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_cur public.user_games;
  v_ug public.user_games;
begin
  select * into v_cur from public.user_games ug where ug.id = p_ug.id;
  if not found then
    v_cur := p_ug;
  end if;

  if p_status = 'COMPLETED' and v_cur.status <> 'COMPLETED' and not exists (
    select 1 from public.game_completions c where c.user_game_id = v_cur.id and c.deleted_at is null
  ) then
    raise exception 'COMPLETED exige ao menos uma conclusão ativa; use complete_game'
      using errcode = 'check_violation';
  end if;

  if p_status is not distinct from v_cur.status and p_hold_reason is not distinct from v_cur.hold_reason then
    update public.user_games set status_note = p_note where id = v_cur.id returning * into v_ug;
    return v_ug;
  end if;

  update public.user_games
  set status = p_status,
      hold_reason = p_hold_reason,
      status_note = p_note,
      status_changed_at = pg_catalog.now()
  where id = v_cur.id
  returning * into v_ug;

  insert into public.user_game_status_events (
    id, user_id, user_game_id, from_status, to_status, hold_reason, note,
    occurred_at, local_date, date_precision
  ) values (
    coalesce(p_event_id, private.uuid_generate_v7()), v_cur.user_id, v_cur.id, v_cur.status, p_status,
    p_hold_reason, p_note, pg_catalog.now(),
    case
      when p_date_precision = 'UNKNOWN' then null
      else coalesce(p_local_date, private.user_local_date(v_cur.user_id, pg_catalog.now()))
    end,
    coalesce(p_date_precision, 'DAY')
  );

  return v_ug;
end;
$$;

revoke all on function private.apply_status(
  public.user_games, public.user_game_status, public.hold_reason, text, uuid, date, public.date_precision
) from public, anon, authenticated;

-- ---------------------------------------------------------------------------
-- 2. Gatilho: conclusão ativa leva o jogo a Concluído e, se for a única, dá a nota ao jogo.
-- ---------------------------------------------------------------------------
create function private.tg_completion_settles_game()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_ug public.user_games;
  v_active integer;
begin
  if new.deleted_at is not null then
    return new;
  end if;
  -- Edição que não mexe em jogo, lixeira nem nota: nada a fazer.
  if tg_op = 'UPDATE'
     and new.user_game_id = old.user_game_id
     and old.deleted_at is null
     and new.rating is not distinct from old.rating then
    return new;
  end if;

  select * into v_ug from public.user_games ug
  where ug.id = new.user_game_id and ug.deleted_at is null
  for update;
  if not found then
    return new;
  end if;

  -- Status: só quando a conclusão chega ao jogo (nova ou movida por junção). Restaurar da lixeira
  -- devolve o estado de antes (o jogo restaurado volta com o status que tinha), e editar a nota de
  -- uma conclusão que já estava ali não mexe no status.
  if v_ug.status <> 'COMPLETED' and (
    tg_op = 'INSERT' or new.user_game_id <> old.user_game_id
  ) then
    v_ug := private.apply_status(
      v_ug, 'COMPLETED', null, v_ug.status_note, null, new.completed_on, new.date_precision
    );
  end if;

  if new.rating is not null then
    select count(*) into v_active from public.game_completions c
    where c.user_game_id = v_ug.id and c.deleted_at is null;
    -- Só com uma conclusão. Sem nota no jogo, ela entra; se a nota do jogo veio desta mesma
    -- conclusão (igual à nota antiga dela), acompanha a edição. Nota própria diferente fica.
    if v_active = 1 and (
      v_ug.rating is null
      or (tg_op = 'UPDATE' and old.rating is not null and v_ug.rating = old.rating)
    ) and v_ug.rating is distinct from new.rating then
      update public.user_games set rating = new.rating where id = v_ug.id;
    end if;
  end if;

  return new;
end;
$$;

revoke all on function private.tg_completion_settles_game() from public, anon, authenticated;

create trigger game_completions_settle_game
  after insert or update of user_game_id, deleted_at, rating on public.game_completions
  for each row execute function private.tg_completion_settles_game();

-- ---------------------------------------------------------------------------
-- 3. Jogos que já estão assim (decisão do dono: corrigir os atuais também).
--    Status: só "Na fila" com conclusão vira Concluído. Jogando (replay), Pausado e Abandonado com
--    zeramento são declarações válidas do dono (doc 17: "Just Cause 3 — Dropado, Zerado") e ficam.
-- ---------------------------------------------------------------------------
do $$
declare
  v_row record;
begin
  for v_row in
    select ug.id, ug.status_note, last_c.completed_on as c_on, last_c.date_precision as c_prec
    from public.user_games ug
    cross join lateral (
      select c.completed_on, c.date_precision
      from public.game_completions c
      where c.user_game_id = ug.id and c.deleted_at is null
      order by c.created_at desc, c.id desc
      limit 1
    ) last_c
    where ug.deleted_at is null
      and ug.status = 'BACKLOG'
  loop
    perform private.apply_status(
      (select u from public.user_games u where u.id = v_row.id),
      'COMPLETED', null, v_row.status_note, null, v_row.c_on, v_row.c_prec
    );
  end loop;
end;
$$;

update public.user_games ug
set rating = only_c.rating
from (
  select c.user_game_id, min(c.rating) as rating
  from public.game_completions c
  where c.deleted_at is null
  group by c.user_game_id
  having count(*) = 1 and min(c.rating) is not null
) only_c
where ug.id = only_c.user_game_id
  and ug.deleted_at is null
  and ug.rating is null;

-- ---------------------------------------------------------------------------
-- 4. my_library: + last_completed_on (data da conclusão mais recente com data conhecida).
-- ---------------------------------------------------------------------------
drop function public.my_library(integer, timestamp with time zone, uuid);

CREATE FUNCTION public.my_library(p_limit integer DEFAULT 500, p_after_created_at timestamp with time zone DEFAULT NULL::timestamp with time zone, p_after_id uuid DEFAULT NULL::uuid)
 RETURNS TABLE(user_game_id uuid, game_id uuid, title text, cover_url text, banner_url text, first_release_on date, first_release_precision date_precision, is_manual boolean, status user_game_status, hold_reason hold_reason, status_note text, status_changed_at timestamp with time zone, tracking_mode tracking_mode, featured_slot smallint, favorite boolean, rating numeric(3,1), completion_rating_avg numeric(3,1), completion_rating_count integer, progress_percent smallint, visibility visibility, added_on date, platform_ids uuid[], genre_ids uuid[], completion_count integer, playtime_seconds bigint, last_session_on date, last_activity_at timestamp with time zone, created_at timestamp with time zone, last_completed_on date)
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
      where c.user_game_id = m.id and c.deleted_at is null and c.date_precision <> 'UNKNOWN')
  from mine m
  join public.games g on g.id = m.game_id
  left join playtime pt on pt.user_game_id = m.id
  order by m.created_at, m.id;
$function$;

revoke all on function public.my_library(integer, timestamp with time zone, uuid) from public, anon;
grant execute on function public.my_library(integer, timestamp with time zone, uuid) to authenticated, service_role;

-- ---------------------------------------------------------------------------
-- 5. Mapa de atividade: "fora do mapa (só mês/ano)" conta fatos como o "dia ativo" conta — status só
--    PLAYING. Sem isso, cada conclusão de mês/ano contaria duas vezes (ela e a mudança para Concluído).
-- ---------------------------------------------------------------------------
create or replace function public.activity_heatmap(
  p_year integer,
  p_user_id uuid default null,
  p_include_imports boolean default false
)
returns jsonb
language plpgsql
stable
set search_path = ''
as $$
declare
  v_owner uuid := private.stats_owner(p_user_id);
  v_from date;
  v_to date;
  v_result jsonb;
begin
  if p_year is null or p_year < 1970 or p_year > extract(year from current_date)::int + 1 then
    raise exception 'ano inválido' using errcode = '22023';
  end if;
  v_from := make_date(p_year, 1, 1);
  v_to := make_date(p_year, 12, 31);

  with e as (
    select v.* from public.v_journey_events v
    where v.user_id = v_owner and v.local_date between v_from and v_to
  ),
  -- Dia ativo: fato com precisão DAY dos tipos da jornada (status só para PLAYING).
  active as (
    select * from e
    where e.date_precision = 'DAY'
      and (e.event_type <> 'STATUS_CHANGE' or e.to_status = 'PLAYING')
      -- Conclusão com dia exato conta de qualquer origem (14.2C): o passado importado tem data real.
      and (p_include_imports or e.origin <> 'IMPORT' or e.event_type = 'COMPLETION')
  ),
  titles as (
    select a.local_date,
           (array_agg(jsonb_build_object('user_game_id', a.user_game_id, 'title', gm.title)
                      order by gm.title))[1:5] as completed
    from active a
    join public.user_games ug on ug.id = a.user_game_id
    join public.games gm on gm.id = ug.game_id
    where a.event_type = 'COMPLETION'
    group by a.local_date
  ),
  per_type as (
    select local_date, event_type, count(*) as n,
           coalesce(sum(duration_seconds), 0) as seconds
    from active group by local_date, event_type
  ),
  days as (
    select local_date as day, sum(n) as events,
           sum(seconds) filter (where event_type = 'SESSION') / 60 as minutes,
           jsonb_object_agg(event_type, n) as by_type
    from per_type group by local_date
  ),
  streaks as (
    select count(*) as len
    from (select day, day - (row_number() over (order by day))::int as grp from days) x
    group by grp
  )
  select jsonb_build_object(
    'year', p_year,
    'days', (select coalesce(jsonb_agg(jsonb_build_object(
               'date', d.day, 'events', d.events, 'minutes', d.minutes, 'by_type', d.by_type,
               'completed', coalesce(to_jsonb(t.completed), '[]'::jsonb)
             ) order by d.day), '[]'::jsonb) from days d left join titles t on t.local_date = d.day),
    'active_days', (select count(*) from days),
    'total_minutes', (select coalesce(sum(minutes), 0) from days),
    'longest_streak', (select coalesce(max(len), 0) from streaks),
    'excluded', jsonb_build_object(
      'imports', case when p_include_imports then 0
                 else (select count(*) from e where e.origin = 'IMPORT' and e.date_precision = 'DAY' and e.event_type <> 'COMPLETION') end,
      -- Mudança para Concluído acompanha a conclusão (ADR-083): conta uma vez só, pela conclusão.
      'partial', (select count(*) from e where e.date_precision in ('MONTH', 'YEAR')
                    and (e.event_type <> 'STATUS_CHANGE' or e.to_status = 'PLAYING'))
    )
  ) into v_result;

  return v_result;
end;
$$;

