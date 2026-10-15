-- Fase 5 / Etapa 5B — momentos, capturas e conquistas do jogo (ADR-015, ADR-027, ADR-042).
--
-- 1. game_moments.completion_id: vínculo opcional do momento a uma conclusão do
--    mesmo jogo e do mesmo dono.
-- 2. user_game_achievements.icon_url: ícone opcional por URL https (texto puro,
--    exibido como <img>; a CSP já aceita img-src https:, ADR-040).
-- 3. Miniaturas de capturas geradas no cliente (ADR-042): objeto ao lado do
--    original, {user_id}/captures/{id}.thumb.webp, até 512 kB. `has_thumbnail`
--    diz se a miniatura foi enviada; `thumb_path` é derivado do caminho.

-- ---------------------------------------------------------------------------
-- 1. Momento → conclusão
-- ---------------------------------------------------------------------------

alter table public.game_moments
  add column completion_id uuid references public.game_completions (id) on delete set null;

create index game_moments_completion_id_idx on public.game_moments (completion_id);

-- A conclusão vinculada precisa ser do mesmo user_game (e, por consequência, do
-- mesmo dono). Mesma regra das capturas (tg_captures_before_write).
create function private.tg_game_moments_completion()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if new.completion_id is not null and not exists (
    select 1 from public.game_completions c
    where c.id = new.completion_id and c.user_game_id = new.user_game_id and c.user_id = new.user_id
  ) then
    raise exception 'conclusão não pertence a este jogo' using errcode = 'foreign_key_violation';
  end if;
  return new;
end;
$$;

create trigger game_moments_completion
  before insert or update of completion_id, user_game_id on public.game_moments
  for each row execute function private.tg_game_moments_completion();

grant insert (completion_id) on table public.game_moments to authenticated;
grant update (completion_id) on table public.game_moments to authenticated;

-- ---------------------------------------------------------------------------
-- 2. Ícone da conquista manual
-- ---------------------------------------------------------------------------

alter table public.user_game_achievements
  add column icon_url text,
  add constraint user_game_achievements_icon_url_format check (
    icon_url ~ '^https://[^[:space:]<>"]+$' and char_length(icon_url) <= 2048
  );

grant insert (icon_url) on table public.user_game_achievements to authenticated;
grant update (icon_url) on table public.user_game_achievements to authenticated;

-- ---------------------------------------------------------------------------
-- 3. Miniaturas das capturas
-- ---------------------------------------------------------------------------

alter table public.captures
  add column has_thumbnail boolean not null default false,
  add column thumb_path text not null
    generated always as (pg_catalog.regexp_replace(storage_path, '\.(jpg|png|webp)$', '.thumb.webp')) stored;

create unique index captures_thumb_path_key on public.captures (thumb_path);

grant insert (has_thumbnail) on table public.captures to authenticated;

-- Envio da miniatura: só na própria pasta, WebP, até 512 kB.
create policy captures_thumbs_insert on storage.objects
  for insert to authenticated
  with check (
    bucket_id = 'captures'
    and name ~ '^[0-9a-f-]{36}/captures/[0-9a-f]{8}-[0-9a-f]{4}-7[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}\.thumb\.webp$'
    and (storage.foldername(name))[1] = (select auth.uid())::text
    and private.storage_image_allowed(name, metadata, 524288)
  );

-- Leitura por terceiros: a miniatura de uma captura que possam ver (a
-- subconsulta aplica a RLS de public.captures). O dono já lê a própria pasta.
create policy captures_thumbs_select on storage.objects
  for select to anon, authenticated
  using (
    bucket_id = 'captures'
    and exists (
      select 1 from public.captures c where c.thumb_path = objects.name and c.has_thumbnail
    )
  );

-- Órfão continua sendo só o arquivo sem captura: nem original nem miniatura de
-- uma captura existente pode ser apagado pelo cliente.
drop policy captures_objects_delete_orphan on storage.objects;

create policy captures_objects_delete_orphan on storage.objects
  for delete to authenticated
  using (
    bucket_id = 'captures'
    and (storage.foldername(name))[1] = (select auth.uid())::text
    and not exists (
      select 1 from public.captures c
      where c.storage_path = objects.name or c.thumb_path = objects.name
    )
  );

-- Expurgo: a miniatura sai junto com o original.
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
     or ug.deleted_at < pg_catalog.now() - interval '30 days';
$$;

-- Funções novas não ficam executáveis por PUBLIC (ADR-038).
revoke execute on function private.tg_game_moments_completion() from public;
