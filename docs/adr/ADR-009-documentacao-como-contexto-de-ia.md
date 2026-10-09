# ADR-009 — Documentação como contexto de IA

- **Status:** APROVADA
- **Data:** anterior a 2026-10-08 (migrada para este formato em 2026-10-08)

## Contexto

O desenvolvimento é feito com apoio de agentes de IA (Claude Code). Sem contexto versionado, cada sessão pode reinventar decisões.

## Decisão

A documentação versionada (`CLAUDE.md`, `docs/`, `docs/adr/`) é parte do processo de desenvolvimento e deve ser consultada pelo agente antes de alterar arquitetura, banco, autenticação ou regras.

## Alternativas consideradas

- **Contexto apenas na conversa**: rejeitada; não sobrevive entre sessões.

## Consequências

- Toda decisão estrutural aprovada vira ADR.
- Docs são atualizados junto com a implementação.
