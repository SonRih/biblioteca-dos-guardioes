-- Fase 13B — plataformas personalizadas (ADR-067, doc 04 §3, doc 17 §0.1).
--
-- "Outra" passa a pedir um nome ("Mega Drive", "Emulador"). A plataforma criada é do usuário:
-- mesma tabela `platforms` com `owner_user_id` (como os jogos manuais, ADR-011), de modo que
-- todas as chaves estrangeiras (jogo, sessão, conclusão, compra, wishlist) e as estatísticas
-- continuam funcionando sem tabela paralela.
--
-- - RLS: o catálogo (owner nulo) é de todos; a personalizada é só do dono.
-- - Unicidade por usuário e nome normalizado; nome igual a uma plataforma do catálogo devolve a
--   do catálogo (não duplica).
-- - Escrita só por RPC (security definer); ninguém escreve em `platforms` pela API.

alter table public.platforms
  add column owner_user_id uuid references public.profiles (id) on delete cascade,
  add column normalized_name text;

alter table public.platforms
  add constraint platforms_custom_shape check (
    (owner_user_id is null and normalized_name is null)
    or (owner_user_id is not null and parent_id is null and igdb_id is null
        and normalized_name is not null and char_length(normalized_name) between 1 and 80)
  );

create index platforms_owner_user_id_idx on public.platforms (owner_user_id)
  where owner_user_id is not null;
create unique index platforms_owner_normalized_name_key
  on public.platforms (owner_user_id, normalized_name)
  where owner_user_id is not null;

comment on column public.platforms.owner_user_id is
  'Plataforma personalizada do usuário (Fase 13B, ADR-067); nulo = catálogo global.';

-- Catálogo para todos; personalizada só para o dono.
drop policy platforms_select_all on public.platforms;
create policy platforms_select_catalog on public.platforms
  for select to anon, authenticated
  using (owner_user_id is null);
create policy platforms_select_own on public.platforms
  for select to authenticated
  using (owner_user_id = (select auth.uid()));

insert into private.personal_data_registry (table_name, owner_column, in_export, deletion) values
  ('platforms', 'owner_user_id', true, 'plataformas personalizadas: CASCADE de profiles');

-- ---------------------------------------------------------------------------
-- RPCs
-- ---------------------------------------------------------------------------

create function private.clean_platform_name(p_name text)
returns text
language plpgsql
immutable
set search_path = ''
as $$
declare
  v_name text := pg_catalog.btrim(pg_catalog.regexp_replace(coalesce(p_name, ''), '\s+', ' ', 'g'));
begin
  if char_length(v_name) < 1 or char_length(v_name) > 40 or v_name ~ '[[:cntrl:]]' then
    raise exception 'nome de plataforma inválido (1 a 40 caracteres, sem controle)' using errcode = '22023';
  end if;
  if private.normalize_title(v_name) = '' then
    raise exception 'nome de plataforma inválido' using errcode = '22023';
  end if;
  return v_name;
end;
$$;

-- Cria (idempotente) a plataforma personalizada do usuário e devolve o id.
-- - mesmo id, mesmo dono: devolve a mesma (retentativa segura);
-- - nome normalizado igual ao de uma plataforma do catálogo: devolve a do catálogo;
-- - nome normalizado igual ao de uma personalizada dele: devolve essa.
create function public.create_custom_platform(p_id uuid, p_name text)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := private.require_uid();
  v_name text := private.clean_platform_name(p_name);
  v_norm text := private.normalize_title(v_name);
  v_existing uuid;
begin
  select p.id into v_existing from public.platforms p where p.id = p_id and p.owner_user_id = v_uid;
  if v_existing is not null then
    return v_existing;
  end if;
  if exists (select 1 from public.platforms p where p.id = p_id) then
    raise exception 'identificador já usado' using errcode = '23505';
  end if;

  select p.id into v_existing from public.platforms p
  where p.owner_user_id is null and private.normalize_title(p.name) = v_norm
  order by p.parent_id nulls last limit 1;
  if v_existing is not null then
    return v_existing;
  end if;

  select p.id into v_existing from public.platforms p
  where p.owner_user_id = v_uid and p.normalized_name = v_norm;
  if v_existing is not null then
    return v_existing;
  end if;

  if (select count(*) from public.platforms p where p.owner_user_id = v_uid) >= 50 then
    raise exception 'limite de 50 plataformas personalizadas' using errcode = '54000';
  end if;

  insert into public.platforms (id, slug, name, kind, sort_order, owner_user_id, normalized_name)
  values (p_id, 'custom-' || replace(p_id::text, '-', ''), v_name, 'OTHER', 900, v_uid, v_norm);
  return p_id;
end;
$$;

-- Renomeia uma plataforma personalizada do próprio usuário.
create function public.rename_custom_platform(p_id uuid, p_name text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := private.require_uid();
  v_name text := private.clean_platform_name(p_name);
begin
  if not exists (select 1 from public.platforms p where p.id = p_id and p.owner_user_id = v_uid) then
    raise exception 'plataforma não encontrada' using errcode = '42501';
  end if;
  update public.platforms
  set name = v_name, normalized_name = private.normalize_title(v_name)
  where id = p_id and owner_user_id = v_uid;
end;
$$;

-- ---------------------------------------------------------------------------
-- Grants (ADR-038): clientes autenticados e service_role; nunca anon
-- ---------------------------------------------------------------------------

revoke all on function private.clean_platform_name(text) from public, anon, authenticated;
grant execute on function private.clean_platform_name(text) to authenticated, service_role;

revoke all on function
  public.create_custom_platform(uuid, text),
  public.rename_custom_platform(uuid, text)
from public, anon, authenticated;

grant execute on function
  public.create_custom_platform(uuid, text),
  public.rename_custom_platform(uuid, text)
to authenticated, service_role;
