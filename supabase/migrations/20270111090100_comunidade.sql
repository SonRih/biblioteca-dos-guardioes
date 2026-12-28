-- ADR-111 — Comunidade: o Feed ganha publicações, imagem, avaliação e o último comentário no próprio
-- cartão, e as galerias de capturas e de análises de quem você acompanha.
--
-- Nada muda na privacidade (ADR-018, ADR-057): tudo é lido sob a RLS de quem pede. A publicação é do
-- círculo do feed (você e seus amigos); o jogo e a captura ligados a ela seguem a privacidade deles, e
-- quem não pode vê-los recebe só o texto. As galerias leem as fontes direto, sem criar atividade
-- retroativa. Social não gera XP. Escrita só por RPC.

-- ---------------------------------------------------------------------------
-- 1. Publicações
-- ---------------------------------------------------------------------------

create table public.posts (
  id uuid primary key,
  user_id uuid not null references public.profiles (id) on delete cascade,
  -- Jogo ou captura apagados de vez: a publicação continua, sem eles.
  user_game_id uuid references public.user_games (id) on delete set null,
  capture_id uuid references public.captures (id) on delete set null,
  body text not null,
  created_at timestamptz not null default now(),
  constraint posts_id_v7 check (private.uuid_is_v7(id)),
  -- Texto puro (doc 05, XSS), como nos comentários.
  constraint posts_body check (
    char_length(body) between 1 and 1000 and body = btrim(body) and body !~ '[\x00-\x09\x0b-\x1f\x7f]'
  )
);
comment on table public.posts is
  'Publicações da Comunidade (ADR-111). Vistas pelo autor e pelos amigos; jogo e captura seguem a própria privacidade.';
create index posts_user_idx on public.posts (user_id, created_at desc);
create index posts_user_game_idx on public.posts (user_game_id);
create index posts_capture_idx on public.posts (capture_id);

alter table public.posts enable row level security;
revoke all on table public.posts from anon, authenticated;
grant select on table public.posts to authenticated;

create policy posts_select on public.posts
  for select to authenticated
  using (user_id = (select auth.uid()) or private.can_view(user_id, 'FRIENDS', (select auth.uid())));

insert into private.personal_data_registry (table_name, owner_column, in_export, deletion) values
  ('posts', 'user_id', true, 'CASCADE de profiles; a atividade, as curtidas e os comentários nela saem junto');

alter table public.activities drop constraint activities_source_type;
alter table public.activities add constraint activities_source_type check (
  source_type in ('completion', 'platform_achievement', 'level_up', 'game_achievements',
                  'status_event', 'user_game', 'moment', 'capture', 'post')
);

create trigger posts_activity_cleanup after delete on public.posts
  for each row execute function private.tg_activity_source_deleted('post');

alter table private.social_rate_events drop constraint social_rate_events_action;
alter table private.social_rate_events add constraint social_rate_events_action
  check (action in ('friend_request', 'participant_invite', 'reaction', 'comment', 'post'));

-- Publicações sempre ligadas: quem escreve já escolheu publicar (não há o que ligar ou desligar).
create or replace function private.feed_enabled(p_user_id uuid, p_type public.activity_type)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select p_type = 'POST' or coalesce(
    (select case p_type
        when 'COMPLETION' then f.completion
        when 'REPLAY_COMPLETION' then f.replay_completion
        when 'PLATFORM_ACHIEVEMENT' then f.platform_achievement
        when 'LEVEL_UP' then f.level_up
        when 'GAME_ACHIEVEMENTS_DAILY' then f.game_achievements_daily
        when 'GAME_STARTED' then f.game_started
        when 'GAME_ADDED' then f.game_added
        when 'MOMENT' then f.moment
        when 'CAPTURE' then f.capture
      end
     from public.feed_preferences f where f.user_id = p_user_id),
    p_type in ('COMPLETION', 'REPLAY_COMPLETION', 'PLATFORM_ACHIEVEMENT', 'LEVEL_UP', 'GAME_ACHIEVEMENTS_DAILY')
  );
$$;

create or replace function public.my_feed_preferences()
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select pg_catalog.jsonb_build_object(
    'types', (
      select pg_catalog.jsonb_object_agg(t::text, private.feed_enabled(private.require_uid(), t))
      from pg_catalog.unnest(enum_range(null::public.activity_type)) as t
      where t <> 'POST'
    ),
    'confirmed', exists (
      select 1 from public.feed_preferences f
      where f.user_id = private.require_uid() and f.confirmed_at is not null
    )
  );
$$;

create or replace function private.activity_visible(a public.activities)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select private.feed_enabled(a.user_id, a.type) and case a.source_type
    when 'post' then exists (
      select 1 from public.posts p
      where p.id = a.source_id and private.can_view(p.user_id, 'FRIENDS', (select auth.uid())))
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
      exists (select 1 from public.user_level_ups u where u.user_id = a.user_id)
      and private.can_view(a.user_id, private.achievements_visibility(a.user_id), (select auth.uid()))
    else false
  end;
$$;

