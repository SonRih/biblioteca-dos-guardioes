-- Fase 1 / Etapa 1A — conta (doc 04 §5, ADR-018, ADR-030, ADR-037).
--
-- Tabelas: profiles (cartão mínimo), profile_bios, user_settings, user_roles.
-- Funções: has_role, are_friends, can_view, profile_visibility.
-- Trigger: cadastro em auth.users cria perfil, bio vazia e configurações (tudo PRIVATE).
--
-- Grants: as tabelas de `public` recebem do Supabase grants amplos para anon e
-- authenticated por padrão. Aqui tudo é revogado e concedido de forma explícita,
-- por coluna onde há escrita (ADR-030, ADR-038).

-- ---------------------------------------------------------------------------
-- profiles — cartão mínimo, legível por autenticados (ADR-018 item 6).
-- Não tem colunas privadas: a bio vive em profile_bios (ADR-037).
-- ---------------------------------------------------------------------------

create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  username extensions.citext not null,
  display_name text not null,
  avatar_path text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint profiles_username_key unique (username),
  -- Comparação como text: o operador ~ de citext ignora maiúsculas.
  constraint profiles_username_format check (username::text ~ '^[a-z0-9_]{3,30}$'),
  constraint profiles_display_name_format check (
    char_length(display_name) between 1 and 60
    and display_name = btrim(display_name)
    and display_name !~ '[[:cntrl:]]'
  ),
  -- Storage: {user_id}/avatar/{arquivo} (ADR-030).
  constraint profiles_avatar_path_format check (
    avatar_path ~ ('^' || id::text || '/avatar/[A-Za-z0-9_-]+(\.[A-Za-z0-9]+)?$')
    and char_length(avatar_path) <= 200
  )
);

comment on table public.profiles is
  'Cartão mínimo do usuário (ADR-018/037). Sem e-mail e sem colunas privadas.';

create trigger profiles_touch_timestamps
  before insert or update on public.profiles
  for each row execute function private.tg_touch_timestamps();

-- ---------------------------------------------------------------------------
-- profile_bios — bio, visível conforme user_settings.profile_visibility (ADR-037).
-- ---------------------------------------------------------------------------

create table public.profile_bios (
  user_id uuid primary key references public.profiles (id) on delete cascade,
  bio text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint profile_bios_bio_length check (char_length(bio) <= 500)
);

comment on table public.profile_bios is
  'Bio do perfil, texto puro (ADR-030). Linha criada no cadastro; visibilidade de profile_visibility.';

create trigger profile_bios_touch_timestamps
  before insert or update on public.profile_bios
  for each row execute function private.tg_touch_timestamps();

-- ---------------------------------------------------------------------------
-- user_settings — somente o dono. Padrões PRIVATE (ADR-018, ADR-035).
-- ---------------------------------------------------------------------------

create table public.user_settings (
  user_id uuid primary key references public.profiles (id) on delete cascade,
  timezone text not null default 'America/Sao_Paulo',
  locale text not null default 'pt-BR',
  currency char(3) not null default 'BRL',
  profile_visibility public.visibility not null default 'PRIVATE',
  library_visibility public.visibility not null default 'PRIVATE',
  default_game_visibility public.visibility not null default 'PRIVATE',
  default_completion_visibility public.visibility not null default 'PRIVATE',
  default_moment_visibility public.visibility not null default 'PRIVATE',
  default_capture_visibility public.visibility not null default 'PRIVATE',
  stats_visibility public.visibility not null default 'PRIVATE',
  achievements_visibility public.visibility not null default 'PRIVATE',
  wishlist_visibility public.visibility not null default 'PRIVATE',
  onboarding_completed_at timestamptz,
  updated_at timestamptz not null default now(),
  row_version integer not null default 1,
  server_seq bigint not null, -- definido pelo trigger user_settings_sync
  constraint user_settings_timezone_iana check (private.is_valid_timezone(timezone)),
  constraint user_settings_locale_format check (locale ~ '^[a-z]{2,3}(-[A-Z]{2})?$'),
  constraint user_settings_currency_format check (currency ~ '^[A-Z]{3}$')
);

