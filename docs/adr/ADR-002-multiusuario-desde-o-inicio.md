# ADR-002 — Multiusuário desde o início

- **Status:** APROVADA
- **Data:** anterior a 2026-10-08 (migrada para este formato em 2026-10-08)
- **Relacionadas:** ADR-008, ADR-018, ADR-030

## Contexto

O projeto começa com um único usuário (o dono), mas deve crescer para amigos e uma pequena comunidade sem reescrever o núcleo. Converter um sistema monousuário em multiusuário depois exige refazer schema, autorização e testes.

## Decisão

Banco, autenticação e autorização são projetados para múltiplos usuários desde a primeira migration. Toda tabela pessoal tem `user_id` e RLS.

## Alternativas consideradas

- **Monousuário agora, multiusuário depois**: rejeitada pelo custo de migração e pelo risco de vazamentos.

## Consequências

- Testes "usuário A não lê, altera nem exclui dados de B" são obrigatórios desde a Fase 1.
- Não existe "modo admin que vê tudo" implícito (ADR-030).
