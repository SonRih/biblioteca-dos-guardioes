-- Fase 15.6 (ADR-097): mascote é recompensa. O valor novo do enum só pode ser usado depois do commit, por
-- isso esta migration vem sozinha.
alter type public.reward_type add value if not exists 'CHARACTER_PET';
