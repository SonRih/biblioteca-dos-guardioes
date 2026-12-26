-- Fase 15.6 (ADR-097): três skins lendárias, quatro criaturas, sete mascotes e oito efeitos, todos por
-- missão. `claim_skin` já entrega qualquer recompensa de missão; aqui entram o catálogo e a leitura.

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
          'neck', 'wrist', 'back', 'left', 'right', 'pet', 'aura', 'face'
        )
          then e.value = 'null'::jsonb or (jsonb_typeof(e.value) = 'string' and e.value #>> '{}' ~ '^[a-z]{2,20}$')
        else false
      end
    )
  );
$$;


-- Skin, mascote e efeito só vestem quem os ganhou.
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
      and r.asset_ref in (
        'skin-' || (p_look ->> 'outfit'), 'skin-' || (p_look ->> 'hat'), 'aura-' || (p_look ->> 'aura'),
        'mascote-' || (p_look ->> 'pet')
      )
      and not exists (
        select 1 from public.user_rewards ur where ur.user_id = p_user_id and ur.reward_id = r.id
      )
  );
$$;

alter table public.rewards add constraint rewards_pet_asset check (
  type <> 'CHARACTER_PET' or coalesce(asset_ref ~ '^mascote-[a-z]{2,20}$', false)
);
create unique index rewards_pet_asset_idx on public.rewards (asset_ref) where type = 'CHARACTER_PET';

insert into public.rewards (key, type, name, asset_ref, by_quests, quest_from, rarity, sort_order) values
  ('SKIN_LOBISOMEM', 'CHARACTER_SKIN', 'Lobisomem da Alcateia', 'skin-lobisomem', true, null, 'RARE', 513),
  ('SKIN_ROBO', 'CHARACTER_SKIN', 'Robô de Fliperama', 'skin-robo', true, null, 'RARE', 514),
  ('SKIN_CIBORGUE', 'CHARACTER_SKIN', 'Ciborgue Rebelde', 'skin-ciborgue', true, null, 'EPIC', 515),
  ('SKIN_VAMPIRO', 'CHARACTER_SKIN', 'Conde da Meia-Noite', 'skin-vampiro', true, null, 'EPIC', 516),
  ('SKIN_CREPUSCULO', 'CHARACTER_SKIN', 'Cavaleiro do Crepúsculo', 'skin-crepusculo', true, '2026-12-26', 'LEGENDARY', 522),
  ('SKIN_VALQUIRIA', 'CHARACTER_SKIN', 'Valquíria Celeste', 'skin-valquiria', true, '2026-12-26', 'LEGENDARY', 523),
  ('SKIN_COMETA', 'CHARACTER_SKIN', 'Sentinela do Cometa', 'skin-cometa', true, '2026-12-26', 'LEGENDARY', 524),
  ('PET_GATO', 'CHARACTER_PET', 'Gatinho Pirata', 'mascote-gato', true, null, 'UNCOMMON', 550),
  ('PET_LOBO', 'CHARACTER_PET', 'Lobinho das Nuvens', 'mascote-lobo', true, null, 'UNCOMMON', 551),
  ('PET_CORUJA', 'CHARACTER_PET', 'Coruja Mecânica', 'mascote-coruja', true, null, 'RARE', 552),
  ('PET_ROBO', 'CHARACTER_PET', 'Robozinho Flutuante', 'mascote-robo', true, null, 'RARE', 553),
  ('PET_MORCEGO', 'CHARACTER_PET', 'Morceguinho', 'mascote-morcego', true, null, 'RARE', 554),
  ('PET_DRAGAO', 'CHARACTER_PET', 'Mini Dragão', 'mascote-dragao', true, null, 'EPIC', 555),
  ('PET_FENIX', 'CHARACTER_PET', 'Pássaro de Fogo', 'mascote-fenix', true, null, 'EPIC', 556),
  ('AURA_VENTO', 'CHARACTER_AURA', 'Vento Giratório', 'aura-vento', true, null, 'UNCOMMON', 560),
  ('AURA_PETALAS', 'CHARACTER_AURA', 'Pétalas ao Vento', 'aura-petalas', true, null, 'UNCOMMON', 561),
  ('AURA_ONDAS', 'CHARACTER_AURA', 'Bolhas do Mar', 'aura-ondas', true, null, 'RARE', 562),
  ('AURA_ENGRENAGENS', 'CHARACTER_AURA', 'Engrenagens', 'aura-engrenagens', true, null, 'RARE', 563),
  ('AURA_NEVOA', 'CHARACTER_AURA', 'Névoa Sombria', 'aura-nevoa', true, null, 'RARE', 564),
  ('AURA_CHAMAS', 'CHARACTER_AURA', 'Chamas', 'aura-chamas', true, null, 'EPIC', 565),
  ('AURA_RAIOS', 'CHARACTER_AURA', 'Raios Azuis', 'aura-raios', true, null, 'EPIC', 566),
  ('AURA_DOURADA', 'CHARACTER_AURA', 'Energia Dourada', 'aura-dourada', true, null, 'LEGENDARY', 567);

