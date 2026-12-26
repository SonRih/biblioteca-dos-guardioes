-- ADR-106: seis coleções com dezoito skins, estágios das lendárias, pedestais e três mascotes.

alter table public.rewards add column collection text;
comment on column public.rewards.collection is
  'Coleção da skin (ADR-106): as três juntas liberam o pedestal dela. A lendária é a que tem `quest_from`.';
alter table public.rewards add constraint rewards_collection check (
  collection is null
  or (type = 'CHARACTER_SKIN' and collection in ('MAR', 'ORIENTE', 'CYBER', 'RUNAS', 'MITOS', 'SOMBRAS'))
);

insert into public.rewards (key, type, name, asset_ref, by_quests, quest_from, rarity, collection, sort_order) values
  ('SKIN_CAPITA', 'CHARACTER_SKIN', 'Capitã das Marés', 'skin-capita', true, null, 'RARE', 'MAR', 600),
  ('SKIN_NAVEGADOR', 'CHARACTER_SKIN', 'Navegador do Mapa Vivo', 'skin-navegador', true, null, 'RARE', 'MAR', 601),
  ('SKIN_CORSARIO', 'CHARACTER_SKIN', 'Corsário do Abismo', 'skin-corsario', true, '2026-12-27', 'LEGENDARY', 'MAR', 602),
  ('SKIN_BRASA', 'CHARACTER_SKIN', 'Espadachim da Brasa', 'skin-brasa', true, null, 'RARE', 'ORIENTE', 610),
  ('SKIN_TAMBOR', 'CHARACTER_SKIN', 'Mestre do Tambor', 'skin-tambor', true, null, 'RARE', 'ORIENTE', 611),
  ('SKIN_MONGE', 'CHARACTER_SKIN', 'Monge do Punho Solar', 'skin-monge', true, '2026-12-27', 'LEGENDARY', 'ORIENTE', 612),
  ('SKIN_PLASMA', 'CHARACTER_SKIN', 'Caçadora de Plasma', 'skin-plasma', true, null, 'RARE', 'CYBER', 620),
  ('SKIN_RONIN', 'CHARACTER_SKIN', 'Ronin Neon', 'skin-ronin', true, null, 'RARE', 'CYBER', 621),
  ('SKIN_ESTELAR', 'CHARACTER_SKIN', 'Piloto da Estrela Partida', 'skin-estelar', true, '2026-12-27', 'LEGENDARY', 'CYBER', 622),
  ('SKIN_RUNAS', 'CHARACTER_SKIN', 'Conjuradora de Runas', 'skin-runas', true, null, 'RARE', 'RUNAS', 630),
  ('SKIN_CARTOGRAFO', 'CHARACTER_SKIN', 'Cartógrafo das Estrelas', 'skin-cartografo', true, null, 'RARE', 'RUNAS', 631),
  ('SKIN_TEMPESTADE', 'CHARACTER_SKIN', 'Feiticeiro das Tempestades', 'skin-tempestade', true, '2026-12-27', 'LEGENDARY', 'RUNAS', 632),
  ('SKIN_JADE', 'CHARACTER_SKIN', 'Guardiã de Jade', 'skin-jade', true, null, 'RARE', 'MITOS', 640),
  ('SKIN_AURORA', 'CHARACTER_SKIN', 'Paladino da Aurora', 'skin-aurora', true, null, 'RARE', 'MITOS', 641),
  ('SKIN_TROVAO', 'CHARACTER_SKIN', 'Arauto do Trovão', 'skin-trovao', true, '2026-12-27', 'LEGENDARY', 'MITOS', 642),
  ('SKIN_CACADORA', 'CHARACTER_SKIN', 'Caçadora das Sombras', 'skin-cacadora', true, null, 'RARE', 'SOMBRAS', 650),
  ('SKIN_FANTASMA', 'CHARACTER_SKIN', 'Ninja Fantasma', 'skin-fantasma', true, null, 'RARE', 'SOMBRAS', 651),
  ('SKIN_CEIFADOR', 'CHARACTER_SKIN', 'Ceifador do Eclipse', 'skin-ceifador', true, '2026-12-27', 'LEGENDARY', 'SOMBRAS', 652),
  ('PET_CARANGUEJO', 'CHARACTER_PET', 'Caranguejo-lanterna', 'mascote-caranguejo', true, null, 'RARE', null, 557),
  ('PET_RAPOSA', 'CHARACTER_PET', 'Raposa de Brasa', 'mascote-raposa', true, null, 'RARE', null, 558),
  ('PET_CORVO', 'CHARACTER_PET', 'Corvo do Eclipse', 'mascote-corvo', true, null, 'EPIC', null, 559);

