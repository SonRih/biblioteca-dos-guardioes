# ADR-001 — Produto pessoal com social complementar

- **Status:** APROVADA
- **Data:** anterior a 2026-10-08 (migrada para este formato em 2026-10-08)
- **Relacionadas:** ADR-035, doc 17

## Contexto

O produto pode crescer em duas direções: uma biblioteca/jornada pessoal que eventualmente compartilha, ou uma rede social que por acaso tem biblioteca. A segunda tende a puxar a arquitetura para feed, engajamento e métricas sociais.

## Decisão

O núcleo é a biblioteca e a jornada pessoal. O social é complementar: nasce de eventos reais da jornada e é opcional. A ordem de prioridade (doc 17) é: biblioteca e análise de dados → gamificação pessoal → social.

## Alternativas consideradas

- **Social como motor** (feed no centro, rankings): rejeitada; contraria a visão do produto.
- **Sem social**: rejeitada; o dono do produto deseja interação leve com amigos.

## Consequências

- Telas de biblioteca e estatísticas têm prioridade sobre feed.
- Nenhuma entidade da jornada depende de entidades sociais (ADR-027).
- O aplicativo é plenamente útil para um usuário sem amigos cadastrados.
