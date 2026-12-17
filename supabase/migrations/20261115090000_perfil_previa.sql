-- Fase 13.1B: pré-visualização honesta do perfil e estados claros por seção.
--
-- "Ver como os outros veem" abria o perfil com o próprio dono logado: a RLS do dono mostra tudo.
-- Aqui o servidor decide o que um leitor vê, com a mesma regra de can_view (doc 05), e o dono pode
-- SIMULAR um leitor mais restrito que ele mesmo: amigo (nível 1) ou qualquer pessoa (nível 0).
-- A simulação só existe para o próprio dono (auth.uid() = dono) e só pode restringir: os níveis
-- simuláveis são menores que o do dono (3), nunca maiores.

-- Níveis: 0 = qualquer pessoa (só PUBLIC), 1 = amigo (FRIENDS e PUBLIC), 3 = o dono (tudo).
create function private.reader_level(p_owner uuid, p_as text)
returns integer
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_uid uuid := (select auth.uid());
begin
  if p_as is not null then
    if v_uid is null or v_uid <> p_owner then
      raise exception 'só o dono do perfil pode simular um leitor' using errcode = '42501';
    end if;
    if p_as = 'FRIENDS' then return 1; end if;
    if p_as = 'PUBLIC' then return 0; end if;
    raise exception 'leitor simulado inválido' using errcode = '22023';
  end if;
  if v_uid is not null and v_uid = p_owner then return 3; end if;
  if v_uid is not null and private.are_friends(p_owner, v_uid) then return 1; end if;
  return 0;
end;
$$;

-- Mesma regra de private.can_view, por nível de leitor.
create function private.level_sees(p_visibility public.visibility, p_level integer)
returns boolean
language sql
immutable
set search_path = ''
as $$
  select case
    when p_visibility is null then false
    when p_visibility = 'PUBLIC' then true
    when p_visibility = 'FRIENDS' then p_level >= 1
    else p_level >= 3
  end;
$$;

-- Estado de cada seção do perfil para quem olha (ou para o leitor simulado pelo dono):
-- se a seção está aberta, quantos itens esse leitor vê e se existem itens que ele não vê.
-- Nunca devolve o total do dono nem de seção fechada.
create function public.public_profile_state(p_user_id uuid, p_as text default null)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_level integer := private.reader_level(p_user_id, p_as);
  v_lib public.visibility;
  v_wish public.visibility;
  v_lib_open boolean;
  v_wish_open boolean;
  v_games_total integer := 0;
  v_games_visible integer := 0;
  v_comp_total integer := 0;
  v_comp_visible integer := 0;
  v_wish_total integer := 0;
  v_wish_visible integer := 0;
begin
  if not exists (select 1 from public.profiles p where p.id = p_user_id) then
    return null;
  end if;
  v_lib := private.library_visibility(p_user_id);
  v_wish := private.wishlist_visibility(p_user_id);
  v_lib_open := private.level_sees(v_lib, v_level);
  v_wish_open := private.level_sees(v_wish, v_level);

  if v_lib_open then
    select pg_catalog.count(*)::integer,
           (pg_catalog.count(*) filter (where private.level_sees(private.effective_visibility(ug.visibility, v_lib), v_level)))::integer
    into v_games_total, v_games_visible
    from public.user_games ug where ug.user_id = p_user_id and ug.deleted_at is null;

    select pg_catalog.count(*)::integer,
           (pg_catalog.count(*) filter (where private.level_sees(private.effective_visibility(c.visibility, ug.visibility, v_lib), v_level)))::integer
    into v_comp_total, v_comp_visible
    from public.game_completions c
    join public.user_games ug on ug.id = c.user_game_id and ug.deleted_at is null
    where c.user_id = p_user_id and c.deleted_at is null;
  end if;

  if v_wish_open then
    select pg_catalog.count(*)::integer,
           (pg_catalog.count(*) filter (where private.level_sees(private.effective_visibility(w.visibility, v_wish), v_level)))::integer
    into v_wish_total, v_wish_visible
    from public.wishlist_items w
    where w.user_id = p_user_id and w.deleted_at is null and w.converted_at is null;
  end if;

  return pg_catalog.jsonb_build_object(
    'level', v_level,
    'profile_open', private.level_sees(private.profile_visibility(p_user_id), v_level),
    'stats_open', private.level_sees(private.stats_visibility(p_user_id), v_level),
    'medals_open', private.level_sees(private.achievements_visibility(p_user_id), v_level),
    'library', pg_catalog.jsonb_build_object(
      'open', v_lib_open, 'visible', v_games_visible, 'has_hidden', v_games_total > v_games_visible),
    'hall', pg_catalog.jsonb_build_object(
      'open', v_lib_open, 'visible', v_comp_visible, 'has_hidden', v_comp_total > v_comp_visible),
    'wishlist', pg_catalog.jsonb_build_object(
      'open', v_wish_open, 'visible', v_wish_visible, 'has_hidden', v_wish_total > v_wish_visible)
  );
