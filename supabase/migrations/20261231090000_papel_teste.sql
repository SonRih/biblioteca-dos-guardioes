-- Fase 15.7 (ADR-098): papel da conta de testes. O valor novo do enum só pode ser usado depois do commit,
-- por isso esta migration vem sozinha.
alter type public.app_role add value if not exists 'TESTER';
