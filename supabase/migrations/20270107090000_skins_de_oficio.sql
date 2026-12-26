-- ADR-108: quatro skins de ofício, ganhas pelo que a pessoa joga (contam os jogos que ela já zerou).
insert into public.rewards (key, type, name, asset_ref, by_quests, quest_from, rarity, sort_order) values
  ('SKIN_FERREIRO', 'CHARACTER_SKIN', 'Ferreiro do Vulcão', 'skin-ferreiro', true, null, 'RARE', 517),
  ('SKIN_ALQUIMIA', 'CHARACTER_SKIN', 'Aprendiz de Poções', 'skin-alquimia', true, null, 'RARE', 518),
  ('SKIN_RELOJOEIRA', 'CHARACTER_SKIN', 'Relojoeira de Latão', 'skin-relojoeira', true, null, 'EPIC', 519),
  ('SKIN_GATUNO', 'CHARACTER_SKIN', 'Gatuno de Gala', 'skin-gatuno', true, null, 'RARE', 525);

insert into public.quests (key, reward_id, metric, genres, target, sort_order)
select q.key, r.id, q.metric, q.genres, q.target, 1
from (values
  ('FERREIRO_PLATAFORMA', 'SKIN_FERREIRO', 'GAMES', array['platform'], 5),
  ('ALQUIMIA_INDIE', 'SKIN_ALQUIMIA', 'GAMES', array['indie'], 5),
  ('RELOJOEIRA_SIMULACAO', 'SKIN_RELOJOEIRA', 'GAMES', array['simulator'], 5),
  ('GATUNO_COOP', 'SKIN_GATUNO', 'COOP_GAMES', null, 3)
) as q (key, reward, metric, genres, target)
join public.rewards r on r.key = q.reward;