-- Publica (idempotente por `p_id`). Captura "Só eu" escolhida aqui passa para "Amigos": publicar a
-- imagem é o ato explícito de mostrá-la, e a tela avisa antes. Jogo e biblioteca não são alterados.
create function public.create_post(
  p_id uuid,
  p_body text,
  p_user_game_id uuid default null,
  p_capture_id uuid default null
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := private.require_uid();
  v_body text := pg_catalog.btrim(coalesce(p_body, ''), E' \n');
  v_user_game_id uuid := p_user_game_id;
begin
  if pg_catalog.char_length(v_body) not between 1 and 1000 or v_body ~ '[\x00-\x09\x0b-\x1f\x7f]' then
    raise exception 'publicação inválida (1 a 1000 caracteres, texto puro)' using errcode = '22023';
  end if;
  if exists (select 1 from public.posts p where p.id = p_id and p.user_id = v_uid) then
    return p_id;
  end if;
  if p_capture_id is not null then
    select c.user_game_id into v_user_game_id from public.captures c
    where c.id = p_capture_id and c.user_id = v_uid and c.deleted_at is null
      and (p_user_game_id is null or c.user_game_id = p_user_game_id);
    if not found then
      raise exception 'captura não encontrada' using errcode = 'P0002';
    end if;
  end if;
  if v_user_game_id is not null and not exists (
    select 1 from public.user_games ug
    where ug.id = v_user_game_id and ug.user_id = v_uid and ug.deleted_at is null)
  then
    raise exception 'jogo não encontrado' using errcode = 'P0002';
  end if;
  perform private.consume_social_quota(v_uid, 'post', 30, 86400);
  update public.captures set visibility = 'FRIENDS'
  where id = p_capture_id and visibility = 'PRIVATE';
  insert into public.posts (id, user_id, user_game_id, capture_id, body)
  values (p_id, v_uid, v_user_game_id, p_capture_id, v_body);
  perform private.emit_activity(v_uid, 'POST', null, 'post', p_id, null, '{}'::jsonb);
  return p_id;
end;
$$;

create function public.delete_post(p_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  delete from public.posts p where p.id = p_id and p.user_id = private.require_uid();
  if not found then
    raise exception 'publicação não encontrada' using errcode = 'P0002';
  end if;
end;
$$;

-- ---------------------------------------------------------------------------
-- 2. Feed com o que o cartão precisa mostrar
-- ---------------------------------------------------------------------------

drop function public.feed(text, timestamptz, uuid, integer);
create function public.feed(
  p_scope text default 'ALL',
  p_before timestamptz default null,
  p_before_id uuid default null,
  p_limit integer default 20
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
    and (p_before is null or (a.occurred_at, a.id) < (p_before, coalesce(p_before_id, 'ffffffff-ffff-ffff-ffff-ffffffffffff'::uuid)))
  order by a.occurred_at desc, a.id desc
  limit least(greatest(coalesce(p_limit, 20), 1), 50);
$$;

-- ---------------------------------------------------------------------------
-- 3. Galerias: capturas e análises suas e dos amigos (o que cada um já deixa ver)
-- ---------------------------------------------------------------------------

create function public.community_captures(
  p_scope text default 'ALL', p_before timestamptz default null, p_before_id uuid default null,
  p_limit integer default 24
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
    and (p_before is null or (k.created_at, k.id) < (p_before, coalesce(p_before_id, 'ffffffff-ffff-ffff-ffff-ffffffffffff'::uuid)))
  order by k.created_at desc, k.id desc
  limit least(greatest(coalesce(p_limit, 24), 1), 60);
$$;

create function public.community_reviews(
  p_scope text default 'ALL', p_before timestamptz default null, p_before_id uuid default null,
  p_limit integer default 12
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

-- O que os amigos estão jogando agora (só o que a biblioteca deles mostra).
create function public.friends_playing()
returns table (
  user_id uuid, username text, display_name text, avatar_path text, game_title text, cover_url text, since timestamptz
)
language sql
stable
security invoker
set search_path = ''
as $$
  select p.id, p.username::text, p.display_name, p.avatar_path, g.title, g.cover_url, x.status_changed_at
  from (
    select distinct on (ug.user_id) ug.user_id, ug.game_id, ug.status_changed_at
    from public.user_games ug
    where ug.status = 'PLAYING' and ug.deleted_at is null and ug.user_id <> (select auth.uid())
      and private.are_friends((select auth.uid()), ug.user_id)
    order by ug.user_id, (ug.featured_slot = 1) desc nulls last, ug.status_changed_at desc
  ) x
  join public.profiles p on p.id = x.user_id
  join public.games g on g.id = x.game_id
  order by x.status_changed_at desc
  limit 12;
$$;

-- ---------------------------------------------------------------------------
-- 4. Grants
-- ---------------------------------------------------------------------------

revoke all on function
  public.create_post(uuid, text, uuid, uuid), public.delete_post(uuid),
  public.feed(text, timestamptz, uuid, integer),
  public.community_captures(text, timestamptz, uuid, integer),
  public.community_reviews(text, timestamptz, uuid, integer),
  public.friends_playing()
from public, anon;
grant execute on function
  public.create_post(uuid, text, uuid, uuid), public.delete_post(uuid),
  public.feed(text, timestamptz, uuid, integer),
  public.community_captures(text, timestamptz, uuid, integer),
  public.community_reviews(text, timestamptz, uuid, integer),
  public.friends_playing()
to authenticated;
