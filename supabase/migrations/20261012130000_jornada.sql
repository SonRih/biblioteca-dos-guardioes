-- Fase 1 / Etapa 1B — biblioteca e jornada (doc 04 §6, §13, §14, §15).
--
-- Tabelas [S]: user_games, user_game_private_notes, user_game_platforms,
--   game_sessions, game_completions, completion_participants, game_moments,
--   captures, user_game_achievements.
-- Tabelas [E]: user_game_status_events, playtime_snapshots.
-- Auditoria: game_merges (escrita só por merge_game, Etapa 1C).
--
-- Escrita do cliente: INSERT/UPDATE por coluna, sempre como dono. Nunca DELETE
-- físico: a lixeira (Etapa 1C) faz exclusão lógica. Status só muda por RPC; o
-- status inicial é declarado no INSERT e gera o evento inicial (ADR-012).

-- ---------------------------------------------------------------------------
-- Funções auxiliares
-- ---------------------------------------------------------------------------

-- Visibilidade efetiva = a mais restritiva da cadeia (ADR-018). O enum é ordenado
-- de PRIVATE a PUBLIC; qualquer elemento nulo resulta em PRIVATE.
create function private.effective_visibility(variadic p_visibilities public.visibility[])
returns public.visibility
language sql
immutable
parallel safe
set search_path = ''
as $$
  select case
    when p_visibilities is null or array_position(p_visibilities, null) is not null then 'PRIVATE'::public.visibility
    else (select min(v) from unnest(p_visibilities) as v)
  end;
$$;

-- Seção "biblioteca" do perfil (user_settings é só do dono). Sem configurações → PRIVATE.
create function private.library_visibility(p_user_id uuid)
returns public.visibility
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce(
    (select s.library_visibility from public.user_settings s where s.user_id = p_user_id),
    'PRIVATE'::public.visibility
  );
$$;

-- Fuso do usuário e data local de um instante nesse fuso (ADR-031).
create function private.user_timezone(p_user_id uuid)
returns text
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce(
    (select s.timezone from public.user_settings s where s.user_id = p_user_id),
    'UTC'
  );
$$;

create function private.user_local_date(p_user_id uuid, p_at timestamptz)
returns date
language sql
stable
security definer
set search_path = ''
as $$
  select (p_at at time zone private.user_timezone(p_user_id))::date;
$$;

-- Visibilidade padrão de um tipo de item, conforme user_settings.default_*_visibility.
create function private.default_visibility(p_user_id uuid, p_kind text)
returns public.visibility
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce(
    (
      select case p_kind
        when 'game' then s.default_game_visibility
        when 'completion' then s.default_completion_visibility
        when 'moment' then s.default_moment_visibility
        when 'capture' then s.default_capture_visibility
      end
      from public.user_settings s
      where s.user_id = p_user_id
    ),
    'PRIVATE'::public.visibility
  );
$$;

-- ---------------------------------------------------------------------------
-- user_games [S] — agregado mutável da relação usuário × jogo.
-- ---------------------------------------------------------------------------

create table public.user_games (
  id uuid primary key,
  user_id uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  game_id uuid not null references public.games (id) on delete restrict,
  status public.user_game_status not null default 'BACKLOG',
  hold_reason public.hold_reason,
  status_note text,
  status_changed_at timestamptz not null default now(),
  tracking_mode public.tracking_mode not null default 'STORY',
  added_on date,
  added_precision public.date_precision not null default 'DAY',
  featured_slot smallint,
  favorite boolean not null default false,
  progress_percent smallint,
  rating smallint,
  review text,
  primary_platform_id uuid references public.platforms (id) on delete set null,
  excluded_playtime_sources public.playtime_source[] not null default '{}',
  forced_playtime_sources public.playtime_source[] not null default '{}',
  visibility public.visibility not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  client_created_at timestamptz,
  row_version integer not null default 1,
  server_seq bigint not null,
  deleted_at timestamptz,
  deleted_batch_id uuid,
  origin public.data_origin not null default 'MANUAL',
  constraint user_games_id_v7 check (private.uuid_is_v7(id)),
  -- ON_HOLD é sempre "pausa com contexto" (ADR-012); motivo só existe com ON_HOLD.
  constraint user_games_hold_reason_only_on_hold check ((status = 'ON_HOLD') = (hold_reason is not null)),
  constraint user_games_status_note_length check (char_length(status_note) <= 280),
  constraint user_games_added_partial_date check (private.is_valid_partial_date(added_on, added_precision)),
  constraint user_games_featured_slot_range check (featured_slot between 1 and 4),
  constraint user_games_progress_range check (progress_percent between 0 and 100),
  constraint user_games_rating_range check (rating between 1 and 10),
  constraint user_games_review_length check (char_length(review) <= 5000),
  constraint user_games_playtime_sources_no_nulls check (
    array_position(excluded_playtime_sources, null) is null
    and array_position(forced_playtime_sources, null) is null
  ),
  constraint user_games_deleted_batch_requires_deleted check (deleted_batch_id is null or deleted_at is not null)
);

comment on table public.user_games is
  'Jogo na biblioteca do usuário (ADR-027). A jornada se liga a user_game_id; status só muda por RPC.';

create unique index user_games_user_game_active_key on public.user_games (user_id, game_id) where deleted_at is null;
create unique index user_games_featured_slot_active_key on public.user_games (user_id, featured_slot)
  where deleted_at is null and featured_slot is not null;
