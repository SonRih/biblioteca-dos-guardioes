-- ADR-107: Folclore, Dia das Crianças e Halloween, com skins de festa no nível das lendárias.
--
-- Folclore e Halloween são de missão: a skin é da edição de 2027; banner e sala voltam todo ano. O Dia das
-- Crianças é presente, e tudo o que vem na caixa é só daquela edição: em 2028 o presente é outro.

-- Festa que acontece uma vez só: tudo o que é dela é de edição única, não apenas a skin.
update public.rewards set event_edition = e.key
from public.events e
where rewards.event_series = e.series and e.series in ('NATAL_2026', 'ANO_DA_CABRA') and rewards.event_edition is null;

insert into public.rewards (key, type, name, asset_ref, event_series, event_edition, sort_order) values
  ('SKIN_VENTOS', 'CHARACTER_SKIN', 'Domadora de Ventos', 'skin-ventos', 'FOLCLORE', 'FOLCLORE_2027', 640),
  ('BANNER_FOLCLORE', 'PROFILE_BANNER', 'Banner Rio das Lendas', 'banner-folclore', 'FOLCLORE', null, 641),
  ('DECOR_FOLCLORE', 'ROOM_DECOR', 'Clareira Encantada', 'sala-folclore', 'FOLCLORE', null, 642),
  ('SKIN_LANTERNA', 'CHARACTER_SKIN', 'Guarda-Lanterna', 'skin-lanterna', 'HALLOWEEN', 'HALLOWEEN_2027', 650),
  ('BANNER_HALLOWEEN', 'PROFILE_BANNER', 'Banner Casarão da Lua', 'banner-halloween', 'HALLOWEEN', null, 651),
  ('DECOR_HALLOWEEN', 'ROOM_DECOR', 'Sala Assombrada', 'sala-halloween', 'HALLOWEEN', null, 652),
  ('CARD_CRIANCAS_2027', 'KEEPSAKE', 'Cartão do Dia das Crianças de 2027', 'cartao-criancas', 'DIA_DAS_CRIANCAS', 'DIA_DAS_CRIANCAS_2027', 660),
  ('AURA_CRIANCAS_2027', 'CHARACTER_AURA', 'Aviões de Papel', 'aura-avioes', 'DIA_DAS_CRIANCAS', 'DIA_DAS_CRIANCAS_2027', 661),
  ('SKIN_PAPELAO', 'CHARACTER_SKIN', 'Herói de Papelão', 'skin-papelao', 'DIA_DAS_CRIANCAS', 'DIA_DAS_CRIANCAS_2027', 662),
  ('BORDER_CRIANCAS_2027', 'AVATAR_BORDER', 'Coroa de Papelão', 'border-brinquedos', 'DIA_DAS_CRIANCAS', 'DIA_DAS_CRIANCAS_2027', 663),
  ('BANNER_CRIANCAS_2027', 'PROFILE_BANNER', 'Banner Castelo de Blocos', 'banner-brinquedos', 'DIA_DAS_CRIANCAS', 'DIA_DAS_CRIANCAS_2027', 664),
  ('DECOR_CRIANCAS_2027', 'ROOM_DECOR', 'Quarto de Brinquedos', 'sala-brinquedos', 'DIA_DAS_CRIANCAS', 'DIA_DAS_CRIANCAS_2027', 665),
  ('TITLE_CRIANCAS_2027', 'TITLE', 'Eterna Criança', null, 'DIA_DAS_CRIANCAS', 'DIA_DAS_CRIANCAS_2027', 666);

-- Skin de festa é sempre de edição única, e o app diz isso no cartão dela.
update public.rewards set rarity = 'UNIQUE' where type = 'CHARACTER_SKIN' and event_edition is not null;

insert into public.quests (key, event_series, metric, target, sort_order) values
  ('FOLCLORE_RASTRO', 'FOLCLORE', 'SESSIONS', 3, 1),
  ('FOLCLORE_CAUSO', 'FOLCLORE', 'MEMORIES', 1, 2),
  ('FOLCLORE_VENTO', 'FOLCLORE', 'GAMES', 1, 3),
  ('HALLOWEEN_RONDA', 'HALLOWEEN', 'SESSIONS', 3, 1),
  ('HALLOWEEN_RETRATO', 'HALLOWEEN', 'MEMORIES', 1, 2),
  ('HALLOWEEN_VELA', 'HALLOWEEN', 'GAMES', 1, 3);

