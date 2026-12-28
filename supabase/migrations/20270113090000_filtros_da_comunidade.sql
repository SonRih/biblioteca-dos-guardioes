-- ADR-115 — Filtros da Comunidade: tipo de atividade; capturas e análises por pessoa, jogo e nota.
-- As mesmas leituras da ADR-111, com parâmetros opcionais: sem eles, nada muda. Continua tudo sob a RLS.

drop function public.feed(text, timestamptz, uuid, integer);
drop function public.community_captures(text, timestamptz, uuid, integer);
drop function public.community_reviews(text, timestamptz, uuid, integer);

create function public.feed(
  p_scope text default 'ALL',
  p_before timestamptz default null,
  p_before_id uuid default null,
  p_limit integer default 20,
  p_types text[] default null
)
returns table (
  activity_id uuid,
  occurred_at timestamptz,
  type public.activity_type,
  user_id uuid,
  username text,
  display_name text,
  avatar_path text,
  game_id uuid,
  game_title text,
  cover_url text,
  banner_url text,
  platform_name text,
  completion_mode public.play_mode,
  completion_kind public.completion_kind,
  ordinal integer,
  rating numeric,
  duration_seconds integer,
  tier public.achievement_tier,
  achievement_name text,
  achievement_icon text,
  level integer,
  achievement_count integer,
  achievement_names text[],
  post_id uuid,
  body text,
  image_path text,
  image_caption text,
  -- Só nas suas: `false` quando a privacidade esconde dos amigos (na publicação, o jogo ou a foto).
  friends_see boolean,
  reaction_count integer,
  comment_count integer,
  i_reacted boolean,
  last_comment jsonb
)
language sql
stable
security invoker
set search_path = ''
as $$
  select a.id, a.occurred_at, a.type, a.user_id, p.username::text, p.display_name, p.avatar_path,
         g.id, g.title, g.cover_url, g.banner_url, pl.name, c.mode, c.kind,
         (a.payload ->> 'ordinal')::integer, c.rating::numeric, c.duration_seconds,
         pa.tier, pf.name, pf.icon,
         (a.payload ->> 'level')::integer,
         ach.total, ach.names,
         po.id,
         coalesce(po.body, pg_catalog.concat_ws(E'\n', m.title, m.body)),
         k.storage_path, k.caption,
         case when a.user_id = (select auth.uid()) then
           case
             when a.type in ('PLATFORM_ACHIEVEMENT', 'LEVEL_UP') then s.achievements_visibility <> 'PRIVATE'
             when a.type = 'POST' and po.user_game_id is null then true
             else private.effective_visibility(
               s.library_visibility, ug.visibility,
               coalesce(c.visibility, 'PUBLIC'), coalesce(m.visibility, 'PUBLIC'), coalesce(k.visibility, 'PUBLIC')
             ) <> 'PRIVATE'
           end
         end,
         (select count(*)::integer from public.reactions r where r.activity_id = a.id),
         (select count(*)::integer from public.comments x where x.activity_id = a.id),
         exists (select 1 from public.reactions r where r.activity_id = a.id and r.user_id = (select auth.uid())),
         (select pg_catalog.jsonb_build_object(
                   'body', x.body, 'created_at', x.created_at, 'user_id', q.id, 'username', q.username,
                   'display_name', q.display_name, 'avatar_path', q.avatar_path)
          from public.comments x join public.profiles q on q.id = x.author_id
          where x.activity_id = a.id order by x.created_at desc, x.id desc limit 1)
  from public.activities a
  join public.profiles p on p.id = a.user_id
  left join public.user_settings s on s.user_id = a.user_id
  left join public.posts po on a.source_type = 'post' and po.id = a.source_id
  left join public.user_games ug on ug.id = coalesce(po.user_game_id, a.user_game_id) and ug.deleted_at is null
  left join public.games g on g.id = case when a.source_type = 'post' then ug.game_id
                                          else (a.payload ->> 'game_id')::uuid end
  left join public.game_completions c on a.source_type = 'completion' and c.id = a.source_id
  left join public.game_moments m on a.source_type = 'moment' and m.id = a.source_id
  left join public.captures k on k.deleted_at is null
    and k.id = case a.source_type when 'capture' then a.source_id when 'post' then po.capture_id end
  left join public.platforms pl on pl.id = c.platform_id
  left join public.user_platform_achievements pa on a.source_type = 'platform_achievement' and pa.id = a.source_id
  left join public.platform_achievements pf on pf.id = pa.achievement_id
  left join lateral (
    select count(*)::integer as total,
           (pg_catalog.array_agg(x.custom_name order by x.created_at)
              filter (where x.custom_name is not null))[1:6] as names
    from public.user_game_achievements x
    where x.user_game_id = a.source_id and x.deleted_at is null
      and coalesce(case when x.date_precision = 'DAY' then x.unlocked_on end,
                   private.local_date(x.user_id, x.created_at))::text = a.aggregate_key
  ) ach on a.type = 'GAME_ACHIEVEMENTS_DAILY'
  where (
      (p_scope in ('ALL', 'ME') and a.user_id = (select auth.uid()))
      or (p_scope in ('ALL', 'FRIENDS') and a.user_id <> (select auth.uid())
          and private.are_friends((select auth.uid()), a.user_id))
    )
    and (p_types is null or a.type::text = any (p_types))
    and (p_before is null or (a.occurred_at, a.id) < (p_before, coalesce(p_before_id, 'ffffffff-ffff-ffff-ffff-ffffffffffff'::uuid)))
  order by a.occurred_at desc, a.id desc
  limit least(greatest(coalesce(p_limit, 20), 1), 50);
