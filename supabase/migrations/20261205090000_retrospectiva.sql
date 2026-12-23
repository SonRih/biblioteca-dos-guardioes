-- Fase 15.1 (ADR-087): Retrospectiva do ano e presente da edição.
--
-- - rewards.edition_year: recompensa de uma edição da retrospectiva (kit do ano: título, borda e
--   banner). Terceira regra de desbloqueio, exclusiva das outras duas; nunca liberada por nível,
--   medalha ou private.unlock_rewards.
-- - Janela do presente: de 15/12 do ano até 31/01 do ano seguinte, no fuso da pessoa. Depois disso
--   o kit daquele ano não pode mais ser resgatado (não se repete).
-- - Quem ganha: quem tem pelo menos 1 conclusão (não apagada) que cabe inteira no ano.
-- - claim_year_gift: o servidor decide tudo (janela, elegibilidade, quais itens); idempotente;
--   não gera XP (ADR-028). O cliente só pede "resgatar o presente de 2026".
-- - year_retrospective: só do dono; o resumo do ano (year_recap) + destaques da retrospectiva.

alter table public.rewards add column edition_year integer;

alter table public.rewards drop constraint rewards_unlock_rule;
alter table public.rewards add constraint rewards_unlock_rule check (
  (unlock_level is not null and unlock_achievement_id is null and unlock_tier is null and edition_year is null)
  or (unlock_level is null and unlock_achievement_id is not null and unlock_tier is not null and edition_year is null)
  or (unlock_level is null and unlock_achievement_id is null and unlock_tier is null and edition_year is not null)
);
alter table public.rewards add constraint rewards_edition_year check (edition_year is null or edition_year between 2020 and 2100);

comment on column public.rewards.edition_year is
  'Presente da Retrospectiva daquele ano (ADR-087): só por claim_year_gift, dentro da janela.';

create index rewards_edition_year_idx on public.rewards (edition_year) where edition_year is not null;

-- Kit de 2026: tema "Eclipse" (âmbar sobre preto, arte própria).
insert into public.rewards (key, type, name, asset_ref, edition_year, sort_order) values
  ('TITLE_RETRO_2026', 'TITLE', 'Guardião de 2026', null, 2026, 900),
  ('BORDER_RETRO_2026', 'AVATAR_BORDER', 'Moldura Eclipse 2026', 'border-retro-2026', 2026, 901),
  ('BANNER_RETRO_2026', 'PROFILE_BANNER', 'Banner Eclipse 2026', 'banner-retro-2026', 2026, 902);

-- ---------------------------------------------------------------------------
-- Janela e elegibilidade
-- ---------------------------------------------------------------------------

create function private.retro_window_open(p_year integer, p_today date)
returns boolean
language sql
immutable
as $$
  select p_today between make_date(p_year, 12, 15) and make_date(p_year + 1, 1, 31);
$$;

create function private.retro_eligible(p_user_id uuid, p_year integer)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.game_completions c
    where c.user_id = p_user_id
      and c.deleted_at is null
      and private.fits_period(c.completed_on, c.date_precision, make_date(p_year, 1, 1), make_date(p_year, 12, 31))
  );
$$;

-- Estado do presente para uma data (a pública passa o "hoje" no fuso da pessoa; os testes, a data).
create function private.retro_gift_state(p_user_id uuid, p_year integer, p_today date)
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select jsonb_build_object(
    'year', p_year,
    'opens_on', make_date(p_year, 12, 15),
    'closes_on', make_date(p_year + 1, 1, 31),
    'window_open', private.retro_window_open(p_year, p_today),
    'eligible', private.retro_eligible(p_user_id, p_year),
    'claimed', exists (
      select 1 from public.user_rewards ur join public.rewards r on r.id = ur.reward_id
      where ur.user_id = p_user_id and r.edition_year = p_year
    ),
    'items', coalesce((
      select jsonb_agg(jsonb_build_object(
        'id', r.id, 'key', r.key, 'type', r.type, 'name', r.name, 'asset_ref', r.asset_ref
      ) order by r.sort_order)
      from public.rewards r where r.edition_year = p_year
    ), '[]'::jsonb)
  );
$$;

create function private.claim_year_gift_at(p_user_id uuid, p_year integer, p_today date)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
begin
  if p_year is null or not exists (select 1 from public.rewards r where r.edition_year = p_year) then
    raise exception 'não há presente para este ano' using errcode = '22023';
  end if;
  if not private.retro_window_open(p_year, p_today) then
    raise exception 'o presente de % só pode ser resgatado de 15/12 a 31/01', p_year using errcode = '22023';
  end if;
  if not private.retro_eligible(p_user_id, p_year) then
    raise exception 'o presente de % é de quem zerou pelo menos 1 jogo no ano', p_year using errcode = '42501';
  end if;

  insert into public.user_rewards (user_id, reward_id)
  select p_user_id, r.id from public.rewards r where r.edition_year = p_year
  on conflict (user_id, reward_id) do nothing;

  return private.retro_gift_state(p_user_id, p_year, p_today);
end;
$$;

create function public.claim_year_gift(p_year integer)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := private.require_uid();
begin
  return private.claim_year_gift_at(v_uid, p_year, private.user_local_date(v_uid, now()));
end;
$$;

-- ---------------------------------------------------------------------------
-- Retrospectiva (só do dono)
-- ---------------------------------------------------------------------------

create function public.year_retrospective(p_year integer)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_uid uuid := private.require_uid();
  v_from date;
  v_to date;
