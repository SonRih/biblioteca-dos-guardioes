-- ADR-099: a vitrine de cada herói no Salão.
--
-- - Título: conquistado pelo que os dois zeraram juntos; o dono escolhe qual aparece.
-- - Sala: qualquer uma até o nível de parceria; nulo acompanha o nível.
-- - Pose: "vitoria" a partir do nível 3 (8 jogos juntos).
-- Tudo privado do dono, como o resto do companheiro. O servidor confere cada escolha; não rende XP.

alter table public.companions
  add column title_key text,
  add column room_level smallint,
  add column pose text;
alter table public.companions
  add constraint companions_title_key check (title_key ~ '^[A-Z][A-Z_]{1,30}$'),
  add constraint companions_room_level check (room_level between 1 and 5),
  add constraint companions_pose check (pose in ('vitoria'));

comment on column public.companions.title_key is 'Título em exibição (ADR-099); nulo = nenhum.';
comment on column public.companions.room_level is 'Sala escolhida (ADR-099); nulo = a do nível de parceria.';
comment on column public.companions.pose is 'Pose no pedestal (ADR-099); nulo = de pé.';

-- Mesmas faixas do app (doc 18, regra 35).
create function private.partnership_rank(p_games integer)
returns integer
language sql
immutable
set search_path = ''
as $$
  select case when p_games >= 30 then 5 when p_games >= 15 then 4 when p_games >= 8 then 3
    when p_games >= 3 then 2 when p_games >= 1 then 1 else 0 end;
$$;

-- O caminho de cada título, só com as conclusões que o dono fez com este herói.
create function private.companion_title_progress(p_user_id uuid, p_companion_id uuid)
returns table (key text, value integer, target integer, sort_order integer)
language sql
stable
security definer
set search_path = ''
as $$
  with k as (
    select gc.id, gc.user_game_id, ug.game_id, gc.completed_on, gc.duration_seconds,
      coalesce(gc.rating, ug.rating) as rating
    from (select distinct completion_id from private.companion_completion_pairs(p_user_id)
      where companion_id = p_companion_id) p
    join public.game_completions gc
      on gc.id = p.completion_id and gc.user_id = p_user_id and gc.deleted_at is null
    join public.user_games ug on ug.id = gc.user_game_id
  ),
  genre as (
    select g.slug, count(distinct k.user_game_id)::integer as n
    from k join public.game_genres gg on gg.game_id = k.game_id join public.genres g on g.id = gg.genre_id
    group by g.slug
  )
  select t.key, coalesce(t.value, 0)::integer, t.target, t.ord from (values
    ('PRIMEIRA_FASE', (select count(distinct k.user_game_id) from k), 1, 1),
    ('REVANCHE', (select count(*) from (
      select 1 from k group by k.user_game_id having count(*) > 1) r), 1, 2),
    ('NOTA_DEZ', (select count(distinct k.user_game_id) from k where k.rating >= 9), 3, 3),
    ('ANO_DE_OURO', (select max(y.n) from (
      select count(distinct k.user_game_id) as n from k where k.completed_on is not null
      group by extract(year from k.completed_on)) y), 5, 4),
    ('VELHA_GUARDA', (select (max(k.completed_on) - min(k.completed_on)) / 365 from k)::bigint, 3, 5),
    ('MARATONA', (select sum(k.duration_seconds) / 3600 from k)::bigint, 100, 6),
    ('GUILDA', (select n from genre where slug = 'role-playing-rpg')::bigint, 3, 7),
    ('ESQUADRAO', (select n from genre where slug = 'shooter')::bigint, 3, 8),
    ('RINGUE', (select max(n) from genre where slug in ('fighting', 'hack-and-slash-beat-em-up'))::bigint, 3, 9),
    ('DUAS_CABECAS', (select n from genre where slug = 'puzzle')::bigint, 3, 10)
  ) as t (key, value, target, ord);
$$;

create function public.companion_titles(p_companion_id uuid)
returns jsonb
language plpgsql
stable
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
  return (
    select jsonb_agg(jsonb_build_object('key', t.key, 'value', t.value, 'target', t.target,
      'done', t.value >= t.target) order by t.sort_order)
    from private.companion_title_progress(v_uid, p_companion_id) t
  );
end;
$$;

create function public.set_companion_display(
  p_companion_id uuid, p_title text default null, p_room smallint default null, p_pose text default null
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := private.require_uid();
  v_now public.companions;
  v_rank integer;
begin
  select * into v_now from public.companions c
  where c.id = p_companion_id and c.user_id = v_uid and c.deleted_at is null
  for update;
  if not found then
    raise exception 'companheiro não encontrado' using errcode = 'P0002';
  end if;
  select private.partnership_rank(count(distinct gc.user_game_id)::integer) into v_rank
  from private.companion_completion_pairs(v_uid) p
  join public.game_completions gc
    on gc.id = p.completion_id and gc.user_id = v_uid and gc.deleted_at is null
  where p.companion_id = p_companion_id;

  -- O que já estava em exibição pode ficar: nada é tomado de volta se uma conclusão for apagada.
  if p_title is not null and p_title is distinct from v_now.title_key and not exists (
    select 1 from private.companion_title_progress(v_uid, p_companion_id) t
    where t.key = p_title and t.value >= t.target
  ) then
    raise exception 'título ainda não conquistado' using errcode = '42501';
  end if;
  if p_room is not null and p_room is distinct from v_now.room_level and p_room > greatest(v_rank, 1) then
    raise exception 'sala ainda não liberada' using errcode = '42501';
  end if;
  if p_pose is not null and p_pose is distinct from v_now.pose and v_rank < 3 then
    raise exception 'pose ainda não liberada' using errcode = '42501';
  end if;
  update public.companions set title_key = p_title, room_level = p_room, pose = p_pose
  where id = p_companion_id;
end;
$$;

-- list_companions ganha a vitrine.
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
  with_duration integer,
  character_look jsonb,
  title_key text,
  room_level smallint,
  pose text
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
         a.first_on, a.last_on, coalesce(a.secs, 0), coalesce(a.with_dur, 0),
         c.character_look, c.title_key, c.room_level, c.pose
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

revoke all on function private.partnership_rank(integer) from public, anon, authenticated;
revoke all on function private.companion_title_progress(uuid, uuid) from public, anon, authenticated;
revoke all on function public.companion_titles(uuid) from public, anon;
revoke all on function public.set_companion_display(uuid, text, smallint, text) from public, anon;
grant execute on function private.partnership_rank(integer) to service_role;
grant execute on function private.companion_title_progress(uuid, uuid) to service_role;
grant execute on function public.companion_titles(uuid) to authenticated, service_role;
grant execute on function public.set_companion_display(uuid, text, smallint, text) to authenticated, service_role;
