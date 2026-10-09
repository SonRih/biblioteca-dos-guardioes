# ADR-007 — Jogos recorrentes

- **Status:** APROVADA
- **Data:** anterior a 2026-10-08 (migrada para este formato em 2026-10-08)
- **Relacionadas:** ADR-015

## Contexto

Minecraft, Valorant, Counter-Strike, GTA Online e jogos sandbox ou competitivos não têm uma conclusão tradicional.

## Decisão

O modelo não exige conclusão para todos os jogos. O mecanismo (`tracking_mode`) está na ADR-015.

## Alternativas consideradas

- **Exigir data de conclusão para todos**: rejeitada.

## Consequências

- Nenhuma coluna de conclusão é obrigatória na biblioteca.
- Jogos recorrentes acumulam sessões, tempo, momentos, capturas e conquistas.
