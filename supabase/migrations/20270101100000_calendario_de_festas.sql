-- ADR-100: calendário de festas, com as datas calculadas pelo banco.
--
-- As datas de cada ano saem de uma regra (Páscoa e o que depende dela; dia fixo no resto) e ficam
-- gravadas em `events` para dez anos. A festa só abre baú quando tem prêmios: até lá, aparece no
-- calendário como "em preparação". O Carnaval é a primeira pronta.

-- Domingo de Páscoa (calendário gregoriano, algoritmo de Meeus/Jones/Butcher).
create function private.easter_sunday(p_year integer)
returns date
language plpgsql
immutable
set search_path = ''
as $$
declare
  a integer := p_year % 19;
  b integer := p_year / 100;
  c integer := p_year % 100;
  h integer := (19 * a + b - b / 4 - (b - (b + 8) / 25 + 1) / 3 + 15) % 30;
  l integer := (32 + 2 * (b % 4) + 2 * (c / 4) - h - c % 4) % 7;
  m integer := (a + 11 * h + 22 * l) / 451;
  n integer := h + l - 7 * m + 114;
begin
  return pg_catalog.make_date(p_year, n / 31, n % 31 + 1);
end;
$$;

insert into public.events (key, series, kind, name, starts_on, ends_on, needs)
select f.series || '_' || y.year, f.series, f.kind, f.name, f.starts_on, f.ends_on, f.needs
from pg_catalog.generate_series(2027, 2036) as y (year)
cross join lateral (select private.easter_sunday(y.year) as easter) e
cross join lateral (values
  ('CARNAVAL', 'QUESTS', 'Carnaval', e.easter - 54, e.easter - 40, 2),
  ('PASCOA', 'QUESTS', 'Páscoa', e.easter - 7, e.easter + 7, 2),
  ('FESTA_JUNINA', 'QUESTS', 'Festa Junina', make_date(y.year, 6, 1), make_date(y.year, 6, 30), 2),
  ('FOLCLORE', 'QUESTS', 'Folclore', make_date(y.year, 8, 15), make_date(y.year, 8, 29), 2),
  ('DIA_DAS_CRIANCAS', 'GIFT', 'Dia das Crianças', make_date(y.year, 10, 10), make_date(y.year, 10, 18), 0),
  ('HALLOWEEN', 'QUESTS', 'Halloween', make_date(y.year, 10, 24), make_date(y.year, 11, 2), 2)
) as f (series, kind, name, starts_on, ends_on, needs);

-- Prêmios do Carnaval: um por edição, e a festa volta todo ano com os que faltam.
insert into public.rewards (key, type, name, asset_ref, event_series, sort_order) values
  ('SKIN_FREVO', 'CHARACTER_SKIN', 'Passista de Frevo', 'skin-frevo', 'CARNAVAL', 550),
  ('BANNER_CARNAVAL', 'PROFILE_BANNER', 'Banner Ladeira do Carnaval', 'banner-carnaval', 'CARNAVAL', 551),
  ('DECOR_CARNAVAL', 'ROOM_DECOR', 'Salão em Festa', 'sala-carnaval', 'CARNAVAL', 552);
insert into public.quests (key, event_series, metric, target, sort_order) values
  ('CARNAVAL_BLOCO', 'CARNAVAL', 'SESSIONS', 3, 1),
  ('CARNAVAL_FOTO', 'CARNAVAL', 'MEMORIES', 1, 2),
  ('CARNAVAL_APOTEOSE', 'CARNAVAL', 'GAMES', 1, 3);