comment on table public.user_settings is 'Preferências e visibilidades do usuário. Somente o dono.';

-- user_settings tem só parte das colunas [S] (sem id/created_at): trigger próprio.
create function private.tg_user_settings_sync()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if tg_op = 'INSERT' then
    new.row_version := 1;
  else
    if new.user_id is distinct from old.user_id then
      raise exception 'user_id é imutável (public.user_settings)' using errcode = 'P0001';
    end if;
    new.row_version := old.row_version + 1;
  end if;
  new.updated_at := pg_catalog.now();
  new.server_seq := pg_catalog.nextval('private.sync_seq');
  return new;
end;
$$;

create trigger user_settings_sync
  before insert or update on public.user_settings
  for each row execute function private.tg_user_settings_sync();

-- ---------------------------------------------------------------------------
-- user_roles — papéis administrativos (ADR-030). Escrita só por service role.
-- ---------------------------------------------------------------------------

create table public.user_roles (
  user_id uuid not null references public.profiles (id) on delete cascade,
  role public.app_role not null,
  granted_at timestamptz not null default now(),
  granted_by uuid references public.profiles (id) on delete set null,
  primary key (user_id, role)
);

comment on table public.user_roles is 'Papéis administrativos. Nunca em user_metadata (ADR-030).';

create index user_roles_granted_by_idx on public.user_roles (granted_by);

-- ---------------------------------------------------------------------------
-- Funções de autorização (ADR-018, doc 05): SECURITY DEFINER, search_path vazio,
-- sem EXECUTE para PUBLIC.
-- ---------------------------------------------------------------------------

-- O usuário da sessão tem o papel?
create function private.has_role(p_role public.app_role)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.user_roles r
    where r.user_id = (select auth.uid())
      and r.role = p_role
  );
$$;

