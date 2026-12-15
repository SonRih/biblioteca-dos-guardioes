-- Fase 9 / Etapa 9A — amizades, bloqueio e observações privadas (doc 04 §11, doc 10,
-- ADR-014, ADR-018, ADR-035, ADR-055, ADR-056).
--
-- - completion_notes: as observações da conclusão saem de game_completions (legível
--   por terceiros) para uma tabela só do dono, 1:1 com a conclusão (ADR-055).
-- - friendships: par não ordenado único; escrita e leitura só por RPC, para que
--   recusa e bloqueio nunca sejam revelados a quem pediu ou foi bloqueado (ADR-056).
-- - private.are_friends deixa de ser o esboço: a visibilidade FRIENDS passa a
--   valer em tudo o que já usa can_view.
-- - Limite de pedidos por usuário e por dia (mesma técnica do catálogo).
-- - Anfitrião ativado: amizades aceitas que o usuário iniciou (emenda à ADR-051).
-- - Social não gera XP: nenhuma regra nova em xp_rules.

-- ---------------------------------------------------------------------------
-- 1. Observações privadas da conclusão (ADR-055)
-- ---------------------------------------------------------------------------

create table public.completion_notes (
  id uuid primary key,
  user_id uuid not null references public.profiles (id) on delete cascade,
  completion_id uuid not null references public.game_completions (id) on delete cascade,
  body text not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  client_created_at timestamptz,
  row_version integer not null default 1,
  server_seq bigint not null default 0,
  origin public.data_origin not null default 'MANUAL',
  constraint completion_notes_id_v7 check (private.uuid_is_v7(id)),
  constraint completion_notes_completion_key unique (completion_id),
  constraint completion_notes_body_length check (char_length(body) between 1 and 5000)
);

comment on table public.completion_notes is
  'Observações da conclusão (ADR-055). Só o dono lê; escrita só por save_completion/complete_game. '
  'Sem lixeira própria: acompanha a conclusão e sai com ela no expurgo (CASCADE).';

create index completion_notes_user_server_seq_idx on public.completion_notes (user_id, server_seq);

-- A observação pertence ao dono da conclusão.
create function private.tg_completion_notes_parent()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not exists (
    select 1 from public.game_completions c where c.id = new.completion_id and c.user_id = new.user_id
  ) then
    raise exception 'conclusão não encontrada' using errcode = 'foreign_key_violation';
  end if;
  return new;
end;
$$;

create trigger completion_notes_parent before insert or update of completion_id, user_id on public.completion_notes
  for each row execute function private.tg_completion_notes_parent();
create trigger completion_notes_sync before insert or update on public.completion_notes
  for each row execute function private.tg_sync_columns();

