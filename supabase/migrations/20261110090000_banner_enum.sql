-- Fase 13A — passo 1 do banner de perfil (ADR-054, emenda; ADR-066 não se aplica aqui).
--
-- Um valor novo de enum só pode ser usado depois que a transação que o criou termina;
-- por isso a categoria PROFILE_BANNER entra sozinha nesta migration e é usada na seguinte.

alter type public.reward_type add value if not exists 'PROFILE_BANNER';