create index user_games_user_status_idx on public.user_games (user_id, status);
create index user_games_user_server_seq_idx on public.user_games (user_id, server_seq);
create index user_games_game_id_idx on public.user_games (game_id);
create index user_games_primary_platform_id_idx on public.user_games (primary_platform_id);

-- Padrões do servidor e validação do jogo referenciado.
create function private.tg_user_games_before_insert()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_owner uuid;
  v_merged_into uuid;
begin
  select g.owner_user_id, g.merged_into_game_id into v_owner, v_merged_into
  from public.games g
  where g.id = new.game_id;

  if not found or (v_owner is not null and v_owner <> new.user_id) then
    -- Jogo manual de outro usuário é tratado como inexistente (sem vazar que existe).
    raise exception 'jogo não encontrado' using errcode = 'foreign_key_violation';
  end if;
  if v_merged_into is not null then
    raise exception 'jogo foi fundido em %; use o jogo de destino', v_merged_into
      using errcode = 'check_violation';
  end if;

  new.status_changed_at := pg_catalog.now();
  new.visibility := coalesce(new.visibility, private.default_visibility(new.user_id, 'game'));
  if new.added_on is null and new.added_precision = 'DAY' then
    new.added_on := private.user_local_date(new.user_id, pg_catalog.now());
  end if;
  return new;
end;
$$;

create trigger user_games_before_insert
  before insert on public.user_games
  for each row execute function private.tg_user_games_before_insert();

create trigger user_games_sync
  before insert or update on public.user_games
  for each row execute function private.tg_sync_columns();

-- ---------------------------------------------------------------------------
-- Coerência dono × pai (doc 04 §1 item 2, ADR-027): o filho pertence ao mesmo
-- usuário do user_game e não nasce sob um user_game na lixeira. Barra IDOR:
-- B não pendura dados no user_game de A.
-- ---------------------------------------------------------------------------

create function private.tg_check_user_game_parent()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user_id uuid;
  v_deleted_at timestamptz;
begin
  select ug.user_id, ug.deleted_at into v_user_id, v_deleted_at
  from public.user_games ug
  where ug.id = new.user_game_id;

  if not found or v_user_id <> new.user_id then
    raise exception 'user_game não encontrado' using errcode = 'foreign_key_violation';
  end if;
  if tg_op = 'INSERT' and v_deleted_at is not null then
    raise exception 'user_game está na lixeira' using errcode = 'P0001';
  end if;
  return new;
end;
$$;

-- Trigger de visibilidade padrão (tabelas com coluna `visibility`); argumento = tipo.
create function private.tg_default_visibility()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  new.visibility := coalesce(new.visibility, private.default_visibility(new.user_id, tg_argv[0]));
  return new;
end;
$$;

-- user_game visível ao usuário da sessão, combinando a visibilidade do item
-- (quando houver) com a do user_game e a da biblioteca. Exclui a lixeira.
create function private.can_view_user_game(
  p_user_game_id uuid,
  p_item_visibility public.visibility default 'PUBLIC'
)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.user_games ug
    where ug.id = p_user_game_id
      and ug.deleted_at is null
      and private.can_view(
        ug.user_id,
        private.effective_visibility(ug.visibility, private.library_visibility(ug.user_id), p_item_visibility),
        (select auth.uid())
      )
  );
$$;

-- ---------------------------------------------------------------------------
-- Evento inicial de status (ADR-012 item 3).
-- ---------------------------------------------------------------------------

create table public.user_game_status_events (
  id uuid primary key default private.uuid_generate_v7(),
  user_id uuid not null references public.profiles (id) on delete cascade,
  user_game_id uuid not null references public.user_games (id) on delete cascade,
  from_status public.user_game_status,
  to_status public.user_game_status not null,
  hold_reason public.hold_reason,
  note text,
  occurred_at timestamptz not null default now(),
  local_date date,
  date_precision public.date_precision not null default 'DAY',
  created_at timestamptz not null default now(),
  server_seq bigint not null,
  origin public.data_origin not null default 'MANUAL',
  constraint user_game_status_events_id_v7 check (private.uuid_is_v7(id)),
  constraint user_game_status_events_hold_reason_only_on_hold check ((to_status = 'ON_HOLD') = (hold_reason is not null)),
  constraint user_game_status_events_note_length check (char_length(note) <= 280),
  constraint user_game_status_events_partial_date check (private.is_valid_partial_date(local_date, date_precision))
);

comment on table public.user_game_status_events is
  'Histórico imutável de status [E] (ADR-012). Escrito só pelo servidor (trigger/RPC).';

create index user_game_status_events_user_local_date_idx on public.user_game_status_events (user_id, local_date);
create index user_game_status_events_user_game_occurred_idx on public.user_game_status_events (user_game_id, occurred_at);
create index user_game_status_events_user_server_seq_idx on public.user_game_status_events (user_id, server_seq);

create trigger user_game_status_events_insert
  before insert on public.user_game_status_events
  for each row execute function private.tg_event_insert();
create trigger user_game_status_events_immutable
  before update or delete on public.user_game_status_events
  for each row execute function private.tg_event_immutable();
create trigger user_game_status_events_parent
  before insert on public.user_game_status_events
  for each row execute function private.tg_check_user_game_parent();

create function private.tg_user_games_initial_status_event()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.user_game_status_events (
    user_id, user_game_id, from_status, to_status, hold_reason, note,
    occurred_at, local_date, date_precision, origin
  ) values (
    new.user_id, new.id, null, new.status, new.hold_reason, new.status_note,
    new.status_changed_at, private.user_local_date(new.user_id, new.status_changed_at), 'DAY', new.origin
  );
  return null;