end;
$$;

-- Os itens que o leitor simulado veria (só o dono simula; só amigo ou qualquer pessoa).
-- Mesmas colunas e limites das leituras reais do perfil: nada além do que a RLS libera ao leitor.
create function public.profile_preview_data(p_as text)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_uid uuid := private.require_uid();
  v_level integer := private.reader_level(v_uid, p_as);
  v_lib public.visibility := private.library_visibility(v_uid);
  v_wish public.visibility := private.wishlist_visibility(v_uid);
  v_library jsonb := '[]';
  v_hall jsonb := '[]';
  v_wishlist jsonb := '[]';
  v_bio jsonb := null;
begin
  if private.level_sees(v_lib, v_level) then
    select coalesce(pg_catalog.jsonb_agg(pg_catalog.jsonb_build_object(
      'id', t.id, 'status', t.status, 'title', t.title, 'cover_url', t.cover_url) order by t.status_changed_at desc), '[]')
    into v_library
    from (
      select ug.id, ug.status, g.title, g.cover_url, ug.status_changed_at
      from public.user_games ug join public.games g on g.id = ug.game_id
      where ug.user_id = v_uid and ug.deleted_at is null
        and private.level_sees(private.effective_visibility(ug.visibility, v_lib), v_level)
      order by ug.status_changed_at desc limit 2000
    ) t;

    select coalesce(pg_catalog.jsonb_agg(pg_catalog.jsonb_build_object(
      'id', t.id, 'user_game_id', t.user_game_id, 'completed_on', t.completed_on,
      'date_precision', t.date_precision, 'kind', t.kind, 'mode', t.mode, 'created_at', t.created_at,
      'title', t.title, 'cover_url', t.cover_url) order by t.completed_on desc nulls last), '[]')
    into v_hall
    from (
      select c.id, c.user_game_id, c.completed_on, c.date_precision, c.kind, c.mode, c.created_at,
             g.title, g.cover_url
      from public.game_completions c
      join public.user_games ug on ug.id = c.user_game_id and ug.deleted_at is null
      join public.games g on g.id = ug.game_id
      where c.user_id = v_uid and c.deleted_at is null
        and private.level_sees(private.effective_visibility(c.visibility, ug.visibility, v_lib), v_level)
      order by c.completed_on desc nulls last limit 2000
    ) t;
  end if;

  if private.level_sees(v_wish, v_level) then
    select coalesce(pg_catalog.jsonb_agg(pg_catalog.jsonb_build_object(
      'id', t.id, 'title', t.title, 'cover_url', t.cover_url,
      'first_release_on', t.first_release_on, 'first_release_precision', t.first_release_precision)
      order by t.created_at desc), '[]')
    into v_wishlist
    from (
      select w.id, g.title, g.cover_url, g.first_release_on, g.first_release_precision, w.created_at
      from public.wishlist_items w join public.games g on g.id = w.game_id
      where w.user_id = v_uid and w.deleted_at is null and w.converted_at is null
        and private.level_sees(private.effective_visibility(w.visibility, v_wish), v_level)
      order by w.created_at desc limit 24
    ) t;
  end if;

  if private.level_sees(private.profile_visibility(v_uid), v_level) then
    select pg_catalog.jsonb_build_object('text', b.bio) into v_bio
    from public.profile_bios b where b.user_id = v_uid;
  end if;

  return pg_catalog.jsonb_build_object(
    'library', v_library, 'hall', v_hall, 'wishlist', v_wishlist, 'bio', v_bio);
end;
$$;

revoke all on function private.reader_level(uuid, text) from public, anon;
grant execute on function private.reader_level(uuid, text) to anon, authenticated, service_role;
revoke all on function private.level_sees(public.visibility, integer) from public, anon;
grant execute on function private.level_sees(public.visibility, integer) to anon, authenticated, service_role;
revoke all on function public.public_profile_state(uuid, text) from public;
grant execute on function public.public_profile_state(uuid, text) to anon, authenticated, service_role;
revoke all on function public.profile_preview_data(text) from public, anon;
grant execute on function public.profile_preview_data(text) to authenticated, service_role;
