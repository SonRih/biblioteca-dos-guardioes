-- Fase 9B — Participantes cadastrados (ADR-014, emenda na ADR-014; doc 04 §5).
--
-- `completion_participants` passa a aceitar `kind = USER`: só amigo com amizade
-- aceita e sem bloqueio, marcação PENDING, aceite/recusa pelo amigo, e só ACCEPTED
-- aparece para terceiros. O aceite não copia nada. Desfazer a amizade ou bloquear
-- converte as marcações em nome solto (GUEST). Escrita só por RPC.

-- ---------------------------------------------------------------------------
-- 1. Marcar um amigo (uso interno; a entrada pública é save_completion)
-- ---------------------------------------------------------------------------

create function private.tag_friend(p_owner uuid, p_completion_id uuid, p_friend uuid)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_completion public.game_completions;
  v_row public.completion_participants;
  v_active integer;
  v_exists boolean;
begin
  select * into v_completion from public.game_completions c
  where c.id = p_completion_id and c.user_id = p_owner and c.deleted_at is null;
  if not found then
    raise exception 'conclusão não encontrada' using errcode = 'P0002';
  end if;
  if p_friend is null or p_friend = p_owner then
    raise exception 'participante inválido' using errcode = '22023';
  end if;
  -- Bloqueio e não amizade têm a mesma resposta: nada é revelado (ADR-056).
  if not private.are_friends(p_owner, p_friend) or private.is_blocked(p_owner, p_friend) then
    raise exception 'só amigos podem ser marcados' using errcode = 'P0001', hint = 'not_friends';
  end if;

  select * into v_row from public.completion_participants p
  where p.completion_id = p_completion_id and p.participant_user_id = p_friend;
  v_exists := found;
  if v_exists and v_row.deleted_at is null then
    return v_row.id;
  end if;

  select count(*) into v_active from public.completion_participants p
  where p.completion_id = p_completion_id and p.deleted_at is null;
  if v_active >= 20 then
    raise exception 'no máximo 20 participantes por conclusão' using errcode = '22023';
  end if;
  perform private.consume_social_quota(p_owner, 'participant_invite', 30, 86400);

  if v_exists then
    update public.completion_participants
    set deleted_at = null, deleted_batch_id = null, invite_status = 'PENDING', responded_at = null
    where id = v_row.id;
    return v_row.id;
  end if;

  insert into public.completion_participants (id, user_id, completion_id, kind, participant_user_id, invite_status)
  values (private.uuid_generate_v7(), p_owner, p_completion_id, 'USER', p_friend, 'PENDING')
  returning id into v_row.id;
  return v_row.id;
end;
$$;

-- ---------------------------------------------------------------------------
-- 2. save_completion passa a aceitar os amigos marcados
-- ---------------------------------------------------------------------------

drop function public.save_completion(
  uuid, uuid, public.date_precision, date, public.completion_kind, public.play_mode, uuid, integer,
  smallint, text, public.visibility, text[], boolean
);