insert into public.quests (key, reward_id, metric, genres, target, sort_order)
select q.key, r.id, q.metric, q.genres, q.target, q.ord
from (values
  ('LOBISOMEM_COOP', 'SKIN_LOBISOMEM', 'COOP_GAMES', null, 5, 1),
  ('ROBO_HORAS', 'SKIN_ROBO', 'HOURS', null, 60, 1),
  ('CIBORGUE_CORRIDA', 'SKIN_CIBORGUE', 'GAMES', array['racing'], 5, 1),
  ('VAMPIRO_REPLAYS', 'SKIN_VAMPIRO', 'REPLAYS', null, 3, 1),
  ('CREPUSCULO_ACAO', 'SKIN_CREPUSCULO', 'GAMES', array['role-playing-rpg', 'hack-and-slash-beat-em-up'], 4, 1),
  ('CREPUSCULO_NOTA', 'SKIN_CREPUSCULO', 'HIGH_RATED', null, 2, 2),
  ('CREPUSCULO_HORAS', 'SKIN_CREPUSCULO', 'HOURS', null, 80, 3),
  ('VALQUIRIA_JOGOS', 'SKIN_VALQUIRIA', 'GAMES', null, 10, 1),
  ('VALQUIRIA_COOP', 'SKIN_VALQUIRIA', 'COOP_GAMES', null, 4, 2),
  ('VALQUIRIA_MEMORIAS', 'SKIN_VALQUIRIA', 'MEMORIES', null, 12, 3),
  ('COMETA_GENEROS', 'SKIN_COMETA', 'GENRES', null, 8, 1),
  ('COMETA_DECADAS', 'SKIN_COMETA', 'DECADES', null, 3, 2),
  ('COMETA_SESSOES', 'SKIN_COMETA', 'SESSIONS', null, 40, 3),
  ('GATO_AVENTURA', 'PET_GATO', 'GAMES', array['adventure'], 5, 1),
  ('LOBO_COOP', 'PET_LOBO', 'COOP_GAMES', null, 2, 1),
  ('CORUJA_ENIGMAS', 'PET_CORUJA', 'GAMES', array['puzzle'], 4, 1),
  ('ROBOZINHO_SIMULACAO', 'PET_ROBO', 'GAMES', array['simulator'], 3, 1),
  ('MORCEGO_SESSOES', 'PET_MORCEGO', 'SESSIONS', null, 20, 1),
  ('DRAGAO_RPG', 'PET_DRAGAO', 'GAMES', array['role-playing-rpg'], 10, 1),
  ('FENIX_REPLAYS', 'PET_FENIX', 'REPLAYS', null, 2, 1),
  ('VENTO_PLATAFORMA', 'AURA_VENTO', 'GAMES', array['platform'], 5, 1),
  ('PETALAS_MEMORIAS', 'AURA_PETALAS', 'MEMORIES', null, 10, 1),
  ('ONDAS_GENEROS', 'AURA_ONDAS', 'GENRES', null, 6, 1),
  ('ENGRENAGENS_HORAS', 'AURA_ENGRENAGENS', 'HOURS', null, 40, 1),
  ('NEVOA_DECADAS', 'AURA_NEVOA', 'DECADES', null, 3, 1),
  ('CHAMAS_NOTA', 'AURA_CHAMAS', 'HIGH_RATED', null, 5, 1),
  ('RAIOS_LUTA', 'AURA_RAIOS', 'GAMES', array['fighting', 'hack-and-slash-beat-em-up'], 4, 1),
  ('DOURADA_JOGOS', 'AURA_DOURADA', 'GAMES', null, 50, 1)
) as q (key, reward_key, metric, genres, target, ord)
join public.rewards r on r.key = q.reward_key;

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
    ), '[]'::jsonb),
    -- Para quem ainda está com a versão anterior do app aberta, que mostra um evento só.
    'event', (
      select private.event_state(p_user_id, e, p_today)
      from public.events e
      where e.kind = 'QUESTS' and e.ends_on >= p_today and e.starts_on <= p_today + 90
      order by e.starts_on limit 1
    )
  );
$$;