insert into public.quests (key, reward_id, metric, genres, target, sort_order)
select q.key, r.id, q.metric, q.genres, q.target, q.ord
from (values
  ('CAPITA_1', 'SKIN_CAPITA', 'GAMES', array['adventure'], 5, 1),
  ('NAVEGADOR_1', 'SKIN_NAVEGADOR', 'GENRES', null, 4, 1),
  ('CORSARIO_1', 'SKIN_CORSARIO', 'GAMES', array['adventure'], 8, 1),
  ('CORSARIO_2', 'SKIN_CORSARIO', 'HOURS', null, 40, 2),
  ('BRASA_1', 'SKIN_BRASA', 'GAMES', array['role-playing-rpg'], 5, 1),
  ('TAMBOR_1', 'SKIN_TAMBOR', 'GAMES', array['fighting'], 5, 1),
  ('MONGE_1', 'SKIN_MONGE', 'HOURS', null, 60, 1),
  ('MONGE_2', 'SKIN_MONGE', 'HIGH_RATED', null, 3, 2),
  ('PLASMA_1', 'SKIN_PLASMA', 'GAMES', array['shooter'], 5, 1),
  ('RONIN_1', 'SKIN_RONIN', 'GAMES', array['racing'], 5, 1),
  ('ESTELAR_1', 'SKIN_ESTELAR', 'DECADES', null, 4, 1),
  ('ESTELAR_2', 'SKIN_ESTELAR', 'GAMES', null, 8, 2),
  ('RUNAS_1', 'SKIN_RUNAS', 'GAMES', array['puzzle'], 5, 1),
  ('CARTOGRAFO_1', 'SKIN_CARTOGRAFO', 'GAMES', array['strategy', 'real-time-strategy-rts', 'turn-based-strategy-tbs'], 5, 1),
  ('TEMPESTADE_1', 'SKIN_TEMPESTADE', 'GENRES', null, 6, 1),
  ('TEMPESTADE_2', 'SKIN_TEMPESTADE', 'COOP_GAMES', null, 5, 2),
  ('JADE_1', 'SKIN_JADE', 'GAMES', array['platform'], 5, 1),
  ('AURORA_1', 'SKIN_AURORA', 'COOP_GAMES', null, 3, 1),
  ('TROVAO_1', 'SKIN_TROVAO', 'MEMORIES', null, 10, 1),
  ('TROVAO_2', 'SKIN_TROVAO', 'GAMES', null, 8, 2),
  ('CACADORA_1', 'SKIN_CACADORA', 'HIGH_RATED', null, 3, 1),
  ('FANTASMA_1', 'SKIN_FANTASMA', 'GAMES', array['hack-and-slash-beat-em-up'], 5, 1),
  ('CEIFADOR_1', 'SKIN_CEIFADOR', 'REPLAYS', null, 3, 1),
  ('CEIFADOR_2', 'SKIN_CEIFADOR', 'GAMES', null, 10, 2),
  ('CARANGUEJO_AVENTURA', 'PET_CARANGUEJO', 'GAMES', array['adventure'], 10, 1),
  ('RAPOSA_RPG', 'PET_RAPOSA', 'GAMES', array['role-playing-rpg'], 7, 1),
  ('CORVO_REPLAYS', 'PET_CORVO', 'REPLAYS', null, 4, 1)
) as q (key, reward_key, metric, genres, target, ord)
join public.rewards r on r.key = q.reward_key;

-- Jogos zerados depois de um momento, sem importação: a jornada da lendária conta daí em diante.
create function private.finished_since(p_user_id uuid, p_since timestamptz)
returns integer
language sql
stable
security definer
set search_path = ''
as $$
  select count(distinct c.user_game_id)::integer
  from public.game_completions c
  join public.user_games ug on ug.id = c.user_game_id and ug.deleted_at is null
  where c.user_id = p_user_id and c.deleted_at is null and c.origin <> 'IMPORT' and c.created_at > p_since
    and private.fits_period(c.completed_on, c.date_precision, private.user_local_date(p_user_id, p_since), 'infinity');
