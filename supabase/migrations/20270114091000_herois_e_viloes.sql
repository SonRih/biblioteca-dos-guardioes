-- ADR-120 — Heróis e Vilões: duas coleções de skins fechadas, cada uma com rara, épica e lendária.
alter table public.rewards drop constraint rewards_collection;
alter table public.rewards add constraint rewards_collection check (
  collection is null
  or (type = 'CHARACTER_SKIN' and collection in ('MAR', 'ORIENTE', 'CYBER', 'RUNAS', 'MITOS', 'SOMBRAS', 'HEROIS', 'VILOES'))
);

-- A lendária conta só o que for registrado a partir de hoje, como as outras.
insert into public.rewards (key, type, name, asset_ref, by_quests, quest_from, rarity, collection, sort_order) values
  ('SKIN_MAREANTE', 'CHARACTER_SKIN', 'Lâmina da Maré', 'skin-mareante', true, null, 'RARE', 'HEROIS', 700),
  ('SKIN_RELAMPAGO', 'CHARACTER_SKIN', 'Punho do Relâmpago', 'skin-relampago', true, null, 'EPIC', 'HEROIS', 701),
  ('SKIN_ALVORADA', 'CHARACTER_SKIN', 'Guardião da Alvorada', 'skin-alvorada', true, '2026-12-29', 'LEGENDARY', 'HEROIS', 702),
  ('SKIN_CARMESIM', 'CHARACTER_SKIN', 'Lâmina Carmesim', 'skin-carmesim', true, null, 'RARE', 'VILOES', 710),
  ('SKIN_VEU', 'CHARACTER_SKIN', 'Soberana do Véu', 'skin-veu', true, null, 'EPIC', 'VILOES', 711),
  ('SKIN_VAZIO', 'CHARACTER_SKIN', 'General do Vazio', 'skin-vazio', true, '2026-12-29', 'LEGENDARY', 'VILOES', 712);

insert into public.quests (key, reward_id, metric, genres, target, sort_order)
select q.key, r.id, q.metric, q.genres, q.target, q.ord
from (values
  ('MAREANTE_1', 'SKIN_MAREANTE', 'GAMES', null::text[], 5, 1),
  ('RELAMPAGO_1', 'SKIN_RELAMPAGO', 'HIGH_RATED', null, 5, 1),
  ('RELAMPAGO_2', 'SKIN_RELAMPAGO', 'MEMORIES', null, 5, 2),
  ('ALVORADA_1', 'SKIN_ALVORADA', 'GAMES', null, 10, 1),
  ('ALVORADA_2', 'SKIN_ALVORADA', 'HIGH_RATED', null, 3, 2),
  ('CARMESIM_1', 'SKIN_CARMESIM', 'GENRES', null, 5, 1),
  ('VEU_1', 'SKIN_VEU', 'HOURS', null, 40, 1),
  ('VEU_2', 'SKIN_VEU', 'GAMES', null, 8, 2),
  ('VAZIO_1', 'SKIN_VAZIO', 'GAMES', null, 10, 1),
  ('VAZIO_2', 'SKIN_VAZIO', 'HOURS', null, 60, 2)
) as q (key, reward, metric, genres, target, ord)
join public.rewards r on r.key = q.reward;

-- Rara → Épica → Lendária, como nas outras coleções (ADR-112).
update public.rewards r set requires_reward_id = p.id
from public.rewards p
where r.collection in ('HEROIS', 'VILOES') and p.collection = r.collection and p.sort_order = r.sort_order - 1;
