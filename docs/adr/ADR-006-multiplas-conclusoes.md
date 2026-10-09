# ADR-006 — Múltiplas conclusões

- **Status:** APROVADA
- **Data:** anterior a 2026-10-08 (migrada para este formato em 2026-10-08)
- **Relacionadas:** ADR-013, ADR-014

## Contexto

Um jogador pode terminar o mesmo jogo várias vezes (solo em 2024, em co-op em 2026). Um booleano ou um contador perde esse histórico.

## Decisão

Um usuário pode concluir o mesmo jogo diversas vezes, e cada conclusão é preservada como registro próprio. O modelo detalhado está na ADR-013.

## Alternativas consideradas

- **`replay = true` / contador**: rejeitada; perde histórico.

## Consequências

- O jogo continua sendo uma única entidade na biblioteca.
- Estatísticas distinguem primeiras conclusões e replays (ADR-031).