end;
$$;

create trigger user_games_initial_status_event
  after insert on public.user_games
  for each row execute function private.tg_user_games_initial_status_event();

-- ---------------------------------------------------------------------------
-- user_game_private_notes [S] — somente o dono, nunca exposta (ADR-018).
-- ---------------------------------------------------------------------------

create table public.user_game_private_notes (
  id uuid primary key,
  user_id uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  user_game_id uuid not null references public.user_games (id) on delete cascade,
  body text not null default '',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  client_created_at timestamptz,
  row_version integer not null default 1,
  server_seq bigint not null,
  deleted_at timestamptz,
  deleted_batch_id uuid,
  origin public.data_origin not null default 'MANUAL',
  constraint user_game_private_notes_id_v7 check (private.uuid_is_v7(id)),
  constraint user_game_private_notes_user_game_key unique (user_game_id),
  constraint user_game_private_notes_body_length check (char_length(body) <= 10000),
  constraint user_game_private_notes_deleted_batch check (deleted_batch_id is null or deleted_at is not null)
);

create index user_game_private_notes_user_server_seq_idx on public.user_game_private_notes (user_id, server_seq);

-- ---------------------------------------------------------------------------
-- user_game_platforms [S] — onde o usuário tem/joga o jogo.
-- ---------------------------------------------------------------------------

create table public.user_game_platforms (
  id uuid primary key,
  user_id uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  user_game_id uuid not null references public.user_games (id) on delete cascade,
  platform_id uuid not null references public.platforms (id) on delete restrict,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  client_created_at timestamptz,
  row_version integer not null default 1,
  server_seq bigint not null,
  deleted_at timestamptz,
  deleted_batch_id uuid,
  origin public.data_origin not null default 'MANUAL',
  constraint user_game_platforms_id_v7 check (private.uuid_is_v7(id)),
  constraint user_game_platforms_deleted_batch check (deleted_batch_id is null or deleted_at is not null)
);

create unique index user_game_platforms_active_key on public.user_game_platforms (user_game_id, platform_id)
  where deleted_at is null;
create index user_game_platforms_user_server_seq_idx on public.user_game_platforms (user_id, server_seq);
create index user_game_platforms_platform_id_idx on public.user_game_platforms (platform_id);

-- ---------------------------------------------------------------------------
-- game_sessions [S] — intervalos datados e aditivos (ADR-016, ADR-031).
-- ---------------------------------------------------------------------------

create table public.game_sessions (
  id uuid primary key,
  user_id uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  user_game_id uuid not null references public.user_games (id) on delete cascade,
  local_date date not null,
  tz text not null,
  started_at timestamptz,
  ended_at timestamptz,
  duration_seconds integer not null,
  platform_id uuid references public.platforms (id) on delete set null,
  note text,
  source public.session_source not null default 'MANUAL',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  client_created_at timestamptz,
  row_version integer not null default 1,
  server_seq bigint not null,
  deleted_at timestamptz,
  deleted_batch_id uuid,
  origin public.data_origin not null default 'MANUAL',
  constraint game_sessions_id_v7 check (private.uuid_is_v7(id)),
  constraint game_sessions_tz_iana check (private.is_valid_timezone(tz)),
  constraint game_sessions_interval check (ended_at >= started_at),
  constraint game_sessions_duration_range check (duration_seconds between 1 and 86400),
  constraint game_sessions_note_length check (char_length(note) <= 1000),
  constraint game_sessions_deleted_batch check (deleted_batch_id is null or deleted_at is not null)
);

create index game_sessions_user_local_date_idx on public.game_sessions (user_id, local_date);
create index game_sessions_user_game_local_date_idx on public.game_sessions (user_game_id, local_date);
create index game_sessions_user_server_seq_idx on public.game_sessions (user_id, server_seq);
create index game_sessions_platform_id_idx on public.game_sessions (platform_id);

-- local_date/tz gravados na criação: se o cliente não enviar, usa o fuso atual do
-- usuário e o início da sessão (ou agora). Mudar o fuso depois não move a jogada.
create function private.tg_game_sessions_local_date()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  new.tz := coalesce(new.tz, private.user_timezone(new.user_id));
  if not private.is_valid_timezone(new.tz) then
    raise exception 'fuso inválido: %', new.tz using errcode = 'check_violation';
  end if;
  new.local_date := coalesce(
    new.local_date,
    (coalesce(new.started_at, pg_catalog.now()) at time zone new.tz)::date
  );
  return new;
end;
$$;

create trigger game_sessions_local_date
  before insert on public.game_sessions
  for each row execute function private.tg_game_sessions_local_date();

-- ---------------------------------------------------------------------------
-- playtime_snapshots [E] — "a fonte X reportou T em Y" (ADR-016).
-- ---------------------------------------------------------------------------

create table public.playtime_snapshots (
  id uuid primary key,
  user_id uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  user_game_id uuid not null references public.user_games (id) on delete cascade,
  source public.playtime_source not null,
  total_seconds bigint not null,
  as_of timestamptz not null default now(),
  as_of_date date not null generated always as ((as_of at time zone 'UTC')::date) stored,
  created_at timestamptz not null default now(),
  server_seq bigint not null,
  origin public.data_origin not null default 'MANUAL',
  constraint playtime_snapshots_id_v7 check (private.uuid_is_v7(id)),
  constraint playtime_snapshots_total_non_negative check (total_seconds >= 0),
  constraint playtime_snapshots_one_per_day_key unique (user_game_id, source, as_of_date)
);

