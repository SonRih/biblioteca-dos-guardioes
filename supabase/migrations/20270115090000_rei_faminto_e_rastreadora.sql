-- ADR-121 — Acabamento alto: o vilão lendário virou o Rei Faminto, e a Rastreadora entra no guarda-roupa.
update public.rewards set name = 'Rei Faminto' where key = 'SKIN_VAZIO';

insert into public.rewards (key, type, name, asset_ref, by_quests, quest_from, rarity, sort_order) values
  ('SKIN_RASTREADORA', 'CHARACTER_SKIN', 'Rastreadora', 'skin-rastreadora', true, null, 'EPIC', 526);

-- Quem segue rastro anota o caminho: jogos de tiro zerados e sessões registradas.
insert into public.quests (key, reward_id, metric, genres, target, sort_order)
select q.key, r.id, q.metric, q.genres, q.target, q.ord
from (values
  ('RASTREADORA_1', 'GAMES', array['shooter'], 3, 1),
  ('RASTREADORA_2', 'SESSIONS', null::text[], 10, 2)
) as q (key, metric, genres, target, ord)
join public.rewards r on r.key = 'SKIN_RASTREADORA';
