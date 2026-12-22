-- Fase 14.4B — cadastro completo do herói, com foto (ADR-079, doc 05 §uploads, ADR-030).
--
-- A foto é de alguém que pode nem usar o app: fica num bucket PRIVADO só do dono
-- ({dono}/companions/{uuid}.{jpg|png|webp}, até 2 MB, JPEG/PNG/WebP), lida por URL assinada curta e
-- nunca aparece para outras pessoas (nenhuma policy de leitura para terceiros, nenhuma RPC pública a
-- devolve). O app recorta e recodifica no canvas antes de enviar (sem EXIF/GPS).
--
-- - companions.photo_path: caminho do arquivo atual (só na pasta do dono).
-- - set_companion_photo: grava ou tira a foto e devolve a anterior (o app apaga o arquivo antigo).
-- - list_companions: + photo_path.
-- - list_expired_trash_objects: + fotos que nenhum herói usa (limpeza diária do purge-trash).

-- ---------------------------------------------------------------------------
-- 1. Coluna
-- ---------------------------------------------------------------------------

alter table public.companions
  add column photo_path text,
  add constraint companions_photo_path_format check (
    photo_path is null
    or (photo_path ~ '^[0-9a-f-]{36}/companions/[0-9a-f-]{36}\.(jpg|png|webp)$'
        and photo_path like user_id::text || '/companions/%')
  );

comment on column public.companions.photo_path is
  'Foto do herói no bucket privado companion-photos (Fase 14.4B, ADR-079); só o dono lê.';

-- ---------------------------------------------------------------------------
-- 2. Bucket e policies (só o dono, em todas as operações)
-- ---------------------------------------------------------------------------

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types) values
  ('companion-photos', 'companion-photos', false, 2097152, array['image/jpeg', 'image/png', 'image/webp']);

create policy companion_photos_select_own on storage.objects
  for select to authenticated
  using (
    bucket_id = 'companion-photos'
    and (storage.foldername(name))[1] = (select auth.uid())::text
  );

create policy companion_photos_insert_own on storage.objects
  for insert to authenticated
  with check (
    bucket_id = 'companion-photos'
    and name ~ '^[0-9a-f-]{36}/companions/[0-9a-f-]{36}\.(jpg|png|webp)$'
    and (storage.foldername(name))[1] = (select auth.uid())::text
    and private.storage_image_allowed(name, metadata, 2097152)
  );

create policy companion_photos_update_own on storage.objects
  for update to authenticated
  using (
    bucket_id = 'companion-photos'
    and (storage.foldername(name))[1] = (select auth.uid())::text
  )
  with check (
    bucket_id = 'companion-photos'
    and name ~ '^[0-9a-f-]{36}/companions/[0-9a-f-]{36}\.(jpg|png|webp)$'
    and (storage.foldername(name))[1] = (select auth.uid())::text
    and private.storage_image_allowed(name, metadata, 2097152)
  );

create policy companion_photos_delete_own on storage.objects
  for delete to authenticated
  using (
    bucket_id = 'companion-photos'
    and (storage.foldername(name))[1] = (select auth.uid())::text
  );

-- ---------------------------------------------------------------------------
-- 3. RPC: foto do herói
-- ---------------------------------------------------------------------------

-- Grava (ou tira, com nulo) a foto de um herói do próprio usuário. O arquivo precisa já estar na
-- pasta dele no bucket. Devolve o caminho anterior, para o app apagar o arquivo antigo.
create function public.set_companion_photo(p_companion_id uuid, p_path text default null)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := private.require_uid();
  v_previous text;
begin
  select c.photo_path into v_previous from public.companions c
  where c.id = p_companion_id and c.user_id = v_uid and c.deleted_at is null
  for update;
  if not found then
    raise exception 'companheiro não encontrado' using errcode = 'P0002';
  end if;
  if p_path is not null then
    if p_path !~ '^[0-9a-f-]{36}/companions/[0-9a-f-]{36}\.(jpg|png|webp)$'
       or (pg_catalog.string_to_array(p_path, '/'))[1] <> v_uid::text then
      raise exception 'caminho de foto inválido' using errcode = '22023';
    end if;
    if not exists (
      select 1 from storage.objects o where o.bucket_id = 'companion-photos' and o.name = p_path
    ) then
      raise exception 'foto não encontrada' using errcode = 'P0002';
    end if;
  end if;
  update public.companions set photo_path = p_path where id = p_companion_id and user_id = v_uid;
  return case when v_previous is distinct from p_path then v_previous end;
end;
$$;

revoke all on function public.set_companion_photo(uuid, text) from public, anon;
grant execute on function public.set_companion_photo(uuid, text) to authenticated, service_role;

-- ---------------------------------------------------------------------------
-- 4. list_companions com a foto
-- ---------------------------------------------------------------------------

drop function public.list_companions();

create function public.list_companions()
returns table (
  id uuid,
  name text,
  nickname text,
  note text,
  color text,
  icon text,
  photo_path text,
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
  select c.id, c.name, c.nickname, c.note, c.color, c.icon, c.photo_path,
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

revoke all on function public.list_companions() from public, anon;
grant execute on function public.list_companions() to authenticated, service_role;

-- ---------------------------------------------------------------------------
-- 5. Limpeza diária: fotos órfãs
-- ---------------------------------------------------------------------------

create or replace function public.list_expired_trash_objects()
returns table (bucket text, path text)
language sql
stable
security definer
set search_path = ''
as $$
  select 'captures'::text, p.path
  from public.captures c
  left join public.user_games ug on ug.id = c.user_game_id
  cross join lateral (
    select c.storage_path as path
    union all
    select c.thumb_path where c.has_thumbnail
  ) p
  where c.deleted_at < pg_catalog.now() - interval '30 days'
     or ug.deleted_at < pg_catalog.now() - interval '30 days'
  union all
  -- Fotos de heróis (14.4B) que nenhum herói usa mais: troca de foto, herói apagado ou envio que não
  -- chegou a ser salvo. Um dia de folga para não apagar um envio em andamento.
  select 'companion-photos'::text, o.name
  from storage.objects o
  where o.bucket_id = 'companion-photos'
    and o.created_at < pg_catalog.now() - interval '1 day'
    and not exists (select 1 from public.companions c where c.photo_path = o.name);
$$;

revoke all on function public.list_expired_trash_objects() from public, anon, authenticated;
grant execute on function public.list_expired_trash_objects() to service_role;