create index playtime_snapshots_user_server_seq_idx on public.playtime_snapshots (user_id, server_seq);

create trigger playtime_snapshots_insert
  before insert on public.playtime_snapshots
  for each row execute function private.tg_event_insert();
create trigger playtime_snapshots_immutable
  before update or delete on public.playtime_snapshots
  for each row execute function private.tg_event_immutable();

-- ---------------------------------------------------------------------------
-- game_completions [S] — uma linha por conclusão (ADR-013). Ordinal derivado.
-- ---------------------------------------------------------------------------

create table public.game_completions (
  id uuid primary key,
  user_id uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  user_game_id uuid not null references public.user_games (id) on delete cascade,
  completed_on date,
  date_precision public.date_precision not null,
  started_on date,
  started_precision public.date_precision not null default 'UNKNOWN',
  kind public.completion_kind not null default 'MAIN',
  mode public.play_mode not null default 'SOLO',
  platform_id uuid references public.platforms (id) on delete set null,
  duration_seconds integer,
  rating smallint,
  notes text,
  visibility public.visibility not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  client_created_at timestamptz,
  row_version integer not null default 1,
  server_seq bigint not null,
  deleted_at timestamptz,
  deleted_batch_id uuid,
  origin public.data_origin not null default 'MANUAL',
  constraint game_completions_id_v7 check (private.uuid_is_v7(id)),
  constraint game_completions_completed_partial_date check (private.is_valid_partial_date(completed_on, date_precision)),
  constraint game_completions_started_partial_date check (private.is_valid_partial_date(started_on, started_precision)),
  constraint game_completions_started_before_completed check (
    not (date_precision = 'DAY' and started_precision = 'DAY') or started_on <= completed_on
  ),
  constraint game_completions_duration_positive check (duration_seconds > 0),
  constraint game_completions_rating_range check (rating between 1 and 10),
  constraint game_completions_notes_length check (char_length(notes) <= 5000),
  constraint game_completions_deleted_batch check (deleted_batch_id is null or deleted_at is not null)
);

create index game_completions_user_completed_on_idx on public.game_completions (user_id, completed_on);
create index game_completions_user_game_completed_on_idx on public.game_completions (user_game_id, completed_on);
create index game_completions_user_server_seq_idx on public.game_completions (user_id, server_seq);
create index game_completions_platform_id_idx on public.game_completions (platform_id);

-- ---------------------------------------------------------------------------
-- Invariante: COMPLETED exige ao menos uma conclusão ativa (ADR-012).
-- Constraint trigger diferida: a RPC pode mudar status e conclusões na mesma
-- transação; a checagem roda no COMMIT.
-- ---------------------------------------------------------------------------

