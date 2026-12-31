-- ADR-125 — Pedestal como recompensa. Valor novo de enum precisa de migration própria.
alter type public.reward_type add value if not exists 'CHARACTER_STAND';