-- A mesma função da ADR-105. Muda o presente: ter aberto o de um ano não conta como aberto o do seguinte.
create or replace function private.event_state(p_user_id uuid, p_event public.events, p_today date)
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  with m as (
    select q.key, q.metric, q.target, q.sort_order,
      case when p_today < p_event.starts_on then 0
        else private.quest_value(p_user_id, q.metric, q.genres, p_event.starts_on, p_event.ends_on) end as value
    from public.quests q where q.event_series = p_event.series
  ),
  owned as (
    select r.id, ur.unlocked_at
    from public.user_rewards ur join public.rewards r on r.id = ur.reward_id
    where ur.user_id = p_user_id and r.event_series = p_event.series
  ),
  picked as (
    select o.id from owned o
    where private.user_local_date(p_user_id, o.unlocked_at) between p_event.starts_on and p_event.ends_on
    limit 1
  )
  select jsonb_build_object(
    'key', p_event.key,
    'series', p_event.series,
    'kind', p_event.kind,
    'name', p_event.name,
    'starts_on', p_event.starts_on,
    'ends_on', p_event.ends_on,
    'open', p_today between p_event.starts_on and p_event.ends_on,
    'needs', p_event.needs,
    'done', (select count(*) from m where m.value >= m.target),
    'picked', case when p_event.kind = 'QUESTS' then (select p.id from picked p) end,
    'claimed', p_event.kind = 'GIFT' and exists (
      select 1 from owned o join private.event_prizes(p_event) r on r.id = o.id),
    'quests', coalesce((
      select jsonb_agg(jsonb_build_object('key', m.key, 'metric', m.metric, 'genres', null,
        'value', m.value, 'target', m.target, 'done', m.value >= m.target) order by m.sort_order) from m
    ), '[]'::jsonb),
    'prizes', coalesce((
      select jsonb_agg(jsonb_build_object('id', r.id, 'type', r.type, 'name', r.name,
        'asset_ref', r.asset_ref, 'owned', o.id is not null, 'unique', r.event_edition is not null)
        order by r.sort_order)
      from private.event_prizes(p_event) r
      left join owned o on o.id = r.id
    ), '[]'::jsonb)
  );
$$;

-- A mesma função da ADR-106. Muda a origem de "edição única" nos itens: a coluna, e não a contagem de festas.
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
        'event_series', r.event_series, 'unique', r.event_edition is not null,
        'unlocked_at', ur.unlocked_at, 'collection', r.collection,
        -- Jogos zerados depois de ganhar a lendária: abrem os estágios dela.
        'finished', case when r.collection is not null and r.quest_from is not null and ur.id is not null
          then private.finished_since(p_user_id, ur.unlocked_at) end,
        'quests', case when r.by_quests and ur.id is null
          then private.reward_quests(p_user_id, r, p_today) else '[]'::jsonb end
      ) order by r.sort_order)
      from public.rewards r
      left join public.user_rewards ur on ur.reward_id = r.id and ur.user_id = p_user_id
      where r.type = 'CHARACTER_SKIN'
        -- Presente fechado não conta o que tem dentro; evento só aparece quando é anunciado.
        and (r.event_series is null or ur.id is not null or exists (
          select 1 from public.events e
          where e.key = r.event_edition and e.kind = 'QUESTS' and e.ends_on >= p_today
            and e.starts_on <= p_today + private.event_notice()
        ))
    ), '[]'::jsonb),
    -- Efeitos, decorações e lembranças que a pessoa já tem.
    'items', coalesce((
      select jsonb_agg(jsonb_build_object(
        'id', r.id, 'type', r.type, 'name', r.name, 'asset_ref', r.asset_ref,
        'unique', r.event_edition is not null, 'unlocked_at', ur.unlocked_at,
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
    -- O gênero do último jogo zerado dá a cor da nuvem do Feiticeiro das Tempestades.
    'last_genre', private.last_genre(p_user_id),
    'decor', (
      select r.asset_ref from public.user_settings s join public.rewards r on r.id = s.room_decor_reward_id
      where s.user_id = p_user_id
    ),
    -- Missões: o que está aberto e o que começa em até uma semana. Presente: só quando chega.
    'events', coalesce((
      select jsonb_agg(private.event_state(p_user_id, e, p_today) order by e.starts_on, e.key)
      from public.events e
      where e.ends_on >= p_today and e.starts_on <= p_today + case e.kind when 'GIFT' then 0 else private.event_notice() end
        and exists (select 1 from private.event_prizes(e))
    ), '[]'::jsonb),
    -- Para quem ainda está com a versão anterior do app aberta, que mostra um evento só.
    'event', (
      select private.event_state(p_user_id, e, p_today)
      from public.events e
      where e.kind = 'QUESTS' and e.ends_on >= p_today and e.starts_on <= p_today + private.event_notice()
        and exists (select 1 from private.event_prizes(e))
      order by e.starts_on limit 1
    )
  );
$$;

drop function private.unique_edition(text);
