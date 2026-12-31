-- ADR-122 — Personagem por peças: calça, calçado e luvas de outra roupa, cor da barba e uma cor por zona de cada peça.
create or replace function private.character_look_ok(p_look jsonb)
returns boolean
language sql
immutable
set search_path = ''
as $$
  select p_look is null or (
    jsonb_typeof(p_look) = 'object'
    and octet_length(p_look::text) <= 4000
    and not exists (
      select 1 from jsonb_each(p_look) as e(key, value)
      where not case
        when e.key in (
          'skin', 'eyeColor', 'markColor', 'hairColor', 'beardColor', 'petColor',
          -- Uma cor por parte: visuais guardados antes desta versão.
          'outfitColor', 'hatColor', 'glassesColor', 'maskColor', 'earColor', 'neckColor', 'wristColor',
          'backColor', 'leftColor', 'rightColor', 'cape'
        )
          then e.value = 'null'::jsonb or (jsonb_typeof(e.value) = 'string' and e.value #>> '{}' ~ '^#[0-9a-f]{6}$')
        when e.key in (
          'eyes', 'brows', 'mouth', 'mark', 'hair', 'beard', 'outfit', 'legs', 'feet', 'gloves', 'hat', 'glasses',
          'mask', 'ear', 'neck', 'wrist', 'back', 'left', 'right', 'pet', 'aura', 'face', 'stage', 'stand'
        )
          then e.value = 'null'::jsonb or (jsonb_typeof(e.value) = 'string' and e.value #>> '{}' ~ '^[a-z]{2,20}$')
        when e.key = 'body' then e.value in ('"m"'::jsonb, '"f"'::jsonb)
        -- A parte vestida e a zona dela: {"roupa.a": "#1f3b5c"}.
        when e.key = 'paints' then
          jsonb_typeof(e.value) = 'object'
          and (select count(*) from jsonb_object_keys(e.value)) <= 80
          and not exists (
            select 1 from jsonb_each(case when jsonb_typeof(e.value) = 'object' then e.value else '{}'::jsonb end) as c(key, value)
            where c.key !~ '^[a-z]{2,10}[.][a-z]$'
              or jsonb_typeof(c.value) <> 'string'
              or c.value #>> '{}' !~ '^#[0-9a-f]{6}$'
          )
        else false
      end
    )
  );
$$;

-- Peça de skin só com a skin ganha, também na calça, no calçado, nas luvas e em cada mão.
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
          'skin-' || (p_look ->> 'outfit'), 'skin-' || (p_look ->> 'legs'), 'skin-' || (p_look ->> 'feet'),
          'skin-' || (p_look ->> 'gloves'), 'skin-' || (p_look ->> 'hat'), 'aura-' || (p_look ->> 'aura'),
          'mascote-' || (p_look ->> 'pet')
        )
        -- Nas mãos, "cristal" e "lanterna" são itens livres com nome de skin, e a abóbora é da skin da lanterna.
        or r.asset_ref in (
          select 'skin-' || case h.item when 'abobora' then 'lanterna' else h.item end
          from (values (p_look ->> 'left'), (p_look ->> 'right')) as h(item)
          where h.item not in ('cristal', 'lanterna')
        )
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

-- Era Perdida: a coleção pré-histórica. E o Jarl da Nevasca, lendário sem coleção.
alter table public.rewards drop constraint rewards_collection;
alter table public.rewards add constraint rewards_collection check (
  collection is null
  or (type = 'CHARACTER_SKIN' and collection in (
    'MAR', 'ORIENTE', 'CYBER', 'RUNAS', 'MITOS', 'SOMBRAS', 'HEROIS', 'VILOES', 'ERA'
  ))
);

insert into public.rewards (key, type, name, asset_ref, by_quests, quest_from, rarity, collection, sort_order) values
  ('SKIN_NEANDERTAL', 'CHARACTER_SKIN', 'Neandertal', 'skin-neandertal', true, null, 'RARE', 'ERA', 720),
  ('SKIN_SELVAGEM', 'CHARACTER_SKIN', 'Filha da Mata', 'skin-selvagem', true, null, 'EPIC', 'ERA', 721),
  ('SKIN_PRESAS', 'CHARACTER_SKIN', 'Caçadora de Tiranos', 'skin-presas', true, '2026-12-31', 'LEGENDARY', 'ERA', 722),
  ('SKIN_JARL', 'CHARACTER_SKIN', 'Jarl da Nevasca', 'skin-jarl', true, null, 'LEGENDARY', null, 527);

insert into public.quests (key, reward_id, metric, genres, target, sort_order)
select q.key, r.id, q.metric, q.genres, q.target, q.ord
from (values
  ('NEANDERTAL_1', 'SKIN_NEANDERTAL', 'DECADES', null::text[], 3, 1),
  ('SELVAGEM_1', 'SKIN_SELVAGEM', 'DECADES', null, 4, 1),
  ('SELVAGEM_2', 'SKIN_SELVAGEM', 'GAMES', array['adventure'], 6, 2),
  ('PRESAS_1', 'SKIN_PRESAS', 'GAMES', null, 10, 1),
  ('PRESAS_2', 'SKIN_PRESAS', 'REPLAYS', null, 2, 2),
  ('JARL_1', 'SKIN_JARL', 'COOP_GAMES', null, 8, 1),
  ('JARL_2', 'SKIN_JARL', 'HOURS', null, 60, 2)
) as q (key, reward, metric, genres, target, ord)
join public.rewards r on r.key = q.reward;

update public.rewards r set requires_reward_id = p.id
from public.rewards p
where r.collection = 'ERA' and p.collection = 'ERA' and p.sort_order = r.sort_order - 1;
