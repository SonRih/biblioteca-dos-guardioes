-- Fase 14.2A — Salão dos Heróis: companheiros de jornada (ADR-071, doc 04, doc 18).
--
-- - companions [S]: pessoas com quem o dono joga, cadastradas uma vez. Privado do dono (RLS);
--   unicidade por usuário + nome normalizado; opcionalmente ligado a um amigo do site.
-- - completion_participants.companion_id: o participante por nome (GUEST) referencia o companheiro.
--   display_name continua como o texto "da época" (histórico).
-- - Um gatilho cria/reaproveita o companheiro quando entra um GUEST (save_completion, importação e
--   qualquer outro caminho passam a funcionar sem mudar); os GUEST existentes viram companheiros
--   por backfill idempotente, juntando grafias iguais sem diferenciar maiúsculas e acentos.
-- - RPCs: list_companions, companion_completions, save_companion, merge_companions,
--   link_companion, delete_companion. Companheiro só por nome nunca aparece para terceiros.
-- - stats_completions: "Com quem mais zerou" agrupa por companheiro (e soma o amigo ligado que
--   confirmou a participação); cada item traz companion_id para o app abrir o companheiro.

-- ---------------------------------------------------------------------------
-- 1. Nome normalizado (minúsculas, sem acento, espaços colapsados)
-- ---------------------------------------------------------------------------

create function private.companion_key(p_name text)
returns text
language sql
immutable
strict
parallel safe
set search_path = ''
as $$
  select pg_catalog.regexp_replace(
    pg_catalog.btrim(pg_catalog.lower(extensions.unaccent('extensions.unaccent'::regdictionary, p_name))),
    '\s+', ' ', 'g'
  );
$$;

grant execute on function private.companion_key(text) to authenticated, service_role;

-- ---------------------------------------------------------------------------
-- 2. companions [S]
-- ---------------------------------------------------------------------------

