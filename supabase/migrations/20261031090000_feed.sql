-- Fase 9C — Feed, reações e comentários (ADR-035, ADR-057; doc 04 §11, doc 10).
--
-- Atividades nascem de eventos reais da jornada, por triggers nas fontes, com
-- idempotência por fonte. A visibilidade NÃO é copiada: é calculada na leitura,
-- pela RLS, a partir da fonte (mais restritiva da cadeia). Rebaixar qualquer elo,
-- mandar a fonte para a lixeira ou desligar o tipo esconde a atividade; restaurar
-- ou religar mostra de novo. Sem atividades retroativas: o feed começa aqui.
-- Social não gera XP. Escrita só por RPC.

-- ---------------------------------------------------------------------------
-- 1. Tipos e tabelas
-- ---------------------------------------------------------------------------

create type public.activity_type as enum (
  'COMPLETION', 'REPLAY_COMPLETION', 'PLATFORM_ACHIEVEMENT', 'LEVEL_UP', 'GAME_ACHIEVEMENTS_DAILY',
  'GAME_STARTED', 'GAME_ADDED', 'MOMENT', 'CAPTURE'
);

-- Preferências do feed (ADR-035). Sem linha = padrões da ADR. `confirmed_at` marca
-- que o usuário passou pela etapa de feed (onboarding ou aviso no Início).
create table public.feed_preferences (
  user_id uuid primary key references public.profiles (id) on delete cascade,
  completion boolean not null default true,
  replay_completion boolean not null default true,
  platform_achievement boolean not null default true,
  level_up boolean not null default true,
  game_achievements_daily boolean not null default true,
  game_started boolean not null default false,
  game_added boolean not null default false,
  moment boolean not null default false,
  capture boolean not null default false,
  confirmed_at timestamptz,
  -- Última vez que viu reações e comentários novos (contador do menu, sem tempo real).
  news_seen_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create trigger feed_preferences_touch_timestamps before insert or update on public.feed_preferences
  for each row execute function private.tg_touch_timestamps();

alter table public.feed_preferences enable row level security;
revoke all on table public.feed_preferences from anon, authenticated;

create table public.activities (
  id uuid primary key default private.uuid_generate_v7(),
  user_id uuid not null references public.profiles (id) on delete cascade,
  type public.activity_type not null,
  user_game_id uuid references public.user_games (id) on delete cascade,
  source_type text not null,
  source_id uuid not null,
  -- GAME_ACHIEVEMENTS_DAILY: dia local (AAAA-MM-DD); source_id é o user_game.
  aggregate_key text,
  -- Só ids e contagens (ADR-035 §6): nunca observações, notas privadas, preços ou compras.
  payload jsonb not null default '{}'::jsonb,
  occurred_at timestamptz not null default now(),
  created_at timestamptz not null default now(),
  constraint activities_id_v7 check (private.uuid_is_v7(id)),
  constraint activities_source_type check (
    source_type in ('completion', 'platform_achievement', 'level_up', 'game_achievements',
                    'status_event', 'user_game', 'moment', 'capture')
  ),
  constraint activities_payload_object check (jsonb_typeof(payload) = 'object'),
  constraint activities_aggregate_key check (aggregate_key is null or aggregate_key ~ '^\d{4}-\d{2}-\d{2}$')
);

comment on table public.activities is
  'Atividades do feed (ADR-035, ADR-057). Sem coluna de visibilidade: calculada na leitura pela RLS a partir da fonte.';

create unique index activities_source_key
  on public.activities (user_id, type, source_id, (coalesce(aggregate_key, '')));
create index activities_user_occurred_idx on public.activities (user_id, occurred_at desc, id desc);
create index activities_source_idx on public.activities (source_type, source_id);
create index activities_user_game_idx on public.activities (user_game_id);

alter table public.activities enable row level security;

create table public.reactions (
  activity_id uuid not null references public.activities (id) on delete cascade,
  user_id uuid not null references public.profiles (id) on delete cascade,
  kind text not null default 'LIKE',
  created_at timestamptz not null default now(),
  primary key (activity_id, user_id),
  constraint reactions_kind check (kind = 'LIKE')
);
create index reactions_user_idx on public.reactions (user_id);

alter table public.reactions enable row level security;

create table public.comments (
  id uuid primary key default private.uuid_generate_v7(),
  activity_id uuid not null references public.activities (id) on delete cascade,
  author_id uuid not null references public.profiles (id) on delete cascade,
  body text not null,
  created_at timestamptz not null default now(),
  constraint comments_id_v7 check (private.uuid_is_v7(id)),
  -- Texto puro (doc 05, XSS): sem caracteres de controle, exceto quebra de linha.
  constraint comments_body check (
    char_length(body) between 1 and 1000 and body = btrim(body) and body !~ '[\x00-\x09\x0b-\x1f\x7f]'
  )
);
create index comments_activity_idx on public.comments (activity_id, created_at);
create index comments_author_idx on public.comments (author_id);

alter table public.comments enable row level security;

-- ---------------------------------------------------------------------------
-- 2. Preferências e dia local
-- ---------------------------------------------------------------------------

create function private.feed_enabled(p_user_id uuid, p_type public.activity_type)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce(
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

-- Data local do usuário (fuso das configurações) de um instante.
create function private.local_date(p_user_id uuid, p_at timestamptz)
returns date
language sql
stable
security definer
set search_path = ''
as $$
  select (p_at at time zone coalesce(
    (select s.timezone from public.user_settings s where s.user_id = p_user_id), 'UTC'))::date;
$$;

-- Antienchente: um fato com data só gera atividade se for recente (até 30 dias atrás).
-- Lançar um jogo antigo à mão não vira publicação para os amigos.
create function private.is_recent_fact(p_user_id uuid, p_day date)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select p_day is not null
    and p_day >= private.local_date(p_user_id, pg_catalog.now()) - 30
    and p_day <= private.local_date(p_user_id, pg_catalog.now()) + 1;
$$;

-- ---------------------------------------------------------------------------
-- 3. Geração: triggers nas fontes (idempotentes; só fonte manual; sem retroativo)
-- ---------------------------------------------------------------------------

create function private.emit_activity(
  p_user_id uuid,
  p_type public.activity_type,
  p_user_game_id uuid,
  p_source_type text,
  p_source_id uuid,
  p_aggregate_key text,
  p_payload jsonb
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  -- Tipo desligado: nada é gerado (e o que já existe fica escondido na leitura).
  if not private.feed_enabled(p_user_id, p_type) then
    return;
  end if;
  insert into public.activities (user_id, type, user_game_id, source_type, source_id, aggregate_key, payload)
  values (p_user_id, p_type, p_user_game_id, p_source_type, p_source_id, p_aggregate_key, p_payload)
  on conflict (user_id, type, source_id, (coalesce(aggregate_key, ''))) do nothing;
end;
$$;

create function private.tg_activity_completion()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_game_id uuid;
  v_ordinal integer;
begin
  if new.origin <> 'MANUAL' or not private.is_recent_fact(new.user_id, new.completed_on) then
    return new;
  end if;
  select ug.game_id into v_game_id from public.user_games ug where ug.id = new.user_game_id;
  select count(*)::integer into v_ordinal from public.game_completions c
  where c.user_game_id = new.user_game_id and c.deleted_at is null;
  perform private.emit_activity(
    new.user_id,
    case when v_ordinal > 1 then 'REPLAY_COMPLETION' else 'COMPLETION' end::public.activity_type,
    new.user_game_id, 'completion', new.id, null,
    pg_catalog.jsonb_build_object('game_id', v_game_id, 'ordinal', v_ordinal)
  );
  return new;
end;
$$;
create trigger game_completions_activity after insert on public.game_completions
  for each row execute function private.tg_activity_completion();

create function private.tg_activity_platform_achievement()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  -- Medalha liberada só por importação não vira atividade (nada em massa).
  if coalesce((new.evidence ->> 'value')::numeric, 0) - coalesce((new.evidence ->> 'imported')::numeric, 0)
     < coalesce((new.evidence ->> 'threshold')::numeric, 0) then
    return new;
  end if;
  perform private.emit_activity(
    new.user_id, 'PLATFORM_ACHIEVEMENT', null, 'platform_achievement', new.id, null,
    pg_catalog.jsonb_build_object('achievement_id', new.achievement_id, 'tier', new.tier)
  );
  return new;
end;
$$;
create trigger user_platform_achievements_activity after insert on public.user_platform_achievements
  for each row execute function private.tg_activity_platform_achievement();

create function private.tg_activity_level_up()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform private.emit_activity(
    new.user_id, 'LEVEL_UP', null, 'level_up', new.id, null,
    pg_catalog.jsonb_build_object('level', new.level)
  );
  return new;
end;
$$;
create trigger user_level_ups_activity after insert on public.user_level_ups
  for each row execute function private.tg_activity_level_up();

-- Conquistas do jogo: uma atividade por jogo e dia local (a contagem sai da fonte na leitura).
create function private.tg_activity_game_achievement()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_day date;
  v_game_id uuid;
begin
  if new.origin <> 'MANUAL' then
    return new;
  end if;
  v_day := coalesce(
    case when new.date_precision = 'DAY' then new.unlocked_on end,
    private.local_date(new.user_id, pg_catalog.now())
  );
  if not private.is_recent_fact(new.user_id, v_day) then
    return new;
  end if;
  select ug.game_id into v_game_id from public.user_games ug where ug.id = new.user_game_id;
  perform private.emit_activity(
    new.user_id, 'GAME_ACHIEVEMENTS_DAILY', new.user_game_id, 'game_achievements', new.user_game_id,
    v_day::text, pg_catalog.jsonb_build_object('game_id', v_game_id)
  );
  return new;
end;
$$;
create trigger user_game_achievements_activity after insert on public.user_game_achievements
  for each row execute function private.tg_activity_game_achievement();

create function private.tg_activity_moment()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_game_id uuid;
begin
  if new.origin <> 'MANUAL' then
    return new;
  end if;
  select ug.game_id into v_game_id from public.user_games ug where ug.id = new.user_game_id;
  perform private.emit_activity(
    new.user_id, 'MOMENT', new.user_game_id, 'moment', new.id, null,
    pg_catalog.jsonb_build_object('game_id', v_game_id)
  );
  return new;
end;
$$;
create trigger game_moments_activity after insert on public.game_moments
  for each row execute function private.tg_activity_moment();

create function private.tg_activity_capture()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_game_id uuid;
begin
  if new.origin <> 'MANUAL' then
    return new;
  end if;
  select ug.game_id into v_game_id from public.user_games ug where ug.id = new.user_game_id;
  perform private.emit_activity(
    new.user_id, 'CAPTURE', new.user_game_id, 'capture', new.id, null,
    pg_catalog.jsonb_build_object('game_id', v_game_id)
  );
  return new;
end;
$$;
create trigger captures_activity after insert on public.captures
  for each row execute function private.tg_activity_capture();

create function private.tg_activity_game_added()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if new.origin <> 'MANUAL' then
    return new;
  end if;
  perform private.emit_activity(
    new.user_id, 'GAME_ADDED', new.id, 'user_game', new.id, null,
    pg_catalog.jsonb_build_object('game_id', new.game_id)
  );
  return new;
end;
$$;
create trigger user_games_activity after insert on public.user_games
  for each row execute function private.tg_activity_game_added();

create function private.tg_activity_game_started()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_game_id uuid;
begin
  if new.origin <> 'MANUAL' or new.to_status <> 'PLAYING' or new.from_status = 'PLAYING' then
    return new;
  end if;
  select ug.game_id into v_game_id from public.user_games ug where ug.id = new.user_game_id;
  perform private.emit_activity(
    new.user_id, 'GAME_STARTED', new.user_game_id, 'status_event', new.id, null,
    pg_catalog.jsonb_build_object('game_id', v_game_id)
  );
  return new;
end;
$$;
create trigger user_game_status_events_activity after insert on public.user_game_status_events
  for each row execute function private.tg_activity_game_started();

-- Fonte apagada de vez (expurgo da lixeira): a atividade sai junto.
create function private.tg_activity_source_deleted()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  delete from public.activities a where a.source_type = tg_argv[0] and a.source_id = old.id;
  return old;
end;
$$;
create trigger game_completions_activity_cleanup after delete on public.game_completions
  for each row execute function private.tg_activity_source_deleted('completion');
create trigger game_moments_activity_cleanup after delete on public.game_moments
  for each row execute function private.tg_activity_source_deleted('moment');
create trigger captures_activity_cleanup after delete on public.captures
  for each row execute function private.tg_activity_source_deleted('capture');

-- ---------------------------------------------------------------------------
-- 4. Visibilidade na leitura (RLS): a mais restritiva da cadeia da fonte
-- ---------------------------------------------------------------------------

-- Quem consulta é auth.uid(). Dono vê as próprias (fonte viva e tipo ligado);
-- os outros, conforme a cadeia: item ∧ jogo ∧ biblioteca (fontes de jornada) ou a
-- seção de medalhas (medalha e nível). Fonte na lixeira ou apagada esconde.
create function private.activity_visible(a public.activities)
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
      exists (select 1 from public.user_level_ups u where u.id = a.source_id)
      and private.can_view(a.user_id, private.achievements_visibility(a.user_id), (select auth.uid()))
    else false
  end;
$$;

-- Só leitura (sob a RLS); escrita só pelas RPCs. Os privilégios padrão do Supabase dão tudo, então revoga antes.
revoke all on table public.activities, public.reactions, public.comments from anon, authenticated;
grant select on table public.activities, public.reactions, public.comments to authenticated;

create policy activities_select on public.activities
  for select to authenticated
  using (private.activity_visible(activities));

-- Reações e comentários: lidos pelo círculo do feed (dono e amigos que veem a atividade);
-- bloqueio esconde o outro.
create policy reactions_select on public.reactions
  for select to authenticated
  using (
    not private.is_blocked((select auth.uid()), user_id)
    and exists (
      select 1 from public.activities a
      where a.id = activity_id
        and (a.user_id = (select auth.uid()) or private.are_friends((select auth.uid()), a.user_id)))
  );
create policy comments_select on public.comments
  for select to authenticated
  using (
    not private.is_blocked((select auth.uid()), author_id)
    and exists (
      select 1 from public.activities a
      where a.id = activity_id
        and (a.user_id = (select auth.uid()) or private.are_friends((select auth.uid()), a.user_id)))
  );

-- ---------------------------------------------------------------------------
-- 5. Preferências (RPC)
-- ---------------------------------------------------------------------------

create function public.my_feed_preferences()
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
    ),
    'confirmed', exists (
      select 1 from public.feed_preferences f
      where f.user_id = private.require_uid() and f.confirmed_at is not null
    )
  );
$$;

-- Confirma ou desliga tipos (mapa tipo → boolean; os ausentes ficam como estão).
-- Vale para as próximas atividades; as existentes de um tipo desligado ficam escondidas.
create function public.set_feed_preferences(p_types jsonb)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := private.require_uid();
  v_key text;
  v_value jsonb;
begin
  if p_types is null or pg_catalog.jsonb_typeof(p_types) <> 'object' then
    raise exception 'preferências inválidas' using errcode = '22023';
  end if;
  insert into public.feed_preferences (user_id) values (v_uid) on conflict (user_id) do nothing;
  for v_key, v_value in select * from pg_catalog.jsonb_each(p_types) loop
    if pg_catalog.jsonb_typeof(v_value) <> 'boolean' then
      raise exception 'valor inválido para %', v_key using errcode = '22023';
    end if;
    -- A conversão para o enum recusa tipos desconhecidos antes de montar o SQL.
    execute pg_catalog.format(
      'update public.feed_preferences set %I = $1 where user_id = $2',
      pg_catalog.lower(v_key::public.activity_type::text)
    ) using (v_value #>> '{}')::boolean, v_uid;
  end loop;
  update public.feed_preferences set confirmed_at = coalesce(confirmed_at, pg_catalog.now()) where user_id = v_uid;
  return public.my_feed_preferences();
end;
$$;

-- ---------------------------------------------------------------------------
-- 6. Feed (leitura sob a RLS de quem pede)
-- ---------------------------------------------------------------------------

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
  platform_name text,
  completion_mode public.play_mode,
  completion_kind public.completion_kind,
  ordinal integer,
  tier public.achievement_tier,
  achievement_name text,
  achievement_icon text,
  level integer,
  achievement_count integer,
  reaction_count integer,
  comment_count integer,
  i_reacted boolean
)
language sql
stable
security invoker
set search_path = ''
as $$
  select a.id, a.occurred_at, a.type, a.user_id, p.username::text, p.display_name, p.avatar_path,
         g.id, g.title, g.cover_url, pl.name, c.mode, c.kind,
         (a.payload ->> 'ordinal')::integer,
         pa.tier, pf.name, pf.icon,
         (a.payload ->> 'level')::integer,
         case when a.type = 'GAME_ACHIEVEMENTS_DAILY' then (
           select count(*)::integer from public.user_game_achievements x
           where x.user_game_id = a.source_id and x.deleted_at is null
             and coalesce(case when x.date_precision = 'DAY' then x.unlocked_on end,
                          private.local_date(x.user_id, x.created_at))::text = a.aggregate_key) end,
         (select count(*)::integer from public.reactions r where r.activity_id = a.id),
         (select count(*)::integer from public.comments m where m.activity_id = a.id),
         exists (select 1 from public.reactions r where r.activity_id = a.id and r.user_id = (select auth.uid()))
  from public.activities a
  join public.profiles p on p.id = a.user_id
  left join public.games g on g.id = (a.payload ->> 'game_id')::uuid
  left join public.game_completions c on a.source_type = 'completion' and c.id = a.source_id
  left join public.platforms pl on pl.id = c.platform_id
  left join public.user_platform_achievements pa on a.source_type = 'platform_achievement' and pa.id = a.source_id
  left join public.platform_achievements pf on pf.id = pa.achievement_id
  where (
      (p_scope in ('ALL', 'ME') and a.user_id = (select auth.uid()))
      or (p_scope in ('ALL', 'FRIENDS') and a.user_id <> (select auth.uid())
          and private.are_friends((select auth.uid()), a.user_id))
    )
    and (p_before is null or (a.occurred_at, a.id) < (p_before, coalesce(p_before_id, 'ffffffff-ffff-ffff-ffff-ffffffffffff'::uuid)))
  order by a.occurred_at desc, a.id desc
  limit least(greatest(coalesce(p_limit, 20), 1), 50);
$$;

-- Comentários de uma atividade que quem pede pode ver, do mais antigo ao mais novo.
create function public.activity_comments(p_activity_id uuid)
returns table (
  comment_id uuid, created_at timestamptz, body text,
  author_id uuid, username text, display_name text, avatar_path text, can_delete boolean
)
language sql
stable
security invoker
set search_path = ''
as $$
  select m.id, m.created_at, m.body, p.id, p.username::text, p.display_name, p.avatar_path,
         (m.author_id = (select auth.uid()) or a.user_id = (select auth.uid()))
  from public.comments m
  join public.activities a on a.id = m.activity_id
  join public.profiles p on p.id = m.author_id
  where m.activity_id = p_activity_id
  order by m.created_at, m.id
  limit 200;
$$;

-- ---------------------------------------------------------------------------
-- 7. Interações (RPC): só quem vê a atividade, sem bloqueio, com limite diário
-- ---------------------------------------------------------------------------

-- Atividade que o usuário pode ver e com quem não há bloqueio; senão, "não encontrada"
-- (nunca revela o motivo). Curtir e comentar são do círculo do feed: amigos e você.
create function private.interactable_activity(p_activity_id uuid, p_uid uuid)
returns public.activities
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_activity public.activities;
begin
  select * into v_activity from public.activities a where a.id = p_activity_id;
  if not found
    or not private.activity_visible(v_activity)
    or (v_activity.user_id <> p_uid and (
          private.is_blocked(p_uid, v_activity.user_id)
          or not private.are_friends(p_uid, v_activity.user_id)))
  then
    raise exception 'atividade não encontrada' using errcode = 'P0002';
  end if;
  return v_activity;
end;
$$;

-- Curte (p_on) ou desfaz a curtida. Devolve o total de curtidas.
create function public.react_activity(p_activity_id uuid, p_on boolean)
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := private.require_uid();
begin
  perform private.interactable_activity(p_activity_id, v_uid);
  if p_on then
    if not exists (select 1 from public.reactions r where r.activity_id = p_activity_id and r.user_id = v_uid) then
      perform private.consume_social_quota(v_uid, 'reaction', 200, 86400);
      insert into public.reactions (activity_id, user_id) values (p_activity_id, v_uid);
    end if;
  else
    delete from public.reactions r where r.activity_id = p_activity_id and r.user_id = v_uid;
  end if;
  return (select count(*)::integer from public.reactions r where r.activity_id = p_activity_id);
end;
$$;

create function public.add_comment(p_activity_id uuid, p_body text)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := private.require_uid();
  v_body text := pg_catalog.btrim(coalesce(p_body, ''));
  v_id uuid;
begin
  if pg_catalog.char_length(v_body) not between 1 and 1000 or v_body ~ '[\x00-\x09\x0b-\x1f\x7f]' then
    raise exception 'comentário inválido (1 a 1000 caracteres, texto puro)' using errcode = '22023';
  end if;
  perform private.interactable_activity(p_activity_id, v_uid);
  perform private.consume_social_quota(v_uid, 'comment', 60, 86400);
  insert into public.comments (activity_id, author_id, body) values (p_activity_id, v_uid, v_body)
  returning id into v_id;
  return v_id;
end;
$$;

-- O autor apaga o próprio comentário; o dono da atividade apaga qualquer um nela.
create function public.delete_comment(p_comment_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := private.require_uid();
  v_deleted integer;
begin
  delete from public.comments m
  using public.activities a
  where m.id = p_comment_id and a.id = m.activity_id
    and (m.author_id = v_uid or a.user_id = v_uid);
  get diagnostics v_deleted = row_count;
  if v_deleted = 0 then
    raise exception 'comentário não encontrado' using errcode = 'P0002';
  end if;
end;
$$;

-- ---------------------------------------------------------------------------
-- 8. Contador de novidades (reações e comentários nas suas atividades)
-- ---------------------------------------------------------------------------

create function public.mark_feed_seen()
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := private.require_uid();
begin
  insert into public.feed_preferences (user_id, news_seen_at) values (v_uid, pg_catalog.now())
  on conflict (user_id) do update set news_seen_at = pg_catalog.now();
end;
$$;

create or replace function public.social_counters()
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select pg_catalog.jsonb_build_object(
    'pending_requests', (
      select count(*)::integer from public.friendships f
      where f.addressee_id = (select auth.uid()) and f.status = 'PENDING'
        and f.requested_at > pg_catalog.now() - private.friend_request_ttl()
    ),
    'pending_invites', (
      select count(*)::integer from public.completion_participants p
      join public.game_completions c on c.id = p.completion_id and c.deleted_at is null
      where p.participant_user_id = (select auth.uid()) and p.kind = 'USER'
        and p.deleted_at is null and p.invite_status = 'PENDING'
        and private.are_friends((select auth.uid()), p.user_id)
    ),
    'feed_news', (
      with seen as (
        select coalesce((select f.news_seen_at from public.feed_preferences f
                         where f.user_id = (select auth.uid())), '-infinity'::timestamptz) as at
      )
      select (
        select count(*) from public.reactions r
        join public.activities a on a.id = r.activity_id
        where a.user_id = (select auth.uid()) and r.user_id <> (select auth.uid())
          and r.created_at > (select at from seen)
          and not private.is_blocked((select auth.uid()), r.user_id)
          and private.activity_visible(a)
      ) + (
        select count(*) from public.comments m
        join public.activities a on a.id = m.activity_id
        where a.user_id = (select auth.uid()) and m.author_id <> (select auth.uid())
          and m.created_at > (select at from seen)
          and not private.is_blocked((select auth.uid()), m.author_id)
          and private.activity_visible(a)
      )
    )::integer
  );
$$;

-- ---------------------------------------------------------------------------
-- 9. Registro de dados pessoais, grants
-- ---------------------------------------------------------------------------

insert into private.personal_data_registry (table_name, owner_column, in_export, deletion) values
  ('feed_preferences', 'user_id', true, 'CASCADE de profiles'),
  ('activities', 'user_id', true, 'CASCADE de profiles e do jogo; some com a fonte apagada de vez; reações e comentários nela saem junto'),
  ('reactions', 'user_id', true, 'CASCADE de profiles (as curtidas de quem exclui a conta saem) e da atividade'),
  ('comments', 'author_id', true, 'CASCADE de profiles: os comentários de quem exclui a conta são apagados; e da atividade');

revoke execute on all functions in schema private from public;

grant execute on function
  private.activity_visible(public.activities),
  private.is_blocked(uuid, uuid),
  private.local_date(uuid, timestamptz)
to authenticated, service_role;

revoke all on function
  public.my_feed_preferences(),
  public.set_feed_preferences(jsonb),
  public.feed(text, timestamptz, uuid, integer),
  public.activity_comments(uuid),
  public.react_activity(uuid, boolean),
  public.add_comment(uuid, text),
  public.delete_comment(uuid),
  public.mark_feed_seen()
from public, anon;

grant execute on function
  public.my_feed_preferences(),
  public.set_feed_preferences(jsonb),
  public.feed(text, timestamptz, uuid, integer),
  public.activity_comments(uuid),
  public.react_activity(uuid, boolean),
  public.add_comment(uuid, text),
  public.delete_comment(uuid),
  public.mark_feed_seen()
to authenticated;
