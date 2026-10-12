-- Fase 2 / Etapa 2B — usernames reservados e onboarding (doc 03, doc 04 §5, ADR-037).
--
-- - private.reserved_usernames: nomes que ninguém pode usar (impersonação de
--   equipe/sistema e rotas da aplicação). Fora da API, sem grants a clientes.
-- - Trigger em profiles barra username reservado em INSERT/UPDATE.
-- - O cadastro trata username reservado como inválido (placeholder, ADR-037).
-- - RPC is_username_available: validação do formulário pela mesma fonte do banco.
-- - RPC complete_onboarding: grava perfil e configurações de uma vez, só quando o
--   usuário confirma (ADR-018 item 11).

-- ---------------------------------------------------------------------------
-- Usernames reservados
-- ---------------------------------------------------------------------------

create table private.reserved_usernames (
  username extensions.citext primary key,
  created_at timestamptz not null default now()
);

comment on table private.reserved_usernames is
  'Usernames proibidos (equipe, sistema, rotas). Comparação sem diferenciar maiúsculas.';

revoke all on table private.reserved_usernames from public, anon, authenticated;

insert into private.reserved_usernames (username) values
  -- equipe e papéis
  ('admin'), ('administrador'), ('administrator'), ('adm'), ('root'), ('superuser'),
  ('suporte'), ('support'), ('ajuda'), ('help'), ('moderador'), ('moderator'), ('mod'),
  ('staff'), ('equipe'), ('team'), ('oficial'), ('official'), ('curador'), ('curator'),
  ('dono'), ('owner'), ('seguranca'), ('security'), ('contato'), ('contact'),
  -- sistema e produto
  ('sistema'), ('system'), ('bot'), ('api'), ('app'), ('www'), ('mail'), ('email'),
  ('noreply'), ('no_reply'), ('postmaster'), ('webmaster'), ('null'), ('undefined'),
  ('anonimo'), ('anonymous'), ('guardiao'), ('guardioes'), ('guardia'), ('biblioteca'),
  ('bibliotecadosguardioes'), ('biblioteca_dos_guardioes'), ('supabase'),
  -- rotas da aplicação
  ('entrar'), ('cadastrar'), ('login'), ('logout'), ('signup'), ('auth'), ('perfil'),
  ('configuracoes'), ('settings'), ('biblioteca'), ('estatisticas'), ('feed'), ('amigos'),
  ('colecoes'), ('wishlist'), ('boas_vindas')
on conflict do nothing;

-- Reservado: lista exata ou prefixo de impersonação de equipe ("admin_", "suporte2").
-- O placeholder do cadastro (guardiao_<hex>) não é reservado.
create function private.is_reserved_username(p_username text)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from private.reserved_usernames r where r.username = p_username::extensions.citext
  )
  or pg_catalog.lower(p_username) ~ '^(admin|adm|root|suporte|support|moderador|moderator|staff|equipe|oficial|official|sistema|system)(_|[0-9])';
$$;

create function private.tg_profiles_reserved_username()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if private.is_reserved_username(new.username::text) then
    raise exception 'username reservado'
      using errcode = 'check_violation', constraint = 'profiles_username_reserved', hint = 'username_reserved';
  end if;
  return new;
end;
$$;

create trigger profiles_reserved_username
  before insert or update of username on public.profiles
  for each row execute function private.tg_profiles_reserved_username();

-- ---------------------------------------------------------------------------
-- Cadastro: username reservado vira placeholder (o cadastro nunca falha por isso).
-- Mesma função da Etapa 1A, com a checagem de reservado.
-- ---------------------------------------------------------------------------

create or replace function private.handle_new_user()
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
  if v_username is null
     or v_username !~ '^[a-z0-9_]{3,30}$'
     or private.is_reserved_username(v_username) then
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

-- ---------------------------------------------------------------------------
-- RPC is_username_available: 'available' | 'current' | 'taken' | 'reserved' | 'invalid'.
-- Só para autenticados; não revela mais do que o cartão mínimo já revela
-- (usernames são visíveis a autenticados, ADR-018 item 6).
-- ---------------------------------------------------------------------------

create function public.is_username_available(p_username text)
returns text
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_uid uuid := (select auth.uid());
  v_username text := pg_catalog.lower(pg_catalog.btrim(p_username));
  v_owner uuid;
begin
  if v_uid is null then
    raise exception 'autenticação necessária' using errcode = '42501';
  end if;
  if v_username is null or v_username !~ '^[a-z0-9_]{3,30}$' then
    return 'invalid';
  end if;
  if private.is_reserved_username(v_username) then
    return 'reserved';
  end if;

  select p.id into v_owner from public.profiles p where p.username = v_username::extensions.citext;
  if v_owner is null then
    return 'available';
  elsif v_owner = v_uid then
    return 'current';
  end if;
  return 'taken';
end;
$$;

-- ---------------------------------------------------------------------------
-- RPC complete_onboarding (doc 03): nome, fuso e visibilidades padrão gravados
-- juntos, só na confirmação. SECURITY INVOKER: usa os grants por coluna e a
-- RLS do próprio usuário; a função só garante a atomicidade.
-- ---------------------------------------------------------------------------

create function public.complete_onboarding(
  p_username text,
  p_display_name text,
  p_timezone text,
  p_profile_visibility public.visibility,
  p_library_visibility public.visibility,
  p_default_game_visibility public.visibility,
  p_default_completion_visibility public.visibility,
  p_default_moment_visibility public.visibility,
  p_default_capture_visibility public.visibility,
  p_achievements_visibility public.visibility,
  p_stats_visibility public.visibility
)
returns public.user_settings
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_uid uuid := (select auth.uid());
  v_settings public.user_settings;
begin
  if v_uid is null then
    raise exception 'autenticação necessária' using errcode = '42501';
  end if;

  update public.profiles
  set username = pg_catalog.lower(pg_catalog.btrim(p_username)),
      display_name = pg_catalog.btrim(p_display_name)
  where id = v_uid;

  update public.user_settings
  set timezone = p_timezone,
      profile_visibility = p_profile_visibility,
      library_visibility = p_library_visibility,
      default_game_visibility = p_default_game_visibility,
      default_completion_visibility = p_default_completion_visibility,
      default_moment_visibility = p_default_moment_visibility,
      default_capture_visibility = p_default_capture_visibility,
      achievements_visibility = p_achievements_visibility,
      stats_visibility = p_stats_visibility,
      onboarding_completed_at = coalesce(onboarding_completed_at, pg_catalog.now())
  where user_id = v_uid
  returning * into v_settings;

  if v_settings.user_id is null then
    raise exception 'configurações não encontradas' using errcode = 'P0002';
  end if;
  return v_settings;
end;
$$;

-- ---------------------------------------------------------------------------
-- Grants
-- ---------------------------------------------------------------------------

revoke execute on all functions in schema private from public;

revoke all on function
  public.is_username_available(text),
  public.complete_onboarding(
    text, text, text, public.visibility, public.visibility, public.visibility, public.visibility,
    public.visibility, public.visibility, public.visibility, public.visibility
  )
from public, anon, authenticated;

grant execute on function
  public.is_username_available(text),
  public.complete_onboarding(
    text, text, text, public.visibility, public.visibility, public.visibility, public.visibility,
    public.visibility, public.visibility, public.visibility, public.visibility
  )
to authenticated;

-- O trigger de profiles roda como quem atualiza o perfil.
grant execute on function private.is_reserved_username(text) to authenticated, service_role;