create table public.companions (
  id uuid primary key,
  user_id uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  name text not null,
  name_key text not null generated always as (private.companion_key(name)) stored,
  nickname text,
  note text,
  color text,
  icon text,
  -- Amigo do site (conta real). Se a amizade acabar, a ligação deixa de contar nas leituras.
  linked_user_id uuid references public.profiles (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  client_created_at timestamptz,
  row_version integer not null default 1,
  server_seq bigint not null default 0,
  deleted_at timestamptz,
  deleted_batch_id uuid,
  origin public.data_origin not null default 'MANUAL',
  constraint companions_id_v7 check (private.uuid_is_v7(id)),
  constraint companions_name_format check (
    char_length(name) between 1 and 80 and name = btrim(name) and name !~ '[[:cntrl:]]'
  ),
  constraint companions_nickname_length check (char_length(btrim(nickname)) between 1 and 40),
  constraint companions_note_length check (char_length(note) <= 280),
  constraint companions_color_format check (color ~ '^#[0-9a-fA-F]{6}$'),
  constraint companions_icon_length check (char_length(btrim(icon)) between 1 and 8),
  constraint companions_not_self check (linked_user_id is distinct from user_id),
  constraint companions_deleted_batch check (deleted_batch_id is null or deleted_at is not null)
);

comment on table public.companions is
  'Companheiros de jornada do usuário (ADR-071). Privados do dono; ligação opcional a um amigo do site.';

create unique index companions_user_name_key on public.companions (user_id, name_key)
  where deleted_at is null;
create index companions_user_server_seq_idx on public.companions (user_id, server_seq);
create index companions_linked_user_id_idx on public.companions (linked_user_id);

create trigger companions_sync before insert or update on public.companions
  for each row execute function private.tg_sync_columns();

alter table public.companions enable row level security;
revoke all on table public.companions from anon, authenticated;
-- Leitura direta só do dono; toda escrita passa pelas RPCs (regras de junção e de amizade).
grant select on table public.companions to authenticated;
grant select, insert, update, delete on table public.companions to service_role;

create policy companions_select_own on public.companions
  for select to authenticated using (user_id = (select auth.uid()));

-- ---------------------------------------------------------------------------
-- 3. Participante referencia o companheiro
-- ---------------------------------------------------------------------------

alter table public.completion_participants
  add column companion_id uuid references public.companions (id) on delete set null;

create index completion_participants_companion_id_idx on public.completion_participants (companion_id)
  where companion_id is not null;

-- Acha (ou cria) o companheiro pelo nome normalizado. Só para o dono informado.
create function private.ensure_companion(p_user_id uuid, p_name text, p_origin public.data_origin default 'MANUAL')
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_name text := pg_catalog.btrim(p_name);
  v_id uuid;
begin
  if v_name is null or v_name = '' then
    return null;
  end if;
  select c.id into v_id from public.companions c
  where c.user_id = p_user_id and c.name_key = private.companion_key(v_name) and c.deleted_at is null;
  if found then
    return v_id;
  end if;
  insert into public.companions (id, user_id, name, origin)
  values (private.uuid_generate_v7(), p_user_id, v_name, p_origin)
  on conflict (user_id, name_key) where deleted_at is null do nothing
  returning id into v_id;
  if v_id is null then
    select c.id into v_id from public.companions c
    where c.user_id = p_user_id and c.name_key = private.companion_key(v_name) and c.deleted_at is null;
  end if;
  return v_id;
end;
$$;

-- Todo GUEST novo aponta para um companheiro (criado na hora se for um nome novo).
create function private.tg_participants_companion()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if new.kind = 'GUEST' and new.companion_id is null and new.display_name is not null then
    new.companion_id := private.ensure_companion(new.user_id, new.display_name, new.origin);
  end if;
  return new;
end;
$$;

create trigger completion_participants_companion before insert on public.completion_participants
  for each row execute function private.tg_participants_companion();

-- Backfill idempotente: nomes iguais (sem maiúsculas e acentos) do mesmo usuário viram um só
-- companheiro, com a grafia mais usada.
insert into public.companions (id, user_id, name, origin)
select private.uuid_generate_v7(), s.user_id, s.name, 'MANUAL'
from (
  select distinct on (p.user_id, private.companion_key(p.display_name))
    p.user_id, p.display_name as name
  from public.completion_participants p
  where p.kind = 'GUEST' and p.display_name is not null
  group by p.user_id, private.companion_key(p.display_name), p.display_name
  order by p.user_id, private.companion_key(p.display_name), count(*) desc, p.display_name
) s
where not exists (
  select 1 from public.companions c
  where c.user_id = s.user_id and c.name_key = private.companion_key(s.name) and c.deleted_at is null
);

update public.completion_participants p
set companion_id = c.id
from public.companions c
where p.companion_id is null
  and p.kind = 'GUEST'
  and p.display_name is not null
  and c.user_id = p.user_id
  and c.deleted_at is null
  and c.name_key = private.companion_key(p.display_name);

-- ---------------------------------------------------------------------------
-- 4. RPCs
-- ---------------------------------------------------------------------------

-- Lista do Salão dos Heróis: quantas conclusões e quantos jogos com cada um.
create function public.list_companions()
returns table (
  id uuid,
  name text,
  nickname text,
  note text,
  color text,
  icon text,
  linked_user_id uuid,
  linked_username text,
  linked_display_name text,
  completions_count integer,
  games_count integer,
  last_completed_on date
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
  select c.id, c.name, c.nickname, c.note, c.color, c.icon,
         case when f.ok then c.linked_user_id end,
         case when f.ok then pr.username::text end,
         case when f.ok then pr.display_name end,
         coalesce(s.n, 0)::integer, coalesce(s.g, 0)::integer, s.last_on
  from public.companions c
  left join lateral (
    select c.linked_user_id is not null
           and private.are_friends(v_uid, c.linked_user_id)
           and not private.is_blocked(v_uid, c.linked_user_id) as ok
  ) f on true
  left join public.profiles pr on pr.id = c.linked_user_id and f.ok
  left join lateral (
    select count(distinct k.completion_id) as n, count(distinct k.user_game_id) as g,
           max(k.completed_on) as last_on
    from (
      select gc.id as completion_id, gc.user_game_id, gc.completed_on
      from public.completion_participants p
      join public.game_completions gc on gc.id = p.completion_id and gc.deleted_at is null
      where p.companion_id = c.id and p.deleted_at is null
      union
      select gc.id, gc.user_game_id, gc.completed_on
      from public.completion_participants p
      join public.game_completions gc on gc.id = p.completion_id and gc.deleted_at is null
      where f.ok and p.kind = 'USER' and p.participant_user_id = c.linked_user_id
        and p.invite_status = 'ACCEPTED' and p.deleted_at is null and p.user_id = v_uid
    ) k
  ) s on true
  where c.user_id = v_uid and c.deleted_at is null
  order by coalesce(s.n, 0) desc, c.name_key;
end;
$$;

-- Conclusões feitas com um companheiro (clicáveis no app).
create function public.companion_completions(p_companion_id uuid)
returns table (
  completion_id uuid,
  user_game_id uuid,
  game_id uuid,
  game_title text,
  cover_url text,
  completed_on date,
  date_precision public.date_precision,
  kind public.completion_kind,
  mode public.play_mode,
  rating numeric
)
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_uid uuid := private.require_uid();
  v_link uuid;
begin
  select c.linked_user_id into v_link from public.companions c
  where c.id = p_companion_id and c.user_id = v_uid and c.deleted_at is null;
  if not found then
    raise exception 'companheiro não encontrado' using errcode = 'P0002';
  end if;
  if v_link is not null and not (private.are_friends(v_uid, v_link) and not private.is_blocked(v_uid, v_link)) then
    v_link := null;
  end if;
  return query
  select gc.id, gc.user_game_id, g.id, g.title, g.cover_url, gc.completed_on, gc.date_precision,
         gc.kind, gc.mode, gc.rating
  from public.game_completions gc
  join public.user_games ug on ug.id = gc.user_game_id and ug.deleted_at is null
  join public.games g on g.id = ug.game_id
  where gc.user_id = v_uid and gc.deleted_at is null
    and exists (
      select 1 from public.completion_participants p
      where p.completion_id = gc.id and p.deleted_at is null
        and (p.companion_id = p_companion_id
             or (v_link is not null and p.kind = 'USER' and p.participant_user_id = v_link
                 and p.invite_status = 'ACCEPTED'))
    )
  order by gc.completed_on desc nulls last, g.title;
end;
$$;

-- Cria ou edita um companheiro (id v7 do cliente). Nome repetido (sem acento e caixa) é recusado.
create function public.save_companion(
  p_id uuid,
  p_name text,
  p_nickname text default null,
  p_note text default null,
  p_color text default null,
  p_icon text default null
)
returns public.companions
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := private.require_uid();
  v_row public.companions;
  v_name text := pg_catalog.btrim(p_name);
begin
  if p_id is null or not private.uuid_is_v7(p_id) then
    raise exception 'p_id deve ser UUID v7' using errcode = '22023';
  end if;
  if v_name is null or pg_catalog.char_length(v_name) not between 1 and 80 or v_name ~ '[[:cntrl:]]' then
    raise exception 'nome inválido' using errcode = '22023';
  end if;
  if exists (
    select 1 from public.companions c
    where c.user_id = v_uid and c.deleted_at is null and c.id <> p_id
      and c.name_key = private.companion_key(v_name)
  ) then
    raise exception 'já existe um companheiro com esse nome' using errcode = '23505', hint = 'companion_name_taken';
  end if;

  select * into v_row from public.companions c where c.id = p_id for update;
  if found then
    if v_row.user_id <> v_uid or v_row.deleted_at is not null then
      raise exception 'companheiro não encontrado' using errcode = 'P0002';
    end if;
    update public.companions
    set name = v_name,
        nickname = nullif(pg_catalog.btrim(p_nickname), ''),
        note = nullif(pg_catalog.btrim(p_note), ''),
        color = nullif(p_color, ''),
        icon = nullif(pg_catalog.btrim(p_icon), '')
    where id = p_id
    returning * into v_row;
  else
    insert into public.companions (id, user_id, name, nickname, note, color, icon)
    values (p_id, v_uid, v_name, nullif(pg_catalog.btrim(p_nickname), ''), nullif(pg_catalog.btrim(p_note), ''),
            nullif(p_color, ''), nullif(pg_catalog.btrim(p_icon), ''))
    returning * into v_row;
  end if;
  return v_row;
end;
$$;

-- Junta dois companheiros: as participações do "from" passam para o "into" e o "from" some.
-- A ligação com amigo do site é mantida se só um dos dois tinha. Idempotente: repetir não muda nada.
create function public.merge_companions(p_from uuid, p_into uuid)
returns public.companions
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := private.require_uid();
  v_from public.companions;
  v_into public.companions;
begin
  if p_from is null or p_into is null or p_from = p_into then
    raise exception 'escolha dois companheiros diferentes' using errcode = '22023';
  end if;
  select * into v_into from public.companions c where c.id = p_into and c.user_id = v_uid and c.deleted_at is null for update;
  if not found then
    raise exception 'companheiro não encontrado' using errcode = 'P0002';
  end if;
  select * into v_from from public.companions c where c.id = p_from and c.user_id = v_uid and c.deleted_at is null for update;
  if not found then
    -- Já foi juntado antes: nada a fazer.
    return v_into;
  end if;
  if v_from.linked_user_id is not null and v_into.linked_user_id is not null
     and v_from.linked_user_id <> v_into.linked_user_id then
    raise exception 'os dois estão ligados a amigos diferentes' using errcode = 'P0001', hint = 'different_friends';
  end if;

  -- Participações repetidas na mesma conclusão: fica uma só.
  update public.completion_participants p
  set deleted_at = pg_catalog.now(), deleted_batch_id = private.uuid_generate_v7()
  where p.companion_id = p_from and p.deleted_at is null
    and exists (
      select 1 from public.completion_participants q
      where q.completion_id = p.completion_id and q.companion_id = p_into and q.deleted_at is null
    );
  update public.completion_participants p set companion_id = p_into where p.companion_id = p_from;

  update public.companions
  set linked_user_id = coalesce(v_into.linked_user_id, v_from.linked_user_id),
      nickname = coalesce(v_into.nickname, v_from.nickname),
      note = coalesce(v_into.note, v_from.note),
      color = coalesce(v_into.color, v_from.color),
      icon = coalesce(v_into.icon, v_from.icon)
  where id = p_into
  returning * into v_into;

  delete from public.companions where id = p_from;
  return v_into;
end;
$$;

-- Liga o companheiro a um amigo do site (ou desliga com NULL). Só amigo aceito e sem bloqueio.
create function public.link_companion(p_companion_id uuid, p_friend_id uuid default null)
returns public.companions
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := private.require_uid();
  v_row public.companions;
begin
  if p_friend_id is not null and
     (not private.are_friends(v_uid, p_friend_id) or private.is_blocked(v_uid, p_friend_id)) then
    raise exception 'só amigos podem ser ligados' using errcode = 'P0001', hint = 'not_friends';
  end if;
  if p_friend_id is not null and exists (
    select 1 from public.companions c
    where c.user_id = v_uid and c.deleted_at is null and c.id <> p_companion_id and c.linked_user_id = p_friend_id
  ) then
    raise exception 'esse amigo já está ligado a outro companheiro' using errcode = '23505', hint = 'friend_already_linked';
  end if;
  update public.companions
  set linked_user_id = p_friend_id
  where id = p_companion_id and user_id = v_uid and deleted_at is null
  returning * into v_row;
  if not found then
    raise exception 'companheiro não encontrado' using errcode = 'P0002';
  end if;
  return v_row;
end;
$$;

-- Só apaga quem não tem participações (o histórico nunca perde o nome): para os outros, juntar.
create function public.delete_companion(p_companion_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := private.require_uid();
begin
  if not exists (
    select 1 from public.companions c where c.id = p_companion_id and c.user_id = v_uid and c.deleted_at is null
  ) then
    raise exception 'companheiro não encontrado' using errcode = 'P0002';
  end if;
  if exists (
    select 1 from public.completion_participants p
    where p.companion_id = p_companion_id and p.deleted_at is null
  ) then
    raise exception 'esse companheiro tem conclusões; junte com outro para não perder o histórico'
      using errcode = 'P0001', hint = 'companion_in_use';
  end if;
  update public.completion_participants set companion_id = null where companion_id = p_companion_id;
  delete from public.companions where id = p_companion_id and user_id = v_uid;
end;
$$;

revoke all on function public.list_companions() from public, anon;
revoke all on function public.companion_completions(uuid) from public, anon;
revoke all on function public.save_companion(uuid, text, text, text, text, text) from public, anon;
revoke all on function public.merge_companions(uuid, uuid) from public, anon;
revoke all on function public.link_companion(uuid, uuid) from public, anon;
revoke all on function public.delete_companion(uuid) from public, anon;
grant execute on function public.list_companions() to authenticated, service_role;
grant execute on function public.companion_completions(uuid) to authenticated, service_role;
grant execute on function public.save_companion(uuid, text, text, text, text, text) to authenticated, service_role;
grant execute on function public.merge_companions(uuid, uuid) to authenticated, service_role;
grant execute on function public.link_companion(uuid, uuid) to authenticated, service_role;
grant execute on function public.delete_companion(uuid) to authenticated, service_role;

-- ---------------------------------------------------------------------------
-- 5. "Com quem mais zerou" por companheiro (doc 18)
-- ---------------------------------------------------------------------------

-- Amigos que confirmaram a participação, com o id da conta (para casar com o companheiro ligado).
create function private.confirmed_companion_users(p_completion_ids uuid[])
returns table (completion_id uuid, participant_user_id uuid, display_name text)
language sql
stable
security definer
set search_path = ''
as $$
  select p.completion_id, p.participant_user_id, pr.display_name
  from public.completion_participants p
  join public.game_completions c on c.id = p.completion_id and c.deleted_at is null
  join public.profiles pr on pr.id = p.participant_user_id
  where p.completion_id = any (coalesce(p_completion_ids, '{}'::uuid[]))
    and p.kind = 'USER'
    and p.invite_status = 'ACCEPTED'
    and p.deleted_at is null
    and (select auth.uid()) is not null
    and private.can_view_user_game(c.user_game_id, c.visibility)
    and not private.is_blocked((select auth.uid()), pr.id);
$$;

grant execute on function private.confirmed_companion_users(uuid[]) to authenticated;

create or replace function public.stats_completions(
  p_bucket text,
  p_user_id uuid default null,
  p_from date default null,
  p_to date default null,
  p_platform_id uuid default null,
  p_genre_id uuid default null,
  p_status public.user_game_status default null,
  p_tracking_mode public.tracking_mode default null,
  p_include_imports boolean default true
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
  if p_bucket is null or p_bucket not in ('month', 'year') then
    raise exception 'bucket inválido' using errcode = '22023';
  end if;
  perform private.stats_check_period(p_from, p_to, 36600);

  with c as (
    select x.*, private.fits_period(x.completed_on, x.date_precision, p_from, p_to) as f
    from private.stats_completions_base(v_owner, p_platform_id, p_genre_id, p_status, p_tracking_mode, p_include_imports) x
  ),
  inp as (select * from c where f),
  -- Na série mensal, só DAY/MONTH; na anual, DAY/MONTH/YEAR (regra 2).
  series_src as (
    select date_trunc(p_bucket, inp.completed_on)::date as start, inp.ordinal, inp.mode
    from inp
    where inp.date_precision <> 'UNKNOWN'
      and (p_bucket = 'year' or inp.date_precision in ('DAY', 'MONTH'))
  )
  select jsonb_build_object(
    'bucket', p_bucket,
    'period', jsonb_build_object('from', p_from, 'to', p_to),
    'series', (
      select coalesce(jsonb_agg(jsonb_build_object(
        'start', x.start, 'total', x.total, 'first', x.first, 'replays', x.total - x.first,
        'coop', x.coop
      ) order by x.start), '[]'::jsonb)
      from (select start, count(*) as total, count(*) filter (where ordinal = 1) as first,
                  count(*) filter (where mode <> 'SOLO') as coop
            from series_src group by start) x
    ),
    'total', (select count(*) from inp),
    'unique_games', (select count(distinct user_game_id) from inp),
    'first', (select count(*) from inp where ordinal = 1),
    'replays', (select count(*) from inp where ordinal > 1),
    'by_kind', (select coalesce(jsonb_object_agg(k::text, n), '{}'::jsonb)
                from (select kind as k, count(*) as n from inp group by kind) x),
    'by_mode', (select coalesce(jsonb_object_agg(k::text, n), '{}'::jsonb)
                from (select mode as k, count(*) as n from inp group by mode) x),
    'by_platform', (
      select coalesce(jsonb_agg(jsonb_build_object('platform_id', x.pid, 'name', p.name, 'count', x.n)
                                order by x.n desc, p.name nulls last), '[]'::jsonb)
      from (select platform_family as pid, count(*) as n from inp group by platform_family) x
      left join public.platforms p on p.id = x.pid
    ),
    'avg_duration_seconds', (select round(avg(duration_seconds)) from inp where duration_seconds is not null),
    'with_duration', (select count(*) from inp where duration_seconds is not null),
    'avg_rating', (select round(avg(rating), 1) from inp where rating is not null),
    'outside', jsonb_build_object(
      -- Sem data: fora de qualquer período (na vida toda, entram no total).
      'unknown', case when p_from is null then 0
                 else (select count(*) from c where date_precision = 'UNKNOWN') end,
      'partial', (select count(*) from c where private.overlaps_period(completed_on, date_precision, p_from, p_to)),
      -- Entraram no total, mas não cabem na série (só o ano, numa série mensal).
      'not_in_series', (select count(*) from inp where date_precision = 'UNKNOWN'
                          or (p_bucket = 'month' and date_precision = 'YEAR'))
    ),
    -- Com quem mais concluiu (14.2A): por companheiro (nomes soltos, só do dono, por RLS), somando o
    -- amigo ligado ao companheiro que confirmou a participação. Quem é amigo sem companheiro
    -- ligado entra pelo nome. A mesma pessoa conta uma vez por conclusão, mesmo como nome solto e como amigo.
    'companions', (
      select coalesce(jsonb_agg(jsonb_build_object('name', x.name, 'count', x.n, 'companion_id', x.cid)
                                order by x.n desc, x.name), '[]'::jsonb)
      from (
        select min(u.name) as name, count(distinct u.completion_id) as n, min(u.cid::text)::uuid as cid
        from (
          select p.completion_id, coalesce(cm.name, p.display_name) as name, cm.id as cid
          from public.completion_participants p
          join inp on inp.id = p.completion_id
          left join public.companions cm on cm.id = p.companion_id and cm.deleted_at is null
          where p.deleted_at is null and p.kind = 'GUEST'
          union all
          select cp.completion_id, coalesce(cm.name, cp.display_name), cm.id
          from private.confirmed_companion_users((select array_agg(inp.id) from inp)) cp
          left join public.companions cm
            on cm.linked_user_id = cp.participant_user_id and cm.user_id = v_owner and cm.deleted_at is null
        ) u
        group by lower(u.name)
        order by count(distinct u.completion_id) desc, lower(u.name)
        limit 10
      ) x
    )
  ) into v_result;

  return v_result;
end;
$$;

-- ---------------------------------------------------------------------------
-- 6. LGPD e grants
-- ---------------------------------------------------------------------------

insert into private.personal_data_registry (table_name, owner_column, in_export, deletion) values
  ('companions', 'user_id', true, 'CASCADE de profiles; linked_user_id vira NULL');

revoke execute on all functions in schema private from public;
