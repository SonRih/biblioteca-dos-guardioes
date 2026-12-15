-- Fase 9.1A — LEVEL_UP agrupado por dia local (emenda à ADR-057).
--
-- Quem está começando sobe vários níveis no mesmo dia e o feed mostrava um card
-- por nível. Agora há uma atividade por usuário e dia local, com o maior nível do
-- dia (`source_id` = o usuário, `aggregate_key` = o dia). Nova subida no mesmo dia
-- atualiza a atividade; reações e comentários ficam.

create or replace function private.tg_activity_level_up()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_day text := private.local_date(new.user_id, pg_catalog.now())::text;
begin
  if not private.feed_enabled(new.user_id, 'LEVEL_UP') then
    return new;
  end if;
  insert into public.activities (user_id, type, source_type, source_id, aggregate_key, payload)
  values (new.user_id, 'LEVEL_UP', 'level_up', new.user_id, v_day,
          pg_catalog.jsonb_build_object('level', new.level))
  on conflict (user_id, type, source_id, (coalesce(aggregate_key, ''))) do update
    set payload = pg_catalog.jsonb_build_object(
          'level', greatest(new.level, (public.activities.payload ->> 'level')::integer)),
        occurred_at = pg_catalog.now();
  return new;
end;
$$;

create or replace function private.activity_visible(a public.activities)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select private.feed_enabled(a.user_id, a.type) and case a.source_type
    when 'completion' then exists (
      select 1 from public.game_completions c
      where c.id = a.source_id and c.deleted_at is null
        and private.can_view_user_game(c.user_game_id, c.visibility))
    when 'moment' then exists (
      select 1 from public.game_moments m
      where m.id = a.source_id and m.deleted_at is null
        and private.can_view_user_game(m.user_game_id, m.visibility))
    when 'capture' then exists (
      select 1 from public.captures c
      where c.id = a.source_id and c.deleted_at is null
        and private.can_view_user_game(c.user_game_id, c.visibility))
    when 'game_achievements' then
      private.can_view_user_game(a.source_id)
      and exists (
        select 1 from public.user_game_achievements g
        where g.user_game_id = a.source_id and g.deleted_at is null
          and coalesce(case when g.date_precision = 'DAY' then g.unlocked_on end,
                       private.local_date(g.user_id, g.created_at))::text = a.aggregate_key)
    when 'user_game' then private.can_view_user_game(a.source_id)
    when 'status_event' then exists (
      select 1 from public.user_game_status_events e
      where e.id = a.source_id and private.can_view_user_game(e.user_game_id))
    when 'platform_achievement' then
      exists (select 1 from public.user_platform_achievements u where u.id = a.source_id)
      and private.can_view(a.user_id, private.achievements_visibility(a.user_id), (select auth.uid()))
    when 'level_up' then
      -- Uma atividade por dia local (source_id = o usuário); precisa ter subido de nível.
      exists (select 1 from public.user_level_ups u where u.user_id = a.user_id)
      and private.can_view(a.user_id, private.achievements_visibility(a.user_id), (select auth.uid()))
    else false
  end;
$$;

-- Junta as atividades LEVEL_UP antigas do mesmo usuário e dia local numa só: fica a
-- de maior nível; reações (sem repetir a mesma pessoa) e comentários de todas passam
-- para ela. Reprocessar não muda nada (depois da junção, resta uma por dia).
create function private.merge_level_up_activities()
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  g record;
begin
  for g in
    select a.user_id, private.local_date(a.user_id, a.occurred_at) as day,
           (array_agg(a.id order by (a.payload ->> 'level')::integer desc, a.occurred_at desc, a.id desc))[1] as keep_id,
           array_agg(a.id) as all_ids,
           max((a.payload ->> 'level')::integer) as top_level,
           max(a.occurred_at) as last_at
    from public.activities a
    where a.type = 'LEVEL_UP' and a.source_type = 'level_up' and a.aggregate_key is null
    group by 1, 2
  loop
    insert into public.reactions (activity_id, user_id, kind, created_at)
    select g.keep_id, r.user_id, r.kind, r.created_at from public.reactions r
    where r.activity_id = any (g.all_ids) and r.activity_id <> g.keep_id
    on conflict (activity_id, user_id) do nothing;
    update public.comments set activity_id = g.keep_id
    where activity_id = any (g.all_ids) and activity_id <> g.keep_id;
    delete from public.activities where id = any (g.all_ids) and id <> g.keep_id;
    update public.activities
    set source_id = g.user_id, aggregate_key = g.day::text,
        payload = pg_catalog.jsonb_build_object('level', g.top_level), occurred_at = g.last_at
    where id = g.keep_id;
  end loop;
end;
$$;

select private.merge_level_up_activities();

revoke execute on function private.merge_level_up_activities() from public;