-- Amizade aceita e sem bloqueio. A tabela friendships só existe na Fase Social
-- (ADR-033); até lá ninguém é amigo de ninguém.
create function private.are_friends(p_a uuid, p_b uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select false;
$$;

-- Regra canônica de leitura (doc 05): dono vê tudo; PUBLIC para todos; FRIENDS
-- para amigos. Visibilidade nula nunca libera.
create function private.can_view(p_owner uuid, p_visibility public.visibility, p_viewer uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select case
    when p_owner is null or p_visibility is null then false
    when p_viewer is not null and p_viewer = p_owner then true
    when p_visibility = 'PUBLIC' then true
    when p_visibility = 'FRIENDS' then p_viewer is not null and private.are_friends(p_owner, p_viewer)
    else false
  end;
$$;

-- Visibilidade da seção "perfil" de um usuário (user_settings é só do dono,
-- então terceiros a obtêm por aqui). Sem configurações → PRIVATE.
create function private.profile_visibility(p_user_id uuid)
returns public.visibility
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce(
    (select s.profile_visibility from public.user_settings s where s.user_id = p_user_id),
    'PRIVATE'::public.visibility
  );
$$;

-- Usadas nas políticas: executam com o papel de quem consulta.
grant execute on function
  private.has_role(public.app_role),
  private.are_friends(uuid, uuid),
  private.can_view(uuid, public.visibility, uuid),
  private.profile_visibility(uuid)
to anon, authenticated, service_role;

-- ---------------------------------------------------------------------------
-- Cadastro (doc 05, ADR-037): ao inserir em auth.users, cria perfil, bio vazia e
-- configurações padrão. username/display_name vêm de raw_user_meta_data quando
-- válidos; senão, placeholder. Nunca do e-mail nem do nome do provedor OAuth.
-- ---------------------------------------------------------------------------

create function private.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_meta jsonb := coalesce(new.raw_user_meta_data, '{}'::jsonb);
  v_username text := pg_catalog.lower(pg_catalog.btrim(v_meta ->> 'username'));
  v_display_name text := pg_catalog.btrim(v_meta ->> 'display_name');
  v_constraint text;
  v_attempt integer := 0;
begin
  if v_username is null or v_username !~ '^[a-z0-9_]{3,30}$' then
    v_username := null;
  end if;

  if v_display_name is null
     or pg_catalog.char_length(v_display_name) not between 1 and 60
     or v_display_name ~ '[[:cntrl:]]' then
    v_display_name := 'Guardião';
  end if;

  loop
    v_attempt := v_attempt + 1;
    if v_username is null then
      v_username := 'guardiao_' || pg_catalog.substr(pg_catalog.md5(pg_catalog.gen_random_uuid()::text), 1, 8);
    end if;

    begin
      insert into public.profiles (id, username, display_name)
      values (new.id, v_username, v_display_name);
      exit;
    exception
      when unique_violation then
        get stacked diagnostics v_constraint = constraint_name;
        -- Username escolhido já existe: o cadastro não falha; o usuário troca no onboarding.
        if v_constraint is distinct from 'profiles_username_key' or v_attempt >= 5 then
          raise;
        end if;
        v_username := null;
    end;
  end loop;

  insert into public.profile_bios (user_id) values (new.id);
  insert into public.user_settings (user_id) values (new.id);

  return new;
end;
$$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function private.handle_new_user();

-- Nenhuma função interna executável por PUBLIC (ADR-030). Grants explícitos acima continuam.
revoke execute on all functions in schema private from public;

-- ---------------------------------------------------------------------------
-- RLS e grants.
-- `(select auth.uid())` é avaliado uma vez por consulta (initPlan).
-- ---------------------------------------------------------------------------

alter table public.profiles enable row level security;
alter table public.profile_bios enable row level security;
alter table public.user_settings enable row level security;
alter table public.user_roles enable row level security;

revoke all on table public.profiles, public.profile_bios, public.user_settings, public.user_roles
from anon, authenticated;

-- profiles: cartão para autenticados; anônimo só vê perfil PUBLIC.
grant select on table public.profiles to anon, authenticated;
grant update (username, display_name, avatar_path) on table public.profiles to authenticated;

create policy profiles_select_authenticated on public.profiles
  for select to authenticated
  using (true);

create policy profiles_select_anon on public.profiles
  for select to anon
  using (private.profile_visibility(id) = 'PUBLIC');

create policy profiles_update_own on public.profiles
  for update to authenticated
  using (id = (select auth.uid()))
  with check (id = (select auth.uid()));

-- profile_bios: dono, ou quem puder ver o perfil.
grant select on table public.profile_bios to anon, authenticated;
grant update (bio) on table public.profile_bios to authenticated;

create policy profile_bios_select on public.profile_bios
  for select to anon, authenticated
  using (
    user_id = (select auth.uid())
    or private.can_view(user_id, private.profile_visibility(user_id), (select auth.uid()))
  );

create policy profile_bios_update_own on public.profile_bios
  for update to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));

-- user_settings: somente o dono; linha criada pelo cadastro.
grant select on table public.user_settings to authenticated;
grant update (
  timezone,
  locale,
  currency,
  profile_visibility,
  library_visibility,
  default_game_visibility,
  default_completion_visibility,
  default_moment_visibility,
  default_capture_visibility,
  stats_visibility,
  achievements_visibility,
  wishlist_visibility,
  onboarding_completed_at
) on table public.user_settings to authenticated;

create policy user_settings_select_own on public.user_settings
  for select to authenticated
  using (user_id = (select auth.uid()));

create policy user_settings_update_own on public.user_settings
  for update to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));

-- user_roles: o dono lê os próprios papéis; escrita só por service role.
grant select on table public.user_roles to authenticated;

create policy user_roles_select_own on public.user_roles
  for select to authenticated
  using (user_id = (select auth.uid()));
