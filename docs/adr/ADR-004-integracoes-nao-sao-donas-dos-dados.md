# ADR-004 — Integrações não são donas dos dados

- **Status:** APROVADA
- **Data:** anterior a 2026-10-08 (migrada para este formato em 2026-10-08)
- **Relacionadas:** ADR-017, doc 17 §3

## Contexto

Fontes externas reportam dados que podem estar errados ou não refletir a intenção do usuário (doc 17: jogos marcados como "Dropado" que estavam zerados).

## Decisão

IGDB, Steam e outras fontes apenas enriquecem ou importam. O modelo interno é soberano. O detalhamento operacional (staging, sugestões, desconexão) está na ADR-017.

## Alternativas consideradas

- **Integração como fonte primária com edição manual por cima**: rejeitada; leva a sobrescritas.

## Consequências

- Integrações nunca alteram status, conclusões, notas ou avaliações.
- Desconectar uma integração não destrói dados pessoais.