$$;

create function public.community_captures(
  p_scope text default 'ALL', p_before timestamptz default null, p_before_id uuid default null,
  p_limit integer default 24, p_user uuid default null, p_query text default null
)
returns table (
  capture_id uuid, created_at timestamptz, user_id uuid, username text, display_name text, avatar_path text,
  game_title text, caption text, storage_path text, thumb_path text
)
language sql
stable
security invoker
set search_path = ''
as $$
  select k.id, k.created_at, p.id, p.username::text, p.display_name, p.avatar_path,
         g.title, k.caption, k.storage_path, case when k.has_thumbnail then k.thumb_path end
  from public.captures k
  join public.profiles p on p.id = k.user_id
  join public.user_games ug on ug.id = k.user_game_id and ug.deleted_at is null
  join public.games g on g.id = ug.game_id
  where k.deleted_at is null
    and ((p_scope in ('ALL', 'ME') and k.user_id = (select auth.uid()))
      or (p_scope in ('ALL', 'FRIENDS') and k.user_id <> (select auth.uid())
          and private.are_friends((select auth.uid()), k.user_id)))
    and (p_user is null or k.user_id = p_user)
    and (p_query is null or pg_catalog.strpos(pg_catalog.lower(g.title), pg_catalog.lower(p_query)) > 0)
    and (p_before is null or (k.created_at, k.id) < (p_before, coalesce(p_before_id, 'ffffffff-ffff-ffff-ffff-ffffffffffff'::uuid)))
  order by k.created_at desc, k.id desc
  limit least(greatest(coalesce(p_limit, 24), 1), 60);
$$;

create function public.community_reviews(
  p_scope text default 'ALL', p_before timestamptz default null, p_before_id uuid default null,
  p_limit integer default 12, p_user uuid default null, p_query text default null,
  p_min_rating numeric default null
)
returns table (
  user_game_id uuid, updated_at timestamptz, user_id uuid, username text, display_name text, avatar_path text,
  game_title text, cover_url text, banner_url text, rating numeric, masterpiece boolean, review text,
  completion_count integer, playtime_seconds bigint
)
language sql
stable
security invoker
set search_path = ''
as $$
  with page as (
    select ug.* from public.user_games ug
    where ug.deleted_at is null and pg_catalog.btrim(coalesce(ug.review, '')) <> ''
      and ((p_scope in ('ALL', 'ME') and ug.user_id = (select auth.uid()))
        or (p_scope in ('ALL', 'FRIENDS') and ug.user_id <> (select auth.uid())
            and private.are_friends((select auth.uid()), ug.user_id)))
      and (p_user is null or ug.user_id = p_user)
      and (p_min_rating is null or ug.rating >= p_min_rating)
      and (p_query is null or exists (
        select 1 from public.games q
        where q.id = ug.game_id and pg_catalog.strpos(pg_catalog.lower(q.title), pg_catalog.lower(p_query)) > 0))
      and (p_before is null or (ug.updated_at, ug.id) < (p_before, coalesce(p_before_id, 'ffffffff-ffff-ffff-ffff-ffffffffffff'::uuid)))
    order by ug.updated_at desc, ug.id desc
    limit least(greatest(coalesce(p_limit, 12), 1), 50)
  )
  select ug.id, ug.updated_at, p.id, p.username::text, p.display_name, p.avatar_path,
         g.title, g.cover_url, g.banner_url, ug.rating::numeric, ug.masterpiece, ug.review,
         (select count(*)::integer from public.game_completions c where c.user_game_id = ug.id and c.deleted_at is null),
         coalesce((select sum(b.total_seconds) filter (where b.included)
                   from public.playtime_breakdown(array(select ug.id)) b), 0)::bigint
  from page ug
  join public.profiles p on p.id = ug.user_id
  join public.games g on g.id = ug.game_id
  order by ug.updated_at desc, ug.id desc;
$$;

revoke all on function
  public.feed(text, timestamptz, uuid, integer, text[]),
  public.community_captures(text, timestamptz, uuid, integer, uuid, text),
  public.community_reviews(text, timestamptz, uuid, integer, uuid, text, numeric)
from public, anon;
grant execute on function
  public.feed(text, timestamptz, uuid, integer, text[]),
  public.community_captures(text, timestamptz, uuid, integer, uuid, text),
  public.community_reviews(text, timestamptz, uuid, integer, uuid, text, numeric)
to authenticated;
