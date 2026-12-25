-- Fase 15.2 (ADR-092): personagem do jogador e de cada companheiro.
--
-- A aparência é um objeto pequeno de escolhas (tom, cabelo, roupa, cores), montado no app com peças
-- próprias. É só visual: não rende XP nem depende de nível. Fica onde só o dono lê: a dele em
-- user_settings, a do companheiro em companions. Escrita só por set_character.

create function private.character_look_ok(p_look jsonb)
returns boolean
language sql
immutable
set search_path = ''
as $$
  select p_look is null or (
    jsonb_typeof(p_look) = 'object'
    and octet_length(p_look::text) <= 600
    and not exists (
      select 1 from jsonb_each(p_look) as e(key, value)
      where not case
        when e.key in ('skin', 'hairColor', 'outfitColor', 'cape')
          then e.value = 'null'::jsonb or (jsonb_typeof(e.value) = 'string' and e.value #>> '{}' ~ '^#[0-9a-f]{6}$')
        when e.key in ('face', 'hair', 'beard', 'outfit', 'hat')
          then e.value = 'null'::jsonb or (jsonb_typeof(e.value) = 'string' and e.value #>> '{}' ~ '^[a-z]{2,20}$')
        else false
      end
    )
  );
$$;

alter table public.user_settings add column character_look jsonb;
alter table public.user_settings
  add constraint user_settings_character_look check (private.character_look_ok(character_look));
alter table public.companions add column character_look jsonb;
alter table public.companions
  add constraint companions_character_look check (private.character_look_ok(character_look));

comment on column public.user_settings.character_look is
  'Personagem do jogador (ADR-092): escolhas visuais; nulo = o padrão do app. Só o dono lê.';
comment on column public.companions.character_look is
  'Personagem que o dono montou para o companheiro (ADR-092); nulo = o boneco padrão dele.';

-- p_companion_id nulo = o personagem do próprio usuário; p_look nulo = voltar ao padrão.
create function public.set_character(p_companion_id uuid default null, p_look jsonb default null)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := private.require_uid();
begin
  if not private.character_look_ok(p_look) then
    raise exception 'personagem inválido' using errcode = '22023';
  end if;
  if p_companion_id is null then
    update public.user_settings set character_look = p_look where user_id = v_uid;
  else
    update public.companions set character_look = p_look
    where id = p_companion_id and user_id = v_uid and deleted_at is null;
  end if;
  if not found then
    raise exception 'personagem não encontrado' using errcode = 'P0002';
  end if;
end;
$$;

revoke all on function private.character_look_ok(jsonb) from public;
grant execute on function private.character_look_ok(jsonb) to authenticated, service_role;
revoke all on function public.set_character(uuid, jsonb) from public, anon;
grant execute on function public.set_character(uuid, jsonb) to authenticated, service_role;

-- A lista do Salão ganha a aparência (o resto é igual à da 14.4C).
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
  character_look jsonb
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
         c.character_look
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
