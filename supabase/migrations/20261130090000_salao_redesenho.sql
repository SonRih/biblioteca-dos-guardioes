-- Fase 14.4C — Salão dos Heróis redesenhado (ADR-080; doc 18 regra 35).
--
-- - companions.pinned_at: o herói que o dono fixou em destaque (no máximo um por dono).
-- - set_companion_pinned(): fixa ou tira o destaque.
-- - list_companions(): também devolve se está fixado, o primeiro zeramento juntos, jogos
--   diferentes nos últimos 12 meses (para o destaque automático) e o tempo para zerar junto.
-- - companion_overview(): números da parceria e os últimos 5 zeramentos juntos.
--
-- "Junto" = conclusão do dono com o herói: participação por nome (companion_id) ou amigo do
-- app ligado ao herói que confirmou (mesma regra da 14.2A). O nível de parceria é calculado
-- no app pela quantidade de JOGOS diferentes (replay do mesmo jogo conta uma vez).

alter table public.companions add column pinned_at timestamptz;

comment on column public.companions.pinned_at is
  'Herói fixado em destaque no Salão (no máximo um por dono; Fase 14.4C, ADR-080).';

create unique index companions_one_pinned on public.companions (user_id)
  where pinned_at is not null and deleted_at is null;

-- ---------------------------------------------------------------------------
-- 1. Destaque
-- ---------------------------------------------------------------------------

create function public.set_companion_pinned(p_companion_id uuid, p_pinned boolean)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := private.require_uid();
begin
  if not exists (
    select 1 from public.companions c
    where c.id = p_companion_id and c.user_id = v_uid and c.deleted_at is null
  ) then
    raise exception 'companheiro não encontrado' using errcode = 'P0002';
  end if;
  update public.companions set pinned_at = null
  where user_id = v_uid and pinned_at is not null
    and (p_pinned or id = p_companion_id);
  if p_pinned then
    update public.companions set pinned_at = pg_catalog.now() where id = p_companion_id;
  end if;
end;
$$;

revoke all on function public.set_companion_pinned(uuid, boolean) from public, anon;
grant execute on function public.set_companion_pinned(uuid, boolean) to authenticated, service_role;

-- ---------------------------------------------------------------------------
-- 2. Conclusões feitas junto (base comum)
-- ---------------------------------------------------------------------------

-- Pares (herói, conclusão) do dono. Privada: só as RPCs abaixo usam.
create function private.companion_completion_pairs(p_uid uuid)
returns table (companion_id uuid, completion_id uuid)
language sql
stable
security definer
set search_path = ''
as $$
  select p.companion_id, p.completion_id
  from public.completion_participants p
  join public.companions c on c.id = p.companion_id and c.user_id = p_uid and c.deleted_at is null
  where p.deleted_at is null
  union
  select c.id, p.completion_id
  from public.companions c
  join public.completion_participants p
    on p.kind = 'USER' and p.participant_user_id = c.linked_user_id
   and p.invite_status = 'ACCEPTED' and p.deleted_at is null and p.user_id = p_uid
  where c.user_id = p_uid and c.deleted_at is null and c.linked_user_id is not null
    and private.are_friends(p_uid, c.linked_user_id)
    and not private.is_blocked(p_uid, c.linked_user_id);
$$;

revoke all on function private.companion_completion_pairs(uuid) from public, anon, authenticated;
grant execute on function private.companion_completion_pairs(uuid) to service_role;

-- ---------------------------------------------------------------------------
-- 3. list_companions com destaque e números da parceria
-- ---------------------------------------------------------------------------

drop function public.list_companions();

