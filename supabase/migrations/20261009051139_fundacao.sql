-- Fase 0 — migration base.
--
-- Sem tabelas de domínio (entram na Fase 1, ADR-033). Contém apenas o necessário
-- para os testes de banco (ADR-024) e de inventário de segurança (ADR-030).

-- pgTAP no schema `extensions` (convenção do Supabase), fora do schema exposto `public`.
create extension if not exists pgtap with schema extensions;