$$;

-- O gênero principal do último jogo zerado (o de data mais recente).
create function private.last_genre(p_user_id uuid)
returns text
language sql
stable
security definer
set search_path = ''
as $$
  select g.slug
  from public.game_completions c
  join public.user_games ug on ug.id = c.user_game_id and ug.deleted_at is null
  join public.game_genres gg on gg.game_id = ug.game_id
  join public.genres g on g.id = gg.genre_id
  where c.user_id = p_user_id and c.deleted_at is null and c.completed_on is not null
  order by c.completed_on desc, c.created_at desc, gg.is_primary desc, g.slug
  limit 1;
$$;

revoke all on function private.finished_since(uuid, timestamptz), private.last_genre(uuid)
  from public, anon, authenticated;
grant execute on function private.finished_since(uuid, timestamptz), private.last_genre(uuid) to service_role;

-- Duas chaves novas na aparência: `stage` (estágio da lendária) e `stand` (pedestal).
create or replace function private.character_look_ok(p_look jsonb)
returns boolean
language sql
immutable
set search_path = ''
as $$
  select p_look is null or (
    jsonb_typeof(p_look) = 'object'
    and octet_length(p_look::text) <= 1500
    and not exists (
      select 1 from jsonb_each(p_look) as e(key, value)
      where not case
        when e.key in (
          'skin', 'eyeColor', 'markColor', 'hairColor', 'outfitColor', 'hatColor', 'glassesColor',
          'maskColor', 'earColor', 'neckColor', 'wristColor', 'backColor', 'leftColor', 'rightColor', 'petColor', 'cape'
        )
          then e.value = 'null'::jsonb or (jsonb_typeof(e.value) = 'string' and e.value #>> '{}' ~ '^#[0-9a-f]{6}$')
        when e.key in (
          'eyes', 'brows', 'mouth', 'mark', 'hair', 'beard', 'outfit', 'hat', 'glasses', 'mask', 'ear',
          'neck', 'wrist', 'back', 'left', 'right', 'pet', 'aura', 'face', 'stage', 'stand'
        )
          then e.value = 'null'::jsonb or (jsonb_typeof(e.value) = 'string' and e.value #>> '{}' ~ '^[a-z]{2,20}$')
        else false
      end
    )
  );
$$;

-- Peça de cada mão, estágio e pedestal também só valem para quem os ganhou.
create or replace function private.look_allowed(p_user_id uuid, p_look jsonb)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select not exists (
    select 1 from public.rewards r
    where r.type in ('CHARACTER_SKIN', 'CHARACTER_AURA', 'CHARACTER_PET')
      and (
        r.asset_ref in (
          'skin-' || (p_look ->> 'outfit'), 'skin-' || (p_look ->> 'hat'), 'aura-' || (p_look ->> 'aura'),
          'mascote-' || (p_look ->> 'pet')
        )
        -- Só as coleções têm mãos avulsas: há peça livre com o mesmo nome de skin antiga.
        or (r.collection is not null
          and r.asset_ref in ('skin-' || (p_look ->> 'left'), 'skin-' || (p_look ->> 'right')))
        -- O pedestal pede a coleção inteira.
        or r.collection = (
          select s.collection from public.rewards s
          where s.type = 'CHARACTER_SKIN' and s.asset_ref = 'skin-' || (p_look ->> 'stand')
        )
      )
      and not exists (
        select 1 from public.user_rewards ur where ur.user_id = p_user_id and ur.reward_id = r.id
      )
  )
  -- O estágio só importa com a lendária vestida.
  and not exists (
    select 1 from public.rewards r
    join public.user_rewards ur on ur.reward_id = r.id and ur.user_id = p_user_id
    where r.collection is not null and r.quest_from is not null
      and p_look ->> 'stage' is not null
      and r.asset_ref = 'skin-' || (p_look ->> 'outfit')
      and private.finished_since(p_user_id, ur.unlocked_at) < case p_look ->> 'stage' when 'dois' then 3 else 8 end
  );
$$;

-- A mesma função da ADR-105, com a coleção, os jogos depois da lendária e o último gênero.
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