create function public.list_companions()
returns table (
  id uuid,
  name text,
  nickname text,
  note text,
  color text,
  icon text,
  photo_path text,
  pinned boolean,
  linked_user_id uuid,
  linked_username text,
  linked_display_name text,
  completions_count integer,
  games_count integer,
  games_last_12m integer,
  first_completed_on date,
  last_completed_on date,
  together_seconds bigint,
  with_duration integer
)
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_uid uuid := private.require_uid();
begin
  return query
  with pairs as (
    select k.companion_id, gc.id as completion_id, gc.user_game_id, gc.completed_on,
           gc.duration_seconds
    from private.companion_completion_pairs(v_uid) k
    join public.game_completions gc
      on gc.id = k.completion_id and gc.deleted_at is null and gc.user_id = v_uid
  ),
  agg as (
    select x.companion_id,
           count(distinct x.completion_id)::integer as n,
           count(distinct x.user_game_id)::integer as g,
           count(distinct x.user_game_id) filter (
             where x.completed_on >= (pg_catalog.now() - interval '12 months')::date
           )::integer as g12,
           min(x.completed_on) as first_on,
           max(x.completed_on) as last_on,
           coalesce(sum(x.duration_seconds), 0)::bigint as secs,
           count(x.duration_seconds)::integer as with_dur
    from (select distinct on (companion_id, completion_id) * from pairs) x
    group by x.companion_id
  )
  select c.id, c.name, c.nickname, c.note, c.color, c.icon, c.photo_path,
         c.pinned_at is not null,
         case when f.ok then c.linked_user_id end,
         case when f.ok then pr.username::text end,
         case when f.ok then pr.display_name end,
         coalesce(a.n, 0), coalesce(a.g, 0), coalesce(a.g12, 0),
         a.first_on, a.last_on, coalesce(a.secs, 0), coalesce(a.with_dur, 0)
  from public.companions c
  left join lateral (
    select c.linked_user_id is not null
           and private.are_friends(v_uid, c.linked_user_id)
           and not private.is_blocked(v_uid, c.linked_user_id) as ok
  ) f on true
  left join public.profiles pr on pr.id = c.linked_user_id and f.ok
  left join agg a on a.companion_id = c.id
  where c.user_id = v_uid and c.deleted_at is null
  order by coalesce(a.g, 0) desc, coalesce(a.n, 0) desc, c.name_key;
end;
$$;

revoke all on function public.list_companions() from public, anon;
grant execute on function public.list_companions() to authenticated, service_role;

-- ---------------------------------------------------------------------------
-- 4. Números da parceria e últimos zeramentos juntos
-- ---------------------------------------------------------------------------

create function public.companion_overview()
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
  with mine as (
    select gc.id, gc.user_game_id, gc.completed_on, gc.date_precision, gc.duration_seconds
    from public.game_completions gc
    join public.user_games ug on ug.id = gc.user_game_id and ug.deleted_at is null
    where gc.user_id = v_uid and gc.deleted_at is null
  ),
  together as (
    select m.*
    from mine m
    where exists (
      select 1 from private.companion_completion_pairs(v_uid) k where k.completion_id = m.id
    )
  ),
  recent as (
    select t.id, t.user_game_id, t.completed_on, t.date_precision, g.title, g.cover_url,
           (select coalesce(jsonb_agg(jsonb_build_object('id', c.id, 'name', c.name) order by c.name_key), '[]'::jsonb)
            from public.companions c
            where c.id in (select k.companion_id from private.companion_completion_pairs(v_uid) k
                           where k.completion_id = t.id)) as heroes
    from together t
    join public.user_games ug on ug.id = t.user_game_id
    join public.games g on g.id = ug.game_id
    order by t.completed_on desc nulls last, t.id desc
    limit 5
  )
  select jsonb_build_object(
    'heroes', (select count(*) from public.companions c where c.user_id = v_uid and c.deleted_at is null),
    'games_together', (select count(distinct user_game_id) from together),
    'completions_together', (select count(*) from together),
    'together_dated', (select count(*) from together where date_precision <> 'UNKNOWN'),
    'dated_completions', (select count(*) from mine where date_precision <> 'UNKNOWN'),
    'together_seconds', (select coalesce(sum(duration_seconds), 0) from together),
    'together_with_duration', (select count(duration_seconds) from together),
    'recent', (select coalesce(jsonb_agg(jsonb_build_object(
                 'completion_id', r.id, 'user_game_id', r.user_game_id, 'title', r.title,
                 'cover_url', r.cover_url, 'completed_on', r.completed_on,
                 'date_precision', r.date_precision, 'heroes', r.heroes)
               order by r.completed_on desc nulls last, r.id desc), '[]'::jsonb) from recent r)
  ) into v_result;
  return v_result;
end;
$$;

revoke all on function public.companion_overview() from public, anon;
grant execute on function public.companion_overview() to authenticated, service_role;