create function public.save_completion(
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
  p_mark_completed boolean default true,
  p_friend_ids uuid[] default null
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
  v_friend uuid;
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

  -- Amigos marcados (ADR-014, 9B): nulo = não mexer; vazio = nenhum. Quem sai da
  -- lista vai para a lixeira no mesmo lote; quem entra nasce pendente.
  if p_friend_ids is not null then
    update public.completion_participants p
    set deleted_at = pg_catalog.now(), deleted_batch_id = v_batch
    where p.completion_id = p_completion_id
      and p.deleted_at is null
      and p.kind = 'USER'
      and not (p.participant_user_id = any (p_friend_ids));

    foreach v_friend in array p_friend_ids loop
      perform private.tag_friend(v_uid, p_completion_id, v_friend);
    end loop;
  end if;

  return v_completion;
end;
$$;

-- ---------------------------------------------------------------------------
-- 3. Desfazer amizade ou bloquear: marcações viram nome solto (GUEST)
-- ---------------------------------------------------------------------------

create function private.detach_friend_participants(p_a uuid, p_b uuid)
returns void
language sql
security definer
set search_path = ''
as $$
  update public.completion_participants p
  set kind = 'GUEST', display_name = pr.display_name, participant_user_id = null,
      invite_status = null, responded_at = null
  from public.profiles pr
  where p.kind = 'USER'
    and pr.id = p.participant_user_id
    and ((p.user_id = p_a and p.participant_user_id = p_b)
      or (p.user_id = p_b and p.participant_user_id = p_a));
$$;

create function private.tg_friendships_detach()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if tg_op = 'DELETE' then
    if old.status = 'ACCEPTED' then
      perform private.detach_friend_participants(old.requester_id, old.addressee_id);
    end if;
    return old;
  end if;
  if old.status = 'ACCEPTED' and new.status <> 'ACCEPTED' then
    perform private.detach_friend_participants(new.requester_id, new.addressee_id);
  end if;
  return new;
end;
$$;

create trigger friendships_detach_participants after update of status or delete on public.friendships
  for each row execute function private.tg_friendships_detach();

-- ---------------------------------------------------------------------------
-- 4. O amigo responde; convites recebidos; participantes confirmados
-- ---------------------------------------------------------------------------

-- Aceita (só de PENDING) ou recusa (de PENDING ou ACCEPTED). Devolve o novo estado.
-- Não copia nada para a biblioteca de quem aceita (ADR-014).
create function public.respond_participation(p_participant_id uuid, p_accept boolean)
returns public.participant_status
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := private.require_uid();
  v_row public.completion_participants;
  v_status public.participant_status;
begin
  select * into v_row from public.completion_participants p
  where p.id = p_participant_id and p.participant_user_id = v_uid and p.kind = 'USER'
    and p.deleted_at is null
  for update;
  if not found
    or not private.are_friends(v_uid, v_row.user_id)
    or exists (
      select 1 from public.game_completions c where c.id = v_row.completion_id and c.deleted_at is not null
    )
  then
    raise exception 'convite não encontrado' using errcode = 'P0002';
  end if;

  if p_accept then
    if v_row.invite_status <> 'PENDING' then
      raise exception 'convite já respondido' using errcode = 'P0001', hint = 'already_answered';
    end if;
    v_status := 'ACCEPTED';
  else
    v_status := 'DECLINED';
  end if;

  update public.completion_participants
  set invite_status = v_status, responded_at = pg_catalog.now()
  where id = v_row.id;
  return v_status;
end;
$$;

-- Convites pendentes e aceitos de conclusões de amigos, só com o que o dono marcou.
create function public.my_participation_invites()
returns table (
  participant_id uuid,
  invite_status public.participant_status,
  invited_at timestamptz,
  completion_id uuid,
  completed_on date,
  date_precision public.date_precision,
  completion_kind public.completion_kind,
  mode public.play_mode,
  game_id uuid,
  game_title text,
  cover_url text,
  owner_id uuid,
  owner_username text,
  owner_display_name text,
  owner_avatar_path text
)
language sql
stable
security definer
set search_path = ''
as $$
  select p.id, p.invite_status, p.created_at, c.id, c.completed_on, c.date_precision, c.kind, c.mode,
         g.id, g.title, g.cover_url, o.id, o.username::text, o.display_name, o.avatar_path
  from public.completion_participants p
  join public.game_completions c on c.id = p.completion_id and c.deleted_at is null
  join public.user_games ug on ug.id = c.user_game_id and ug.deleted_at is null
  join public.games g on g.id = ug.game_id
  join public.profiles o on o.id = p.user_id
  where p.participant_user_id = (select auth.uid())
    and p.kind = 'USER'
    and p.deleted_at is null
    and p.invite_status in ('PENDING', 'ACCEPTED')
    and private.are_friends((select auth.uid()), p.user_id)
  order by p.created_at desc
  limit 100;
$$;

-- Quem confirmou participação numa conclusão, para quem pode ler a conclusão
-- (visibilidade do dono; bloqueio esconde a pessoa). Pendente e recusado não aparecem.
create function public.completion_confirmed_participants(p_completion_id uuid)
returns table (user_id uuid, username text, display_name text, avatar_path text)
language sql
stable
security definer
set search_path = ''
as $$
  select pr.id, pr.username::text, pr.display_name, pr.avatar_path
  from public.completion_participants p
  join public.game_completions c on c.id = p.completion_id and c.deleted_at is null
  join public.profiles pr on pr.id = p.participant_user_id
  where p.completion_id = p_completion_id
    and p.kind = 'USER'
    and p.invite_status = 'ACCEPTED'
    and p.deleted_at is null
    and (select auth.uid()) is not null
    and private.can_view_user_game(c.user_game_id, c.visibility)
    and not private.is_blocked((select auth.uid()), pr.id)
  order by p.created_at;
$$;

-- Contador do menu: convites de participação pendentes entram ao lado dos pedidos.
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
    )
  );
$$;

-- ---------------------------------------------------------------------------
-- 5. Grants e registro de dados pessoais
-- ---------------------------------------------------------------------------

revoke execute on all functions in schema private from public;

revoke all on function
  public.save_completion(
    uuid, uuid, public.date_precision, date, public.completion_kind, public.play_mode, uuid, integer,
    smallint, text, public.visibility, text[], boolean, uuid[]
  ),
  public.respond_participation(uuid, boolean),
  public.my_participation_invites(),
  public.completion_confirmed_participants(uuid)
from public, anon;

grant execute on function
  public.save_completion(
    uuid, uuid, public.date_precision, date, public.completion_kind, public.play_mode, uuid, integer,
    smallint, text, public.visibility, text[], boolean, uuid[]
  ),
  public.respond_participation(uuid, boolean),
  public.my_participation_invites(),
  public.completion_confirmed_participants(uuid)
to authenticated;

update private.personal_data_registry
set deletion = 'CASCADE (dono da conclusão); participação em conclusão alheia vira REMOVED antes (prepare_account_deletion); desfazer amizade ou bloquear vira GUEST com o nome da época (ADR-014, 9B)'
where table_name = 'completion_participants';