create function private.assert_completed_has_completion(p_user_game_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if exists (
    select 1
    from public.user_games ug
    where ug.id = p_user_game_id
      and ug.status = 'COMPLETED'
      and ug.deleted_at is null
      and not exists (
        select 1 from public.game_completions c
        where c.user_game_id = ug.id and c.deleted_at is null
      )
  ) then
    raise exception 'status COMPLETED exige ao menos uma conclusão ativa' using errcode = 'check_violation';
  end if;
end;
$$;

create function private.tg_user_games_completed_invariant()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform private.assert_completed_has_completion(new.id);
  return null;
end;
$$;

create function private.tg_game_completions_completed_invariant()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform private.assert_completed_has_completion(old.user_game_id);
  return null;
end;
$$;

create constraint trigger user_games_completed_invariant
  after insert or update of status, deleted_at on public.user_games
  deferrable initially deferred
  for each row execute function private.tg_user_games_completed_invariant();

create constraint trigger game_completions_completed_invariant
  after update of deleted_at, user_game_id or delete on public.game_completions
  deferrable initially deferred
  for each row execute function private.tg_game_completions_completed_invariant();

-- ---------------------------------------------------------------------------
-- completion_participants [S] — Fase 1: só GUEST (ADR-014). Dado privado do dono.
-- ---------------------------------------------------------------------------

create table public.completion_participants (
  id uuid primary key,
  user_id uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  completion_id uuid not null references public.game_completions (id) on delete cascade,
  kind public.participant_kind not null,
  participant_user_id uuid references public.profiles (id) on delete set null,
  display_name text,
  invite_status public.participant_status,
  responded_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  client_created_at timestamptz,
  row_version integer not null default 1,
  server_seq bigint not null,
  deleted_at timestamptz,
  deleted_batch_id uuid,
  origin public.data_origin not null default 'MANUAL',
  constraint completion_participants_id_v7 check (private.uuid_is_v7(id)),
  constraint completion_participants_kind_shape check (
    case kind
      when 'USER' then participant_user_id is not null and invite_status is not null
      when 'GUEST' then display_name is not null and participant_user_id is null and invite_status is null
      when 'REMOVED' then participant_user_id is null and display_name is null
    end
  ),
  constraint completion_participants_display_name_format check (
    char_length(display_name) between 1 and 80
    and display_name = btrim(display_name)
    and display_name !~ '[[:cntrl:]]'
  ),
  constraint completion_participants_user_key unique (completion_id, participant_user_id),
  constraint completion_participants_deleted_batch check (deleted_batch_id is null or deleted_at is not null)
);

create index completion_participants_user_server_seq_idx on public.completion_participants (user_id, server_seq);
create index completion_participants_participant_user_id_idx on public.completion_participants (participant_user_id);

-- O participante pertence ao dono da conclusão e não nasce sob conclusão na lixeira.
create function private.tg_check_completion_parent()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user_id uuid;
  v_deleted_at timestamptz;
begin
  select c.user_id, c.deleted_at into v_user_id, v_deleted_at
  from public.game_completions c
  where c.id = new.completion_id;

  if not found or v_user_id <> new.user_id then
    raise exception 'conclusão não encontrada' using errcode = 'foreign_key_violation';
  end if;
  if tg_op = 'INSERT' and v_deleted_at is not null then
    raise exception 'conclusão está na lixeira' using errcode = 'P0001';
  end if;
  return new;
end;
$$;

-- ---------------------------------------------------------------------------
-- game_moments [S] — momentos e marcos (ADR-015).
-- ---------------------------------------------------------------------------

create table public.game_moments (
  id uuid primary key,
  user_id uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  user_game_id uuid not null references public.user_games (id) on delete cascade,
  type public.moment_type not null default 'MOMENT',
  title text,
  body text,
  occurred_on date,
  date_precision public.date_precision not null,
  visibility public.visibility not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  client_created_at timestamptz,
  row_version integer not null default 1,
  server_seq bigint not null,
  deleted_at timestamptz,
  deleted_batch_id uuid,
  origin public.data_origin not null default 'MANUAL',
  constraint game_moments_id_v7 check (private.uuid_is_v7(id)),
  constraint game_moments_title_length check (char_length(title) <= 120),
  constraint game_moments_body_length check (char_length(body) <= 5000),
  constraint game_moments_has_content check (title is not null or body is not null),
  constraint game_moments_partial_date check (private.is_valid_partial_date(occurred_on, date_precision)),
  constraint game_moments_deleted_batch check (deleted_batch_id is null or deleted_at is not null)
);

create index game_moments_user_occurred_on_idx on public.game_moments (user_id, occurred_on);
create index game_moments_user_game_id_idx on public.game_moments (user_game_id);
create index game_moments_user_server_seq_idx on public.game_moments (user_id, server_seq);

-- ---------------------------------------------------------------------------
-- captures [S] — só as enviadas pelo usuário (doc 06 §6). O caminho no Storage é
-- gerado pelo servidor a partir do id e do tipo: {user_id}/captures/{id}.{ext}.
-- Limite de 10 MB e tipos JPEG/PNG/WebP (decisão da Fase 1), também no bucket (1C).
-- ---------------------------------------------------------------------------

create table public.captures (
  id uuid primary key,
  user_id uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  user_game_id uuid not null references public.user_games (id) on delete cascade,
  completion_id uuid references public.game_completions (id) on delete set null,
  moment_id uuid references public.game_moments (id) on delete set null,
  storage_path text not null,
  mime_type text not null,
  size_bytes integer not null,
  width integer,
  height integer,
  caption text,
  taken_on date,
  date_precision public.date_precision not null,
  visibility public.visibility not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  client_created_at timestamptz,
  row_version integer not null default 1,
  server_seq bigint not null,
  deleted_at timestamptz,
  deleted_batch_id uuid,
  origin public.data_origin not null default 'MANUAL',
  constraint captures_id_v7 check (private.uuid_is_v7(id)),
  constraint captures_storage_path_key unique (storage_path),
  constraint captures_mime_type_allowed check (mime_type in ('image/jpeg', 'image/png', 'image/webp')),
  constraint captures_size_range check (size_bytes between 1 and 10485760),
  constraint captures_dimensions_positive check (width > 0 and height > 0),
  constraint captures_caption_length check (char_length(caption) <= 500),
  constraint captures_partial_date check (private.is_valid_partial_date(taken_on, date_precision)),
  constraint captures_deleted_batch check (deleted_batch_id is null or deleted_at is not null)
);

create index captures_user_taken_on_idx on public.captures (user_id, taken_on);
create index captures_user_game_id_idx on public.captures (user_game_id);
create index captures_user_server_seq_idx on public.captures (user_id, server_seq);
create index captures_completion_id_idx on public.captures (completion_id);
create index captures_moment_id_idx on public.captures (moment_id);

create function private.tg_captures_before_write()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if tg_op = 'INSERT' then
    new.storage_path := new.user_id::text || '/captures/' || new.id::text || '.' ||
      case new.mime_type
        when 'image/jpeg' then 'jpg'
        when 'image/png' then 'png'
        when 'image/webp' then 'webp'
        else 'bin' -- barrado pelo CHECK de mime_type
      end;
  elsif new.storage_path is distinct from old.storage_path then
    raise exception 'storage_path é imutável' using errcode = 'P0001';
  end if;

  -- Conclusão e momento vinculados precisam ser do mesmo user_game.
  if new.completion_id is not null and not exists (
    select 1 from public.game_completions c
    where c.id = new.completion_id and c.user_game_id = new.user_game_id
  ) then
    raise exception 'conclusão não pertence a este jogo' using errcode = 'foreign_key_violation';
  end if;
  if new.moment_id is not null and not exists (
    select 1 from public.game_moments m
    where m.id = new.moment_id and m.user_game_id = new.user_game_id
  ) then
    raise exception 'momento não pertence a este jogo' using errcode = 'foreign_key_violation';
  end if;
  return new;
end;
$$;

-- ---------------------------------------------------------------------------
-- user_game_achievements [S] — conquistas DO JOGO (ADR-027). Na Fase 1 só
-- manuais; a fase de Integrações troca o CHECK por "custom_name ou game_achievement_id".
-- ---------------------------------------------------------------------------

create table public.user_game_achievements (
  id uuid primary key,
  user_id uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  user_game_id uuid not null references public.user_games (id) on delete cascade,
  custom_name text,
  description text,
  unlocked_on date,
  date_precision public.date_precision not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  client_created_at timestamptz,
  row_version integer not null default 1,
  server_seq bigint not null,
  deleted_at timestamptz,
  deleted_batch_id uuid,
  origin public.data_origin not null default 'MANUAL',
  constraint user_game_achievements_id_v7 check (private.uuid_is_v7(id)),
  constraint user_game_achievements_custom_name_required check (custom_name is not null),
  constraint user_game_achievements_custom_name_length check (char_length(btrim(custom_name)) between 1 and 200),
  constraint user_game_achievements_description_length check (char_length(description) <= 1000),
  constraint user_game_achievements_partial_date check (private.is_valid_partial_date(unlocked_on, date_precision)),
  constraint user_game_achievements_deleted_batch check (deleted_batch_id is null or deleted_at is not null)
);

create index user_game_achievements_user_game_id_idx on public.user_game_achievements (user_game_id);
create index user_game_achievements_user_server_seq_idx on public.user_game_achievements (user_id, server_seq);

-- ---------------------------------------------------------------------------
-- game_merges — auditoria de fusões (ADR-011). Escrita só por merge_game (1C).
-- ---------------------------------------------------------------------------

create table public.game_merges (
  id uuid primary key default private.uuid_generate_v7(),
  user_id uuid not null references public.profiles (id) on delete cascade,
  from_game_id uuid not null references public.games (id) on delete restrict,
  to_game_id uuid not null references public.games (id) on delete restrict,
  kept_user_game_id uuid references public.user_games (id) on delete set null,
  discarded_user_game_id uuid,
  merged_at timestamptz not null default now(),
  reverted_at timestamptz,
  constraint game_merges_id_v7 check (private.uuid_is_v7(id)),
  constraint game_merges_distinct_games check (from_game_id <> to_game_id)
);

create index game_merges_user_id_idx on public.game_merges (user_id, merged_at);
create index game_merges_from_game_id_idx on public.game_merges (from_game_id);
create index game_merges_to_game_id_idx on public.game_merges (to_game_id);
create index game_merges_kept_user_game_id_idx on public.game_merges (kept_user_game_id);

-- ---------------------------------------------------------------------------
-- Triggers comuns das tabelas [S] filhas de user_games.
-- ---------------------------------------------------------------------------

create trigger user_game_private_notes_parent before insert or update of user_game_id on public.user_game_private_notes
  for each row execute function private.tg_check_user_game_parent();
create trigger user_game_private_notes_sync before insert or update on public.user_game_private_notes
  for each row execute function private.tg_sync_columns();

create trigger user_game_platforms_parent before insert or update of user_game_id on public.user_game_platforms
  for each row execute function private.tg_check_user_game_parent();
create trigger user_game_platforms_sync before insert or update on public.user_game_platforms
  for each row execute function private.tg_sync_columns();

create trigger game_sessions_parent before insert or update of user_game_id on public.game_sessions
  for each row execute function private.tg_check_user_game_parent();
create trigger game_sessions_sync before insert or update on public.game_sessions
  for each row execute function private.tg_sync_columns();

create trigger playtime_snapshots_parent before insert on public.playtime_snapshots
  for each row execute function private.tg_check_user_game_parent();

create trigger game_completions_parent before insert or update of user_game_id on public.game_completions
  for each row execute function private.tg_check_user_game_parent();
create trigger game_completions_default_visibility before insert on public.game_completions
  for each row execute function private.tg_default_visibility('completion');
create trigger game_completions_sync before insert or update on public.game_completions
  for each row execute function private.tg_sync_columns();

create trigger completion_participants_parent before insert or update of completion_id on public.completion_participants
  for each row execute function private.tg_check_completion_parent();
create trigger completion_participants_sync before insert or update on public.completion_participants
  for each row execute function private.tg_sync_columns();

create trigger game_moments_parent before insert or update of user_game_id on public.game_moments
  for each row execute function private.tg_check_user_game_parent();
create trigger game_moments_default_visibility before insert on public.game_moments
  for each row execute function private.tg_default_visibility('moment');
create trigger game_moments_sync before insert or update on public.game_moments
  for each row execute function private.tg_sync_columns();

create trigger captures_parent before insert or update of user_game_id on public.captures
  for each row execute function private.tg_check_user_game_parent();
create trigger captures_default_visibility before insert on public.captures
  for each row execute function private.tg_default_visibility('capture');
create trigger captures_before_write before insert or update on public.captures
  for each row execute function private.tg_captures_before_write();
create trigger captures_sync before insert or update on public.captures
  for each row execute function private.tg_sync_columns();

create trigger user_game_achievements_parent before insert or update of user_game_id on public.user_game_achievements
  for each row execute function private.tg_check_user_game_parent();
create trigger user_game_achievements_sync before insert or update on public.user_game_achievements
  for each row execute function private.tg_sync_columns();

-- Nenhuma função interna executável por PUBLIC (ADR-030, ADR-038).
revoke execute on all functions in schema private from public;

grant execute on function
  private.effective_visibility(public.visibility[]),
  private.library_visibility(uuid),
  private.can_view_user_game(uuid, public.visibility)
to anon, authenticated, service_role;

-- ---------------------------------------------------------------------------
-- RLS e grants (ADR-018, ADR-030, ADR-038).
-- Leitura: dono vê tudo (inclusive a lixeira); terceiros só itens ativos de
-- user_games ativos, pela visibilidade efetiva (item ∧ user_game ∧ biblioteca).
-- Escrita do cliente: só como dono, só nas colunas concedidas, nunca DELETE.
-- ---------------------------------------------------------------------------

alter table public.user_games enable row level security;
alter table public.user_game_private_notes enable row level security;
alter table public.user_game_platforms enable row level security;
alter table public.user_game_status_events enable row level security;
alter table public.game_sessions enable row level security;
alter table public.playtime_snapshots enable row level security;
alter table public.game_completions enable row level security;
alter table public.completion_participants enable row level security;
alter table public.game_moments enable row level security;
alter table public.captures enable row level security;
alter table public.user_game_achievements enable row level security;
alter table public.game_merges enable row level security;

revoke all on table
  public.user_games,
  public.user_game_private_notes,
  public.user_game_platforms,
  public.user_game_status_events,
  public.game_sessions,
  public.playtime_snapshots,
  public.game_completions,
  public.completion_participants,
  public.game_moments,
  public.captures,
  public.user_game_achievements,
  public.game_merges
from anon, authenticated;

-- user_games --------------------------------------------------------------------

grant select on table public.user_games to anon, authenticated;
grant insert (
  id, user_id, game_id, status, hold_reason, status_note, tracking_mode, added_on, added_precision,
  featured_slot, favorite, progress_percent, rating, review, primary_platform_id,
  excluded_playtime_sources, forced_playtime_sources, visibility, client_created_at
) on table public.user_games to authenticated;
grant update (
  tracking_mode, added_on, added_precision, featured_slot, favorite, progress_percent, rating, review,
  primary_platform_id, excluded_playtime_sources, forced_playtime_sources, visibility
) on table public.user_games to authenticated;

create policy user_games_select on public.user_games
  for select to anon, authenticated
  using (
    user_id = (select auth.uid())
    or (
      deleted_at is null
      and private.can_view(
        user_id,
        private.effective_visibility(visibility, private.library_visibility(user_id)),
        (select auth.uid())
      )
    )
  );

create policy user_games_insert_own on public.user_games
  for insert to authenticated
  with check (user_id = (select auth.uid()));

create policy user_games_update_own on public.user_games
  for update to authenticated
  using (user_id = (select auth.uid()) and deleted_at is null)
  with check (user_id = (select auth.uid()));

-- user_game_private_notes: só o dono, nunca terceiros ------------------------------

grant select on table public.user_game_private_notes to authenticated;
grant insert (id, user_id, user_game_id, body, client_created_at) on table public.user_game_private_notes to authenticated;
grant update (body) on table public.user_game_private_notes to authenticated;

create policy user_game_private_notes_select_own on public.user_game_private_notes
  for select to authenticated
  using (user_id = (select auth.uid()));

create policy user_game_private_notes_insert_own on public.user_game_private_notes
  for insert to authenticated
  with check (user_id = (select auth.uid()));

create policy user_game_private_notes_update_own on public.user_game_private_notes
  for update to authenticated
  using (user_id = (select auth.uid()) and deleted_at is null)
  with check (user_id = (select auth.uid()));

-- user_game_platforms --------------------------------------------------------------

grant select on table public.user_game_platforms to anon, authenticated;
grant insert (id, user_id, user_game_id, platform_id, client_created_at) on table public.user_game_platforms to authenticated;

create policy user_game_platforms_select on public.user_game_platforms
  for select to anon, authenticated
  using (
    user_id = (select auth.uid())
    or (deleted_at is null and private.can_view_user_game(user_game_id))
  );

create policy user_game_platforms_insert_own on public.user_game_platforms
  for insert to authenticated
  with check (user_id = (select auth.uid()));

-- user_game_status_events: somente leitura para o cliente ---------------------------

grant select on table public.user_game_status_events to anon, authenticated;

create policy user_game_status_events_select on public.user_game_status_events
  for select to anon, authenticated
  using (user_id = (select auth.uid()) or private.can_view_user_game(user_game_id));

-- game_sessions --------------------------------------------------------------------

grant select on table public.game_sessions to anon, authenticated;
grant insert (
  id, user_id, user_game_id, local_date, tz, started_at, ended_at, duration_seconds, platform_id, note,
  client_created_at
) on table public.game_sessions to authenticated;
grant update (
  local_date, tz, started_at, ended_at, duration_seconds, platform_id, note
) on table public.game_sessions to authenticated;

create policy game_sessions_select on public.game_sessions
  for select to anon, authenticated
  using (
    user_id = (select auth.uid())
    or (deleted_at is null and private.can_view_user_game(user_game_id))
  );

create policy game_sessions_insert_own on public.game_sessions
  for insert to authenticated
  with check (user_id = (select auth.uid()));

create policy game_sessions_update_own on public.game_sessions
  for update to authenticated
  using (user_id = (select auth.uid()) and deleted_at is null)
  with check (user_id = (select auth.uid()));

-- playtime_snapshots: o cliente só declara o total MANUAL (integrações são do servidor)

grant select on table public.playtime_snapshots to anon, authenticated;
grant insert (id, user_id, user_game_id, source, total_seconds, as_of) on table public.playtime_snapshots to authenticated;

create policy playtime_snapshots_select on public.playtime_snapshots
  for select to anon, authenticated
  using (user_id = (select auth.uid()) or private.can_view_user_game(user_game_id));

create policy playtime_snapshots_insert_own_manual on public.playtime_snapshots
  for insert to authenticated
  with check (user_id = (select auth.uid()) and source = 'MANUAL');

-- game_completions ------------------------------------------------------------------

grant select on table public.game_completions to anon, authenticated;
grant insert (
  id, user_id, user_game_id, completed_on, date_precision, started_on, started_precision, kind, mode,
  platform_id, duration_seconds, rating, notes, visibility, client_created_at
) on table public.game_completions to authenticated;
grant update (
  completed_on, date_precision, started_on, started_precision, kind, mode, platform_id, duration_seconds,
  rating, notes, visibility
) on table public.game_completions to authenticated;

create policy game_completions_select on public.game_completions
  for select to anon, authenticated
  using (
    user_id = (select auth.uid())
    or (deleted_at is null and private.can_view_user_game(user_game_id, visibility))
  );

create policy game_completions_insert_own on public.game_completions
  for insert to authenticated
  with check (user_id = (select auth.uid()));

create policy game_completions_update_own on public.game_completions
  for update to authenticated
  using (user_id = (select auth.uid()) and deleted_at is null)
  with check (user_id = (select auth.uid()));

-- completion_participants: participante por nome é dado privado do dono (ADR-014,
-- doc 06 §3.1). Fase 1: o cliente só cria GUEST.

grant select on table public.completion_participants to authenticated;
grant insert (id, user_id, completion_id, kind, display_name, client_created_at)
  on table public.completion_participants to authenticated;
grant update (display_name) on table public.completion_participants to authenticated;

create policy completion_participants_select_own on public.completion_participants
  for select to authenticated
  using (user_id = (select auth.uid()));

create policy completion_participants_insert_own_guest on public.completion_participants
  for insert to authenticated
  with check (user_id = (select auth.uid()) and kind = 'GUEST');

create policy completion_participants_update_own on public.completion_participants
  for update to authenticated
  using (user_id = (select auth.uid()) and deleted_at is null)
  with check (user_id = (select auth.uid()));

-- game_moments ----------------------------------------------------------------------

grant select on table public.game_moments to anon, authenticated;
grant insert (
  id, user_id, user_game_id, type, title, body, occurred_on, date_precision, visibility, client_created_at
) on table public.game_moments to authenticated;
grant update (type, title, body, occurred_on, date_precision, visibility) on table public.game_moments to authenticated;

create policy game_moments_select on public.game_moments
  for select to anon, authenticated
  using (
    user_id = (select auth.uid())
    or (deleted_at is null and private.can_view_user_game(user_game_id, visibility))
  );

create policy game_moments_insert_own on public.game_moments
  for insert to authenticated
  with check (user_id = (select auth.uid()));

create policy game_moments_update_own on public.game_moments
  for update to authenticated
  using (user_id = (select auth.uid()) and deleted_at is null)
  with check (user_id = (select auth.uid()));

-- captures --------------------------------------------------------------------------

grant select on table public.captures to anon, authenticated;
grant insert (
  id, user_id, user_game_id, completion_id, moment_id, mime_type, size_bytes, width, height, caption,
  taken_on, date_precision, visibility, client_created_at
) on table public.captures to authenticated;
grant update (completion_id, moment_id, caption, taken_on, date_precision, visibility)
  on table public.captures to authenticated;

create policy captures_select on public.captures
  for select to anon, authenticated
  using (
    user_id = (select auth.uid())
    or (deleted_at is null and private.can_view_user_game(user_game_id, visibility))
  );

create policy captures_insert_own on public.captures
  for insert to authenticated
  with check (user_id = (select auth.uid()));

create policy captures_update_own on public.captures
  for update to authenticated
  using (user_id = (select auth.uid()) and deleted_at is null)
  with check (user_id = (select auth.uid()));

-- user_game_achievements -------------------------------------------------------------

grant select on table public.user_game_achievements to anon, authenticated;
grant insert (
  id, user_id, user_game_id, custom_name, description, unlocked_on, date_precision, client_created_at
) on table public.user_game_achievements to authenticated;
grant update (custom_name, description, unlocked_on, date_precision)
  on table public.user_game_achievements to authenticated;

create policy user_game_achievements_select on public.user_game_achievements
  for select to anon, authenticated
  using (
    user_id = (select auth.uid())
    or (deleted_at is null and private.can_view_user_game(user_game_id))
  );

create policy user_game_achievements_insert_own on public.user_game_achievements
  for insert to authenticated
  with check (user_id = (select auth.uid()));

create policy user_game_achievements_update_own on public.user_game_achievements
  for update to authenticated
  using (user_id = (select auth.uid()) and deleted_at is null)
  with check (user_id = (select auth.uid()));

-- game_merges: o dono lê as próprias fusões ---------------------------------------------

grant select on table public.game_merges to authenticated;

create policy game_merges_select_own on public.game_merges
  for select to authenticated
  using (user_id = (select auth.uid()));

-- games: jogo manual também é legível por quem pode ver um user_game que o
-- referencia (doc 04 §4). A subconsulta aplica a RLS de user_games.
create policy games_select_manual_via_user_game on public.games
  for select to anon, authenticated
  using (
    owner_user_id is not null
    and exists (select 1 from public.user_games ug where ug.game_id = games.id)
  );
