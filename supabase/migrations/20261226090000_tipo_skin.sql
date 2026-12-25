-- Fase 15.3 (ADR-094): skins completas do personagem são recompensas. O valor novo do enum só pode ser
-- usado depois do commit, por isso esta migration vem sozinha.
alter type public.reward_type add value if not exists 'CHARACTER_SKIN';