begin
  if p_year is null or p_year < 1970 or p_year > extract(year from private.user_local_date(v_uid, now()))::int then
    raise exception 'ano inválido' using errcode = '22023';
  end if;
  v_from := make_date(p_year, 1, 1);
  v_to := make_date(p_year, 12, 31);

  return jsonb_build_object(
    'recap', public.year_recap(p_year),
    -- Maior jogo com final: a conclusão do ano com mais tempo para zerar.
    'longest_completion', (
      select jsonb_build_object('user_game_id', ug.id, 'title', gm.title, 'cover_url', gm.cover_url,
        'seconds', c.duration_seconds, 'completed_on', c.completed_on, 'date_precision', c.date_precision)
      from public.game_completions c
      join public.user_games ug on ug.id = c.user_game_id
      join public.games gm on gm.id = ug.game_id
      where c.user_id = v_uid and c.deleted_at is null and ug.deleted_at is null
        and c.duration_seconds > 0
        and private.fits_period(c.completed_on, c.date_precision, v_from, v_to)
      order by c.duration_seconds desc, gm.title
      limit 1
    ),
    -- Maior jogo contínuo: o jogo sem final (tracking_mode OPEN_ENDED) mais jogado no ano.
    'longest_open_ended', public.stats_rankings('top_games_by_time', null, v_from, v_to,
      p_tracking_mode => 'OPEN_ENDED', p_limit => 1) -> 'items' -> 0,
    -- Maiores notas: jogos zerados no ano, 10+ primeiro.
    'best_rated', coalesce((
      select jsonb_agg(t.item order by t.masterpiece desc, t.rating desc, t.title)
      from (
        select x.item, x.masterpiece, x.rating, x.title
        from (
          select distinct on (ug.id) ug.masterpiece, ug.rating, gm.title,
            jsonb_build_object('user_game_id', ug.id, 'title', gm.title, 'cover_url', gm.cover_url,
              'rating', ug.rating, 'masterpiece', ug.masterpiece) as item
          from public.game_completions c
          join public.user_games ug on ug.id = c.user_game_id
          join public.games gm on gm.id = ug.game_id
          where c.user_id = v_uid and c.deleted_at is null and ug.deleted_at is null
            and ug.rating is not null
            and private.fits_period(c.completed_on, c.date_precision, v_from, v_to)
          order by ug.id
        ) x
        order by x.masterpiece desc, x.rating desc, x.title
        limit 3
      ) t
    ), '[]'::jsonb),
    'captures', jsonb_build_object(
      'total', (
        select count(*) from public.captures k
        where k.user_id = v_uid and k.deleted_at is null
          and private.fits_period(k.taken_on, k.date_precision, v_from, v_to)
      ),
      'items', coalesce((
        select jsonb_agg(jsonb_build_object('id', y.id, 'storage_path', y.storage_path,
          'thumb_path', case when y.has_thumbnail then y.thumb_path end,
          'caption', y.caption, 'title', y.title, 'taken_on', y.taken_on) order by y.taken_on desc)
        from (
          select k.id, k.storage_path, k.thumb_path, k.has_thumbnail, k.caption, k.taken_on, gm.title
          from public.captures k
          join public.user_games ug on ug.id = k.user_game_id
          join public.games gm on gm.id = ug.game_id
          where k.user_id = v_uid and k.deleted_at is null
            and private.fits_period(k.taken_on, k.date_precision, v_from, v_to)
          order by k.taken_on desc, k.id
          limit 6
        ) y
      ), '[]'::jsonb)
    ),
    'gift', private.retro_gift_state(v_uid, p_year, private.user_local_date(v_uid, now()))
  );
end;
$$;

-- ---------------------------------------------------------------------------
-- Grants
-- ---------------------------------------------------------------------------

revoke all on function private.retro_window_open(integer, date) from public;
revoke all on function private.retro_eligible(uuid, integer) from public;
revoke all on function private.retro_gift_state(uuid, integer, date) from public;
revoke all on function private.claim_year_gift_at(uuid, integer, date) from public;
grant execute on function private.retro_window_open(integer, date) to service_role;
grant execute on function private.retro_eligible(uuid, integer) to service_role;
grant execute on function private.retro_gift_state(uuid, integer, date) to service_role;
grant execute on function private.claim_year_gift_at(uuid, integer, date) to service_role;

revoke all on function public.claim_year_gift(integer) from public, anon;
revoke all on function public.year_retrospective(integer) from public, anon;
grant execute on function public.claim_year_gift(integer) to authenticated, service_role;
grant execute on function public.year_retrospective(integer) to authenticated, service_role;

-- Catálogo de recompensas: os presentes de edição só aparecem para quem os tem (são exclusivos do
-- ano; mostrar um que não pode mais ser ganho seria só frustração). Inclui edition_year.
create or replace function public.my_rewards()
returns jsonb
language sql
stable
security invoker
set search_path = ''
as $$
  select coalesce(pg_catalog.jsonb_agg(pg_catalog.jsonb_build_object(
    'id', r.id,
    'key', r.key,
    'type', r.type,
    'name', r.name,
    'asset_ref', r.asset_ref,
    'unlock_level', r.unlock_level,
    'unlock_achievement', a.name,
    'unlock_tier', r.unlock_tier,
    'edition_year', r.edition_year,
    'unlocked_at', ur.unlocked_at,
    'equipped', coalesce(r.id in (p.equipped_title_reward_id, p.equipped_border_reward_id, b.reward_id), false)
  ) order by r.sort_order), '[]'::jsonb)
  from public.rewards r
  left join public.platform_achievements a on a.id = r.unlock_achievement_id
  left join public.user_rewards ur on ur.reward_id = r.id and ur.user_id = (select auth.uid())
  left join public.profiles p on p.id = (select auth.uid())
  left join public.profile_banners b on b.user_id = (select auth.uid())
  where (select auth.uid()) is not null
    and (r.unlock_achievement_id is null or a.active)
    and (r.edition_year is null or ur.id is not null);
$$;
