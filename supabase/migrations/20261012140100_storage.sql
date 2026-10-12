-- Fase 1 / Etapa 1C — Storage (doc 04 §5/§6, ADR-030).
--
-- Buckets privados:
--   captures — {user_id}/captures/{id}.{jpg|png|webp}, até 10 MB;
--   avatars  — {user_id}/avatar/{arquivo}.{jpg|png|webp}, até 2 MB.
-- Tipos aceitos: JPEG, PNG e WebP (sem SVG, sem GIF).
--
-- O limite de tamanho e de tipo vale no bucket (o storage-api rejeita o upload)
-- e também nas políticas, pelos metadados que o storage-api grava no objeto.
-- Objetos não são sobrescritos (sem UPDATE em capturas), e o caminho
-- precisa estar na pasta do próprio usuário.

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types) values
  ('captures', 'captures', false, 10485760, array['image/jpeg', 'image/png', 'image/webp']),
  ('avatars', 'avatars', false, 2097152, array['image/jpeg', 'image/png', 'image/webp']);

-- Objeto de imagem aceito: tipo permitido, tamanho dentro do limite e extensão
-- coerente com o tipo. Metadados ausentes (checagem prévia do storage-api, antes
-- do envio do arquivo) não bloqueiam; o bucket aplica o limite real.
create function private.storage_image_allowed(p_name text, p_metadata jsonb, p_max_bytes bigint)
returns boolean
language sql
immutable
set search_path = ''
as $$
  select p_name ~ '\.(jpg|jpeg|png|webp)$'
     and coalesce((p_metadata ->> 'size')::bigint, 0) between 0 and p_max_bytes
     and coalesce(p_metadata ->> 'mimetype', 'image/jpeg') in ('image/jpeg', 'image/png', 'image/webp')
     and (
       p_metadata ->> 'mimetype' is null
       or (p_metadata ->> 'mimetype' = 'image/jpeg' and p_name ~ '\.(jpg|jpeg)$')
       or (p_metadata ->> 'mimetype' = 'image/png' and p_name ~ '\.png$')
       or (p_metadata ->> 'mimetype' = 'image/webp' and p_name ~ '\.webp$')
     );
$$;

revoke execute on all functions in schema private from public;
grant execute on function private.storage_image_allowed(text, jsonb, bigint) to anon, authenticated, service_role;

-- ---------------------------------------------------------------------------
-- captures
-- ---------------------------------------------------------------------------

-- Leitura: o dono lê a própria pasta; terceiros só o arquivo de uma captura que
-- possam ver (a subconsulta aplica a RLS de public.captures).
create policy captures_objects_select on storage.objects
  for select to anon, authenticated
  using (
    bucket_id = 'captures'
    and (
      (storage.foldername(name))[1] = (select auth.uid())::text
      or exists (select 1 from public.captures c where c.storage_path = objects.name)
    )
  );

-- Envio: só na própria pasta, no formato {user_id}/captures/{uuid}.{ext}.
create policy captures_objects_insert on storage.objects
  for insert to authenticated
  with check (
    bucket_id = 'captures'
    and name ~ '^[0-9a-f-]{36}/captures/[0-9a-f]{8}-[0-9a-f]{4}-7[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}\.(jpg|png|webp)$'
    and (storage.foldername(name))[1] = (select auth.uid())::text
    and private.storage_image_allowed(name, metadata, 10485760)
  );

-- Remoção pelo cliente: só arquivo órfão da própria pasta (sem linha em
-- public.captures, ex.: envio cuja linha não chegou a ser criada). O expurgo da
-- lixeira apaga os demais pelo servidor.
create policy captures_objects_delete_orphan on storage.objects
  for delete to authenticated
  using (
    bucket_id = 'captures'
    and (storage.foldername(name))[1] = (select auth.uid())::text
    and not exists (select 1 from public.captures c where c.storage_path = objects.name)
  );

-- ---------------------------------------------------------------------------
-- avatars — parte do cartão mínimo (ADR-018/037)
-- ---------------------------------------------------------------------------

-- Leitura: dono; ou o avatar atual de um perfil visível (a subconsulta aplica a
-- RLS de public.profiles: autenticados veem todos; anônimos, só perfis PUBLIC).
create policy avatars_objects_select on storage.objects
  for select to anon, authenticated
  using (
    bucket_id = 'avatars'
    and (
      (storage.foldername(name))[1] = (select auth.uid())::text
      or exists (select 1 from public.profiles p where p.avatar_path = objects.name)
    )
  );

create policy avatars_objects_insert on storage.objects
  for insert to authenticated
  with check (
    bucket_id = 'avatars'
    and name ~ '^[0-9a-f-]{36}/avatar/[A-Za-z0-9_-]+\.(jpg|jpeg|png|webp)$'
    and (storage.foldername(name))[1] = (select auth.uid())::text
    and private.storage_image_allowed(name, metadata, 2097152)
  );

create policy avatars_objects_update on storage.objects
  for update to authenticated
  using (
    bucket_id = 'avatars'
    and (storage.foldername(name))[1] = (select auth.uid())::text
  )
  with check (
    bucket_id = 'avatars'
    and name ~ '^[0-9a-f-]{36}/avatar/[A-Za-z0-9_-]+\.(jpg|jpeg|png|webp)$'
    and (storage.foldername(name))[1] = (select auth.uid())::text
    and private.storage_image_allowed(name, metadata, 2097152)
  );

create policy avatars_objects_delete on storage.objects
  for delete to authenticated
  using (
    bucket_id = 'avatars'
    and (storage.foldername(name))[1] = (select auth.uid())::text
  );