-- O guarda-roupa só mostra festa pronta (com prêmios). O resto da função é o da ADR-097.
create or replace function private.wardrobe_at(p_user_id uuid, p_today date)
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select jsonb_build_object(
    'level', coalesce((select l.level from public.user_levels l where l.user_id = p_user_id), 1),
    'skins', coalesce((
      select jsonb_agg(jsonb_build_object(
        'id', r.id, 'key', r.key, 'name', r.name, 'asset_ref', r.asset_ref,
        'unlock_level', r.unlock_level, 'rarity', r.rarity, 'legendary', r.quest_from is not null,
        'event_series', r.event_series, 'unique', private.unique_edition(r.event_series),
        'unlocked_at', ur.unlocked_at,
        'quests', case when r.by_quests and ur.id is null
          then private.reward_quests(p_user_id, r, p_today) else '[]'::jsonb end
      ) order by r.sort_order)
      from public.rewards r
      left join public.user_rewards ur on ur.reward_id = r.id and ur.user_id = p_user_id
      where r.type = 'CHARACTER_SKIN'
        -- Presente fechado não conta o que tem dentro; evento que não volta não fica à vista.
        and (r.event_series is null or ur.id is not null or exists (
          select 1 from public.events e
          where e.series = r.event_series and e.kind = 'QUESTS' and e.ends_on >= p_today
        ))
    ), '[]'::jsonb),
    -- Efeitos, decorações e lembranças que a pessoa já tem.
    'items', coalesce((
      select jsonb_agg(jsonb_build_object(
        'id', r.id, 'type', r.type, 'name', r.name, 'asset_ref', r.asset_ref,
        'unique', private.unique_edition(r.event_series), 'unlocked_at', ur.unlocked_at,
        'evidence', ur.evidence
      ) order by ur.unlocked_at desc, r.sort_order)
      from public.user_rewards ur join public.rewards r on r.id = ur.reward_id
      where ur.user_id = p_user_id and r.type in ('CHARACTER_AURA', 'ROOM_DECOR', 'KEEPSAKE')
        and not r.by_quests
    ), '[]'::jsonb),
    -- Mascotes e efeitos de missão: os que a pessoa tem e os que faltam, com o caminho de cada um.
    'pieces', coalesce((
      select jsonb_agg(jsonb_build_object(
        'id', r.id, 'type', r.type, 'name', r.name, 'asset_ref', r.asset_ref, 'rarity', r.rarity,
        'unlocked_at', ur.unlocked_at,
        'quests', case when ur.id is null
          then private.reward_quests(p_user_id, r, p_today) else '[]'::jsonb end
      ) order by r.sort_order)
      from public.rewards r
      left join public.user_rewards ur on ur.reward_id = r.id and ur.user_id = p_user_id
      where r.type in ('CHARACTER_PET', 'CHARACTER_AURA') and r.by_quests
    ), '[]'::jsonb),
    'decor', (
      select r.asset_ref from public.user_settings s join public.rewards r on r.id = s.room_decor_reward_id
      where s.user_id = p_user_id
    ),
    -- Missões: o que está aberto e o que começa nos próximos três meses. Presente: só quando chega.
    'events', coalesce((
      select jsonb_agg(private.event_state(p_user_id, e, p_today) order by e.starts_on, e.key)
      from public.events e
      where e.ends_on >= p_today and e.starts_on <= p_today + case e.kind when 'GIFT' then 0 else 90 end
        and exists (select 1 from public.rewards r where r.event_series = e.series)
    ), '[]'::jsonb),
    -- Para quem ainda está com a versão anterior do app aberta, que mostra um evento só.
    'event', (
      select private.event_state(p_user_id, e, p_today)
      from public.events e
      where e.kind = 'QUESTS' and e.ends_on >= p_today and e.starts_on <= p_today + 90
        and exists (select 1 from public.rewards r where r.event_series = e.series)
      order by e.starts_on limit 1
    )
  );
$$;

-- As festas dos próximos doze meses. Só datas: nada do que tem dentro de um presente.
create function public.festival_calendar()
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_uid uuid := private.require_uid();
  v_today date := private.event_today(v_uid);
begin
  return coalesce((
    select jsonb_agg(jsonb_build_object('key', e.key, 'series', e.series, 'name', e.name,
      'starts_on', e.starts_on, 'ends_on', e.ends_on, 'open', e.starts_on <= v_today,
      'ready', exists (select 1 from public.rewards r where r.event_series = e.series))
      order by e.starts_on, e.key)
    from public.events e
    where e.ends_on >= v_today and e.starts_on < v_today + 365
  ), '[]'::jsonb);
end;
$$;

revoke all on function private.easter_sunday(integer) from public, anon, authenticated;
revoke all on function public.festival_calendar() from public, anon;
grant execute on function private.easter_sunday(integer) to service_role;
grant execute on function public.festival_calendar() to authenticated, service_role;
