-- Fase 15.4 (ADR-095): efeito do personagem, decoração do quarto e lembrança são recompensas. Os valores
-- novos do enum só podem ser usados depois do commit, por isso esta migration vem sozinha.
alter type public.reward_type add value if not exists 'CHARACTER_AURA';
alter type public.reward_type add value if not exists 'ROOM_DECOR';
alter type public.reward_type add value if not exists 'KEEPSAKE';
