-- Fase 14.4B — cadastro completo do herói (ADR-079).
--
-- - public.companions.photo_path: foto do herói, só do dono. Caminho
--   {user_id}/{uuid}.{jpg|png|webp} no bucket privado companion-photos.
-- - Bucket companion-photos (privado, 2 MB, JPEG/PNG/WebP): o dono lê, envia e apaga
--   só a própria pasta. Ninguém mais lê, nem amigos: a foto pode ser de alguém que
--   nem usa o app.
-- - set_companion_photo(): liga (ou desliga) a foto depois do envio e devolve a
--   anterior, para o app apagar o arquivo velho.
-- - list_companions() devolve photo_path.
-- - list_expired_trash_objects() também lista fotos de herói sem dono há mais de um
--   dia (herói apagado ou juntado, troca que falhou no meio): o expurgo diário
--   remove pela Storage API.

-- ---------------------------------------------------------------------------
-- 1. Coluna
-- ---------------------------------------------------------------------------

alter table public.companions
  add column photo_path text,
  add constraint companions_photo_path_format check (
    photo_path is null
    or (
      photo_path ~ '^[0-9a-f-]{36}/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\.(jpg|png|webp)$'
      and pg_catalog.split_part(photo_path, '/', 1) = user_id::text
    )
  );

comment on column public.companions.photo_path is
  'Foto do herói no bucket privado companion-photos ({user_id}/{uuid}.{ext}). Só o dono vê (ADR-079).';

-- ---------------------------------------------------------------------------
-- 2. Bucket e políticas
-- ---------------------------------------------------------------------------

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types) values
  ('companion-photos', 'companion-photos', false, 2097152, array['image/jpeg', 'image/png', 'image/webp']);

create policy companion_photos_objects_select on storage.objects
  for select to authenticated
  using (
    bucket_id = 'companion-photos'
    and (storage.foldername(name))[1] = (select auth.uid())::text
  );

-- Nome novo a cada troca (sem UPDATE): URL antiga em cache não mostra a foto nova.
create policy companion_photos_objects_insert on storage.objects
  for insert to authenticated
  with check (
    bucket_id = 'companion-photos'
    and name ~ '^[0-9a-f-]{36}/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\.(jpg|png|webp)$'
    and (storage.foldername(name))[1] = (select auth.uid())::text
    and private.storage_image_allowed(name, metadata, 2097152)
  );

create policy companion_photos_objects_delete on storage.objects
  for delete to authenticated
  using (
    bucket_id = 'companion-photos'
    and (storage.foldername(name))[1] = (select auth.uid())::text
  );

-- ---------------------------------------------------------------------------
-- 3. Ligar a foto ao herói
-- ---------------------------------------------------------------------------

create function public.set_companion_photo(p_companion_id uuid, p_path text default null)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := private.require_uid();
  v_previous text;
  v_path text := nullif(pg_catalog.btrim(p_path), '');
begin
  select c.photo_path into v_previous from public.companions c
  where c.id = p_companion_id and c.user_id = v_uid and c.deleted_at is null
  for update;
  if not found then
    raise exception 'companheiro não encontrado' using errcode = 'P0002';
  end if;
  if v_path is not null then
    if v_path !~ '^[0-9a-f-]{36}/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\.(jpg|png|webp)$'
       or pg_catalog.split_part(v_path, '/', 1) <> v_uid::text then
      raise exception 'caminho de foto inválido' using errcode = '22023';
    end if;
    -- A foto precisa ter sido enviada antes (e pelo próprio dono, pela pasta).
    if not exists (
      select 1 from storage.objects o where o.bucket_id = 'companion-photos' and o.name = v_path
    ) then
      raise exception 'foto não encontrada' using errcode = '22023';
    end if;
  end if;
  update public.companions set photo_path = v_path where id = p_companion_id;
  return case when v_previous is distinct from v_path then v_previous end;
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
-- 5. Expurgo: fotos de herói sem dono há mais de um dia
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
  select 'companion-photos'::text, o.name
  from storage.objects o
  where o.bucket_id = 'companion-photos'
    and o.created_at < pg_catalog.now() - interval '1 day'
    and not exists (select 1 from public.companions c where c.photo_path = o.name);
$$;