-- Grava (ou apaga, quando vazia) a observação de uma conclusão do usuário.
create function private.set_completion_note(p_user_id uuid, p_completion_id uuid, p_body text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_body text := nullif(pg_catalog.btrim(coalesce(p_body, '')), '');
begin
  if v_body is null then
    delete from public.completion_notes where completion_id = p_completion_id and user_id = p_user_id;
    return;
  end if;
  insert into public.completion_notes (id, user_id, completion_id, body)
  values (private.uuid_generate_v7(), p_user_id, p_completion_id, v_body)
  on conflict (completion_id) do update set body = excluded.body
  where public.completion_notes.body is distinct from excluded.body;
end;
$$;

-- Migra as observações existentes (o texto é preservado como estava, sem espaços nas pontas).
insert into public.completion_notes (id, user_id, completion_id, body)
select private.uuid_generate_v7(), c.user_id, c.id, pg_catalog.btrim(c.notes)
from public.game_completions c
where pg_catalog.btrim(coalesce(c.notes, '')) <> '';

alter table public.game_completions drop column notes;

alter table public.completion_notes enable row level security;
revoke all on table public.completion_notes from anon, authenticated;
grant select on table public.completion_notes to authenticated;

create policy completion_notes_select_own on public.completion_notes
  for select to authenticated using (user_id = (select auth.uid()));

-- complete_game e save_completion passam a gravar a observação na tabela própria.
create or replace function public.complete_game(
  p_user_game_id uuid,
  p_completion_id uuid,
  p_date_precision public.date_precision,
  p_completed_on date default null,
  p_started_on date default null,
  p_started_precision public.date_precision default 'UNKNOWN',
  p_kind public.completion_kind default 'MAIN',
  p_mode public.play_mode default 'SOLO',
  p_platform_id uuid default null,
  p_duration_seconds integer default null,
  p_rating smallint default null,
  p_notes text default null,
  p_visibility public.visibility default null
)
returns public.game_completions
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := private.require_uid();
  v_ug public.user_games;
  v_completion public.game_completions;
begin
  select * into v_completion from public.game_completions c where c.id = p_completion_id;
  if found then
    if v_completion.user_id <> v_uid or v_completion.user_game_id <> p_user_game_id then
      raise exception 'p_completion_id já usado em outra mutação' using errcode = '23505';
    end if;
    return v_completion;
  end if;

  v_ug := private.lock_user_game(p_user_game_id, v_uid);

  insert into public.game_completions (
    id, user_id, user_game_id, completed_on, date_precision, started_on, started_precision,
    kind, mode, platform_id, duration_seconds, rating, visibility
  ) values (
    p_completion_id, v_uid, v_ug.id, p_completed_on, p_date_precision, p_started_on, p_started_precision,
    p_kind, p_mode, p_platform_id, p_duration_seconds, p_rating, p_visibility
  )
  returning * into v_completion;

  perform private.set_completion_note(v_uid, p_completion_id, p_notes);

  if v_ug.status <> 'COMPLETED' then
    perform private.apply_status(v_ug, 'COMPLETED', null, v_ug.status_note, null, p_completed_on, p_date_precision);
  end if;

  return v_completion;
end;
$$;

create or replace function public.save_completion(
  p_completion_id uuid,
  p_user_game_id uuid,
  p_date_precision public.date_precision,
  p_completed_on date default null,
  p_kind public.completion_kind default 'MAIN',
  p_mode public.play_mode default 'SOLO',
  p_platform_id uuid default null,
  p_duration_seconds integer default null,
  p_rating smallint default null,
  p_notes text default null,
  p_visibility public.visibility default null,
  p_participants text[] default null,
  p_mark_completed boolean default true
)
returns public.game_completions
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := private.require_uid();
  v_ug public.user_games;
  v_completion public.game_completions;
  v_names text[];
  v_batch uuid := private.uuid_generate_v7();
begin
  if p_completion_id is null or not private.uuid_is_v7(p_completion_id) then
    raise exception 'p_completion_id deve ser UUID v7' using errcode = '22023';
  end if;
  if pg_catalog.char_length(p_notes) > 5000 then
    raise exception 'observações com mais de 5000 caracteres' using errcode = '22023';
  end if;

  -- Participantes: nomes sem espaços nas pontas, sem vazios e sem repetir
  -- (ignorando maiúsculas), na ordem enviada. Nulo = não mexer; vazio = nenhum.
  if p_participants is not null then
    select coalesce(pg_catalog.array_agg(d.name order by d.ord), '{}')
    into v_names
    from (
      select distinct on (pg_catalog.lower(pg_catalog.btrim(t.name)))
        pg_catalog.btrim(t.name) as name, t.ord
      from pg_catalog.unnest(p_participants) with ordinality as t(name, ord)
      where pg_catalog.btrim(coalesce(t.name, '')) <> ''
      order by pg_catalog.lower(pg_catalog.btrim(t.name)), t.ord
    ) d;
    if pg_catalog.cardinality(v_names) > 20 then
      raise exception 'no máximo 20 participantes por conclusão' using errcode = '22023';
    end if;
  end if;

  select * into v_completion from public.game_completions c where c.id = p_completion_id for update;

  if found then
    -- Edição: mesma conclusão, do mesmo dono e do mesmo jogo, fora da lixeira.
    if v_completion.user_id <> v_uid or v_completion.user_game_id <> p_user_game_id then
      raise exception 'p_completion_id já usado em outra mutação' using errcode = '23505';
    end if;
    if v_completion.deleted_at is not null then
      raise exception 'conclusão não encontrada' using errcode = 'P0002';
    end if;
    v_ug := private.lock_user_game(p_user_game_id, v_uid);

    update public.game_completions
    set completed_on = p_completed_on,
        date_precision = p_date_precision,
        kind = p_kind,
        mode = p_mode,
        platform_id = p_platform_id,
        duration_seconds = p_duration_seconds,
        rating = p_rating,
        visibility = coalesce(p_visibility, visibility)
    where id = p_completion_id
    returning * into v_completion;
  else
    v_ug := private.lock_user_game(p_user_game_id, v_uid);

    insert into public.game_completions (
      id, user_id, user_game_id, completed_on, date_precision, kind, mode, platform_id,
      duration_seconds, rating, visibility
    ) values (
      p_completion_id, v_uid, v_ug.id, p_completed_on, p_date_precision, p_kind, p_mode, p_platform_id,
      p_duration_seconds, p_rating, p_visibility
    )
    returning * into v_completion;

    if p_mark_completed and v_ug.status <> 'COMPLETED' then
      perform private.apply_status(
        v_ug, 'COMPLETED', null, v_ug.status_note, null, p_completed_on, p_date_precision
      );
    end if;
  end if;

  perform private.set_completion_note(v_uid, p_completion_id, p_notes);

  if v_names is not null then
    -- Quem saiu da lista vai para a lixeira (num lote próprio, desfazível).
    update public.completion_participants p
    set deleted_at = pg_catalog.now(), deleted_batch_id = v_batch
    where p.completion_id = p_completion_id
      and p.deleted_at is null
      and p.kind = 'GUEST'
      and not exists (
        select 1 from pg_catalog.unnest(v_names) as n(name)
        where pg_catalog.lower(n.name) = pg_catalog.lower(p.display_name)
      );

    -- Quem continua só tem a grafia atualizada.
    update public.completion_participants p
    set display_name = n.name
    from pg_catalog.unnest(v_names) as n(name)
    where p.completion_id = p_completion_id
      and p.deleted_at is null
      and p.kind = 'GUEST'
      and pg_catalog.lower(p.display_name) = pg_catalog.lower(n.name)
      and p.display_name <> n.name;

    insert into public.completion_participants (id, user_id, completion_id, kind, display_name)
    select private.uuid_generate_v7(), v_uid, p_completion_id, 'GUEST', n.name
    from pg_catalog.unnest(v_names) with ordinality as n(name, ord)
    where not exists (
      select 1 from public.completion_participants p
      where p.completion_id = p_completion_id
        and p.deleted_at is null
        and pg_catalog.lower(p.display_name) = pg_catalog.lower(n.name)
    )
    order by n.ord;
  end if;

  return v_completion;
end;
$$;

-- ---------------------------------------------------------------------------
-- 2. Amizades (doc 04 §11, ADR-056)
-- ---------------------------------------------------------------------------

create type public.friendship_status as enum ('PENDING', 'ACCEPTED', 'DECLINED', 'BLOCKED');

create table public.friendships (
  id uuid primary key default private.uuid_generate_v7(),
  -- Quem iniciou o pedido (o Anfitrião conta por aqui).
  requester_id uuid not null references public.profiles (id) on delete cascade,
  addressee_id uuid not null references public.profiles (id) on delete cascade,
  status public.friendship_status not null default 'PENDING',
  -- BLOCKED: quem bloqueou; mutual_block = o outro também bloqueou.
  blocked_by uuid references public.profiles (id) on delete cascade,
  mutual_block boolean not null default false,
  -- Pedido de quem foi bloqueado: para ele, segue "enviado" até expirar (ADR-056 §4).
  silenced_request_at timestamptz,
  -- Instante do pedido em vigor (o prazo conta daqui); created_at é o do registro.
  requested_at timestamptz not null default now(),
  created_at timestamptz not null default now(),
  responded_at timestamptz,
  updated_at timestamptz not null default now(),
  constraint friendships_id_v7 check (private.uuid_is_v7(id)),
  constraint friendships_not_self check (requester_id <> addressee_id),
  constraint friendships_blocked_shape check ((status = 'BLOCKED') = (blocked_by is not null)),
  constraint friendships_blocked_by_party check (blocked_by is null or blocked_by in (requester_id, addressee_id)),
  constraint friendships_mutual_block check (not mutual_block or status = 'BLOCKED'),
  constraint friendships_silenced check (
    silenced_request_at is null or (status = 'BLOCKED' and not mutual_block)
  )
);

comment on table public.friendships is
  'Amizades e bloqueios (ADR-056). Sem acesso direto do cliente: só RPCs, que nunca revelam recusa nem bloqueio.';

create unique index friendships_pair_key
  on public.friendships (least(requester_id, addressee_id), greatest(requester_id, addressee_id));
create index friendships_requester_idx on public.friendships (requester_id, status);
create index friendships_addressee_idx on public.friendships (addressee_id, status);
create index friendships_blocked_by_idx on public.friendships (blocked_by);

create trigger friendships_touch_timestamps before insert or update on public.friendships
  for each row execute function private.tg_touch_timestamps();

alter table public.friendships enable row level security;
revoke all on table public.friendships from anon, authenticated;

-- Prazo de um pedido sem resposta (ou recusado em silêncio).
create function private.friend_request_ttl()
returns interval
language sql
immutable
set search_path = ''
as $$
  select interval '30 days';
$$;

-- Amizade aceita (bloqueio desfaz a amizade, então BLOCKED nunca é amigo).
create or replace function private.are_friends(p_a uuid, p_b uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select p_a is not null and p_b is not null and p_a <> p_b and exists (
    select 1 from public.friendships f
    where least(f.requester_id, f.addressee_id) = least(p_a, p_b)
      and greatest(f.requester_id, f.addressee_id) = greatest(p_a, p_b)
      and f.status = 'ACCEPTED'
  );
$$;

-- Há bloqueio entre os dois, em qualquer sentido.
create function private.is_blocked(p_a uuid, p_b uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select p_a is not null and p_b is not null and exists (
    select 1 from public.friendships f
    where least(f.requester_id, f.addressee_id) = least(p_a, p_b)
      and greatest(f.requester_id, f.addressee_id) = greatest(p_a, p_b)
      and f.status = 'BLOCKED'
  );
$$;

-- O relacionamento como `p_viewer` o vê (ADR-056 §3): NONE, OUTGOING, INCOMING,
-- FRIENDS ou BLOCKED (só quando quem olha bloqueou). Recusa e bloqueio recebidos
-- aparecem como pedido enviado (até expirar) ou como nada.
create function private.friendship_state(p_row public.friendships, p_viewer uuid)
returns text
language sql
stable
set search_path = ''
as $$
  select case
    when p_row.id is null then 'NONE'
    when p_row.status = 'ACCEPTED' then 'FRIENDS'
    when p_row.status = 'BLOCKED' then
      case
        when p_row.blocked_by = p_viewer or p_row.mutual_block then 'BLOCKED'
        when p_row.silenced_request_at > pg_catalog.now() - private.friend_request_ttl() then 'OUTGOING'
        else 'NONE'
      end
    when p_row.requested_at <= pg_catalog.now() - private.friend_request_ttl() then 'NONE'
    when p_row.requester_id = p_viewer then 'OUTGOING'
    when p_row.status = 'PENDING' then 'INCOMING'
    else 'NONE'
  end;
$$;

-- Linha do par, travada para escrita. Uma chamada por vez por par.
create function private.lock_friendship(p_a uuid, p_b uuid)
returns public.friendships
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_row public.friendships;
begin
  perform pg_catalog.pg_advisory_xact_lock(
    pg_catalog.hashtextextended('friendship:' || least(p_a, p_b)::text || ':' || greatest(p_a, p_b)::text, 0)
  );
  select * into v_row from public.friendships f
  where least(f.requester_id, f.addressee_id) = least(p_a, p_b)
    and greatest(f.requester_id, f.addressee_id) = greatest(p_a, p_b)
  for update;
  return v_row;
end;
$$;

-- ---------------------------------------------------------------------------
-- 3. Limite de ações sociais (janela deslizante, mesma técnica de
--    consume_catalog_quota). Log operacional de 1 dia; não entra na exportação.
-- ---------------------------------------------------------------------------

create table private.social_rate_events (
  user_id uuid not null references public.profiles (id) on delete cascade,
  action text not null,
  created_at timestamptz not null default now(),
  constraint social_rate_events_action check (action in ('friend_request', 'participant_invite', 'reaction', 'comment'))
);

create index social_rate_events_user_action_idx on private.social_rate_events (user_id, action, created_at);
create index social_rate_events_created_at_idx on private.social_rate_events (created_at);

revoke all on table private.social_rate_events from public, anon, authenticated;

-- Consome uma unidade; acima do limite falha com hint `rate_limited`.
create function private.consume_social_quota(p_user_id uuid, p_action text, p_limit integer, p_window_seconds integer)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_used integer;
begin
  perform pg_catalog.pg_advisory_xact_lock(
    pg_catalog.hashtextextended('social_quota:' || p_user_id::text || ':' || p_action, 0)
  );
  delete from private.social_rate_events e
  where e.ctid in (
    select o.ctid from private.social_rate_events o
    where o.created_at < pg_catalog.now() - interval '1 day'
    limit 500
  );
  select count(*) into v_used
  from private.social_rate_events e
  where e.user_id = p_user_id
    and e.action = p_action
    and e.created_at > pg_catalog.now() - pg_catalog.make_interval(secs => p_window_seconds);
  if v_used >= p_limit then
    raise exception 'limite de ações atingido; tente mais tarde' using errcode = 'P0001', hint = 'rate_limited';
  end if;
  insert into private.social_rate_events (user_id, action) values (p_user_id, p_action);
end;
$$;

-- ---------------------------------------------------------------------------
-- 4. RPCs de escrita (ADR-056 §2)
-- ---------------------------------------------------------------------------

-- Pede amizade pelo nome de usuário. Devolve o estado como quem pediu o vê.
-- Se o outro já tinha pedido, aceita. Pedido a quem bloqueou: silencioso.
create function public.request_friendship(p_username text)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := private.require_uid();
  v_target uuid;
  v_row public.friendships;
  v_state text;
begin
  select p.id into v_target from public.profiles p
  where p.username = pg_catalog.lower(pg_catalog.btrim(coalesce(p_username, '')))::extensions.citext;
  if v_target is null then
    raise exception 'usuário não encontrado' using errcode = 'P0002';
  end if;
  if v_target = v_uid then
    raise exception 'não dá para pedir amizade a si mesmo' using errcode = '22023';
  end if;

  v_row := private.lock_friendship(v_uid, v_target);
  v_state := private.friendship_state(v_row, v_uid);

  if v_state in ('FRIENDS', 'OUTGOING') then
    return v_state;
  end if;
  if v_state = 'BLOCKED' then
    raise exception 'desbloqueie para pedir amizade' using errcode = 'P0001', hint = 'blocked_by_you';
  end if;
  if v_state = 'INCOMING' then
    update public.friendships set status = 'ACCEPTED', responded_at = pg_catalog.now() where id = v_row.id;
    return 'FRIENDS';
  end if;

  -- NONE: pedido novo (conta no limite diário).
  perform private.consume_social_quota(v_uid, 'friend_request', 20, 86400);

  if v_row.id is null then
    insert into public.friendships (requester_id, addressee_id) values (v_uid, v_target);
  elsif v_row.status = 'BLOCKED' then
    -- O outro bloqueou: nada chega a ele; para quem pediu, fica "enviado".
    update public.friendships set silenced_request_at = pg_catalog.now() where id = v_row.id;
  else
    -- Pedido vencido ou recusado por quem agora pede: recomeça do zero.
    update public.friendships
    set requester_id = v_uid, addressee_id = v_target, status = 'PENDING',
        requested_at = pg_catalog.now(), responded_at = null
    where id = v_row.id;
  end if;
  return 'OUTGOING';
end;
$$;

-- Aceita ou recusa um pedido recebido. Recusar não avisa quem pediu.
create function public.respond_friendship(p_friendship_id uuid, p_accept boolean)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := private.require_uid();
  v_row public.friendships;
begin
  if p_accept is null then
    raise exception 'resposta obrigatória' using errcode = '22023';
  end if;
  select * into v_row from public.friendships f where f.id = p_friendship_id and f.addressee_id = v_uid;
  if not found then
    raise exception 'pedido não encontrado' using errcode = 'P0002';
  end if;
  v_row := private.lock_friendship(v_row.requester_id, v_row.addressee_id);
  if private.friendship_state(v_row, v_uid) <> 'INCOMING' then
    raise exception 'pedido não encontrado' using errcode = 'P0002';
  end if;

  update public.friendships
  set status = case when p_accept then 'ACCEPTED' else 'DECLINED' end::public.friendship_status,
      responded_at = pg_catalog.now()
  where id = v_row.id;
  return case when p_accept then 'FRIENDS' else 'NONE' end;
end;
$$;

-- Cancela um pedido enviado (inclusive o recusado ou silenciado, que para quem pediu é "enviado").
create function public.cancel_request(p_friendship_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := private.require_uid();
  v_row public.friendships;
begin
  select * into v_row from public.friendships f
  where f.id = p_friendship_id and v_uid in (f.requester_id, f.addressee_id);
  if not found then
    raise exception 'pedido não encontrado' using errcode = 'P0002';
  end if;
  v_row := private.lock_friendship(v_row.requester_id, v_row.addressee_id);
  if private.friendship_state(v_row, v_uid) <> 'OUTGOING' then
    raise exception 'pedido não encontrado' using errcode = 'P0002';
  end if;

  if v_row.status = 'BLOCKED' then
    update public.friendships set silenced_request_at = null where id = v_row.id;
  else
    delete from public.friendships where id = v_row.id;
  end if;
end;
$$;

-- Desfaz uma amizade aceita.
create function public.remove_friend(p_user_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := private.require_uid();
  v_row public.friendships;
begin
  v_row := private.lock_friendship(v_uid, p_user_id);
  if v_row.id is null or v_row.status <> 'ACCEPTED' then
    raise exception 'amizade não encontrada' using errcode = 'P0002';
  end if;
  delete from public.friendships where id = v_row.id;
end;
$$;

-- Bloqueia (nos dois sentidos) e desfaz a amizade. Não avisa o bloqueado.
create function public.block_user(p_user_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := private.require_uid();
  v_row public.friendships;
  v_silenced timestamptz;
begin
  if p_user_id = v_uid then
    raise exception 'não dá para bloquear a si mesmo' using errcode = '22023';
  end if;
  if not exists (select 1 from public.profiles p where p.id = p_user_id) then
    raise exception 'usuário não encontrado' using errcode = 'P0002';
  end if;

  v_row := private.lock_friendship(v_uid, p_user_id);

  if v_row.id is null then
    insert into public.friendships (requester_id, addressee_id, status, blocked_by, responded_at)
    values (v_uid, p_user_id, 'BLOCKED', v_uid, pg_catalog.now());
  elsif v_row.status = 'BLOCKED' then
    if v_row.blocked_by <> v_uid and not v_row.mutual_block then
      update public.friendships set mutual_block = true, silenced_request_at = null where id = v_row.id;
    end if;
  else
    -- O pedido pendente do outro continua "enviado" para ele (silenciado).
    v_silenced := case
      when v_row.requester_id = p_user_id and v_row.status in ('PENDING', 'DECLINED')
        and v_row.requested_at > pg_catalog.now() - private.friend_request_ttl()
      then v_row.requested_at
    end;
    update public.friendships
    set status = 'BLOCKED', blocked_by = v_uid, mutual_block = false,
        silenced_request_at = v_silenced, responded_at = pg_catalog.now()
    where id = v_row.id;
  end if;
end;
$$;

-- Desfaz o próprio bloqueio. Se o outro também bloqueou, o bloqueio dele continua.
create function public.unblock_user(p_user_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := private.require_uid();
  v_row public.friendships;
begin
  v_row := private.lock_friendship(v_uid, p_user_id);
  if v_row.id is null or private.friendship_state(v_row, v_uid) <> 'BLOCKED' then
    raise exception 'bloqueio não encontrado' using errcode = 'P0002';
  end if;

  if v_row.mutual_block then
    update public.friendships
    set blocked_by = case when blocked_by = v_uid then p_user_id else blocked_by end,
        mutual_block = false
    where id = v_row.id;
  elsif v_row.silenced_request_at > pg_catalog.now() - private.friend_request_ttl() then
    -- O pedido silenciado do outro passa a ser um pedido de verdade.
    update public.friendships
    set requester_id = p_user_id, addressee_id = v_uid, status = 'PENDING', blocked_by = null,
        requested_at = v_row.silenced_request_at, silenced_request_at = null, responded_at = null
    where id = v_row.id;
  else
    delete from public.friendships where id = v_row.id;
  end if;
end;
$$;

-- ---------------------------------------------------------------------------
-- 5. RPCs de leitura: sempre como quem pede vê (nunca revelam recusa nem bloqueio)
-- ---------------------------------------------------------------------------

create function public.my_friends()
returns table (user_id uuid, username text, display_name text, avatar_path text, since timestamptz)
language sql
stable
security definer
set search_path = ''
as $$
  select p.id, p.username::text, p.display_name, p.avatar_path, coalesce(f.responded_at, f.created_at)
  from public.friendships f
  join public.profiles p
    on p.id = case when f.requester_id = (select auth.uid()) then f.addressee_id else f.requester_id end
  where (select auth.uid()) in (f.requester_id, f.addressee_id)
    and f.status = 'ACCEPTED'
  order by pg_catalog.lower(p.display_name), p.username;
$$;

create function public.my_friend_requests()
returns table (
  friendship_id uuid,
  direction text,
  user_id uuid,
  username text,
  display_name text,
  avatar_path text,
  requested_at timestamptz
)
language sql
stable
security definer
set search_path = ''
as $$
  select x.id, x.state, p.id, p.username::text, p.display_name, p.avatar_path,
         case when x.status = 'BLOCKED' then x.silenced_request_at else x.requested_at end
  from (
    select f.*, private.friendship_state(f, (select auth.uid())) as state,
           case when f.requester_id = (select auth.uid()) then f.addressee_id else f.requester_id end as other_id
    from public.friendships f
    where (select auth.uid()) in (f.requester_id, f.addressee_id)
  ) x
  join public.profiles p on p.id = x.other_id
  where x.state in ('INCOMING', 'OUTGOING')
  order by 7 desc;
$$;

create function public.my_blocked_users()
returns table (user_id uuid, username text, display_name text, avatar_path text, blocked_at timestamptz)
language sql
stable
security definer
set search_path = ''
as $$
  select p.id, p.username::text, p.display_name, p.avatar_path, f.updated_at
  from public.friendships f
  join public.profiles p
    on p.id = case when f.requester_id = (select auth.uid()) then f.addressee_id else f.requester_id end
  where (select auth.uid()) in (f.requester_id, f.addressee_id)
    and f.status = 'BLOCKED'
    and (f.blocked_by = (select auth.uid()) or f.mutual_block)
  order by f.updated_at desc;
$$;

-- Relacionamento com outra pessoa, para o botão do perfil.
create function public.relationship_with(p_user_id uuid)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_uid uuid := private.require_uid();
  v_row public.friendships;
  v_state text;
begin
  if p_user_id = v_uid then
    return pg_catalog.jsonb_build_object('state', 'SELF', 'friendship_id', null);
  end if;
  select * into v_row from public.friendships f
  where least(f.requester_id, f.addressee_id) = least(v_uid, p_user_id)
    and greatest(f.requester_id, f.addressee_id) = greatest(v_uid, p_user_id);
  v_state := private.friendship_state(v_row, v_uid);
  return pg_catalog.jsonb_build_object(
    'state', v_state,
    'friendship_id', case when v_state in ('INCOMING', 'OUTGOING') then v_row.id end
  );
end;
$$;

-- Contadores do menu (sem tempo real; a tela refaz a consulta).
create function public.social_counters()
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
    )
  );
$$;

-- ---------------------------------------------------------------------------
-- 6. Anfitrião (emenda à ADR-051): amizades aceitas que o usuário iniciou
-- ---------------------------------------------------------------------------

create or replace function private.achievement_value(p_criteria_key text, p_user_id uuid, p_include_imports boolean)
returns integer
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  case p_criteria_key
    when 'COMPLETIONS' then
      return (select count(*) from private.stats_completions_base(p_user_id, null, null, null, null, p_include_imports));
    when 'REPLAYS' then
      return (select count(*) from private.stats_completions_base(p_user_id, null, null, null, null, p_include_imports) b
              where b.ordinal > 1);
    when 'COOP_COMPLETIONS' then
      return (select count(*) from private.stats_completions_base(p_user_id, null, null, null, null, p_include_imports) b
              where b.mode in ('COOP_LOCAL', 'COOP_ONLINE'));
    when 'PLATFORMS_COMPLETED' then
      return (select count(distinct b.platform_family)
              from private.stats_completions_base(p_user_id, null, null, null, null, p_include_imports) b);
    when 'GENRES_COMPLETED' then
      return (select count(distinct gg.genre_id)
              from private.stats_completions_base(p_user_id, null, null, null, null, p_include_imports) b
              join public.user_games ug on ug.id = b.user_game_id
              join public.game_genres gg on gg.game_id = ug.game_id);
    when 'MOMENTS' then
      return (select count(*) from public.game_moments m
              join public.user_games ug on ug.id = m.user_game_id and ug.deleted_at is null
              where m.user_id = p_user_id and m.deleted_at is null
                and (p_include_imports or m.origin <> 'IMPORT'));
    when 'CAPTURES' then
      return (select count(*) from public.captures x
              join public.user_games ug on ug.id = x.user_game_id and ug.deleted_at is null
              where x.user_id = p_user_id and x.deleted_at is null
                and (p_include_imports or x.origin <> 'IMPORT'));
    when 'COLLECTIONS_WITH_GAMES' then
      return (select count(*) from public.collections c
              where c.user_id = p_user_id and c.deleted_at is null
                and (p_include_imports or c.origin <> 'IMPORT')
                and exists (
                  select 1 from public.collection_games cg
                  join public.user_games ug on ug.id = cg.user_game_id and ug.deleted_at is null
                  where cg.collection_id = c.id and cg.deleted_at is null
                ));
    when 'LIBRARY_GAMES' then
      return (select count(*) from private.stats_scope(p_user_id, null, null, null) ug
              where p_include_imports or ug.origin <> 'IMPORT');
    when 'FRIENDS_BROUGHT' then
      -- Amizades aceitas que o usuário iniciou (não há importação de amizades).
      return (select count(*) from public.friendships f
              where f.requester_id = p_user_id and f.status = 'ACCEPTED');
    else
      raise exception 'critério desconhecido: %', p_criteria_key using errcode = '22023';
  end case;
end;
$$;

update public.achievement_tiers t
set threshold = v.threshold
from public.platform_achievements a,
  (values ('BRONZE', 1), ('SILVER', 3), ('GOLD', 5)) as v (tier, threshold)
where a.id = t.achievement_id and a.key = 'ANFITRIAO' and t.tier = v.tier::public.achievement_tier;

update public.platform_achievements set active = true where key = 'ANFITRIAO';

-- Amizade aceita avalia o Anfitrião de quem pediu.
create function private.tg_friendships_achievements()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if new.status = 'ACCEPTED' and (tg_op = 'INSERT' or old.status is distinct from 'ACCEPTED') then
    perform private.evaluate_achievements(new.requester_id, array['FRIENDS_BROUGHT']);
  end if;
  return null;
end;
$$;

create trigger friendships_achievements after insert or update of status on public.friendships
  for each row execute function private.tg_friendships_achievements();

-- ---------------------------------------------------------------------------
-- 7. LGPD: registro e exportação (o titular exporta as amizades como as vê)
-- ---------------------------------------------------------------------------

insert into private.personal_data_registry (table_name, owner_column, in_export, deletion) values
  ('completion_notes', 'user_id', true,
    'CASCADE de profiles e da conclusão; sem lixeira própria: acompanha a conclusão e sai no expurgo dela'),
  ('friendships', 'requester_id', true,
    'CASCADE de profiles pelos dois lados; export pelos dois lados, como o titular vê (sem recusa nem bloqueio recebidos)');

-- Amizades do titular, sem revelar recusa nem bloqueio de outra pessoa.
create function private.export_friendships(p_user_id uuid)
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce(pg_catalog.jsonb_agg(pg_catalog.jsonb_build_object(
    'id', x.id,
    'other_user_id', x.other_id,
    'state', x.state,
    'i_requested', x.requester_id = p_user_id,
    'requested_at', x.requested_at,
    'created_at', x.created_at,
    'responded_at', case when x.state in ('FRIENDS', 'BLOCKED') then x.responded_at end
  ) order by x.created_at), '[]'::jsonb)
  from (
    select f.*, private.friendship_state(f, p_user_id) as state,
           case when f.requester_id = p_user_id then f.addressee_id else f.requester_id end as other_id
    from public.friendships f
    where p_user_id in (f.requester_id, f.addressee_id)
  ) x
  where x.state <> 'NONE';
$$;

create or replace function public.export_user_data(p_user_id uuid)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_entry record;
  v_rows jsonb;
  v_tables jsonb := '{}'::jsonb;
  v_account jsonb;
  v_files jsonb;
begin
  if p_user_id is null then
    raise exception 'usuário obrigatório' using errcode = '22023';
  end if;

  select pg_catalog.jsonb_build_object(
    'email', u.email,
    'created_at', u.created_at,
    'last_sign_in_at', u.last_sign_in_at,
    'providers', u.raw_app_meta_data -> 'providers'
  ) into v_account
  from auth.users u
  where u.id = p_user_id;

  if v_account is null then
    raise exception 'usuário não encontrado' using errcode = 'P0002';
  end if;

  for v_entry in
    select r.table_name, r.owner_column from private.personal_data_registry r
    where r.in_export order by r.table_name
  loop
    if v_entry.table_name = 'friendships' then
      -- Os dois lados do par, mas só o que o titular vê (ADR-056 §6).
      v_rows := private.export_friendships(p_user_id);
    else
      execute pg_catalog.format(
        'select coalesce(pg_catalog.jsonb_agg(pg_catalog.to_jsonb(t)), ''[]''::jsonb) from public.%I t where t.%I = $1',
        v_entry.table_name, v_entry.owner_column
      ) into v_rows using p_user_id;
    end if;
    v_tables := v_tables || pg_catalog.jsonb_build_object(v_entry.table_name, v_rows);
  end loop;

  select coalesce(pg_catalog.jsonb_agg(pg_catalog.jsonb_build_object(
    'bucket', o.bucket_id,
    'path', o.name,
    'size_bytes', (o.metadata ->> 'size')::bigint,
    'mime_type', o.metadata ->> 'mimetype',
    'created_at', o.created_at
  ) order by o.bucket_id, o.name), '[]'::jsonb) into v_files
  from storage.objects o
  where o.bucket_id in ('captures', 'avatars')
    and (storage.foldername(o.name))[1] = p_user_id::text;

  return pg_catalog.jsonb_build_object(
    'format_version', 1,
    'generated_at', pg_catalog.now(),
    'user_id', p_user_id,
    'account', v_account,
    'tables', v_tables,
    'storage_files', v_files
  );
end;
$$;

-- ---------------------------------------------------------------------------
-- 8. Grants
-- ---------------------------------------------------------------------------

revoke execute on all functions in schema private from public;

grant execute on function private.is_blocked(uuid, uuid) to anon, authenticated, service_role;

revoke all on function
  public.request_friendship(text),
  public.respond_friendship(uuid, boolean),
  public.cancel_request(uuid),
  public.remove_friend(uuid),
  public.block_user(uuid),
  public.unblock_user(uuid),
  public.my_friends(),
  public.my_friend_requests(),
  public.my_blocked_users(),
  public.relationship_with(uuid),
  public.social_counters()
from public, anon;

grant execute on function
  public.request_friendship(text),
  public.respond_friendship(uuid, boolean),
  public.cancel_request(uuid),
  public.remove_friend(uuid),
  public.block_user(uuid),
  public.unblock_user(uuid),
  public.my_friends(),
  public.my_friend_requests(),
  public.my_blocked_users(),
  public.relationship_with(uuid),
  public.social_counters()
to authenticated;
