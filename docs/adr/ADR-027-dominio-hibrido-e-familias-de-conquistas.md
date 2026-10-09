# ADR-027 — Domínio híbrido; duas famílias de conquistas

- **Status:** APROVADA
- **Data:** 2026-10-08
- **Decisão de origem:** D17
- **Relacionadas:** ADR-012, ADR-013, ADR-028, ADR-031, ADR-034, ADR-035

## Contexto

As entidades `games`, `user_games`, sessões, conclusões, participantes, capturas, momentos, conquistas, atividades, XP, coleções e wishlist não podem ficar acopladas de forma que impeça a evolução.

## Decisão

1. **Modelo híbrido:** agregado mutável `user_games` + tabelas de eventos de domínio + consumidores derivados (XP, atividades, estatísticas).
2. Eventos da jornada apontam para `user_game_id`, nunca para `game_id`.
3. `activities`, `xp_events` e estatísticas **consomem** eventos; nenhum evento depende deles.
4. Toda tabela pessoal tem `user_id` direto, com coerência garantida por constraint/trigger em relação ao `user_game`.
5. **Duas famílias de conquistas, com nomes distintos:**
   - `game_achievements` / `user_game_achievements`: conquistas **do jogo** (manuais ou de integrações), informativas e independentes de conclusão;
   - `platform_achievements` / `user_platform_achievements`: **medalhas da Biblioteca dos Guardiões** (ADR-028).
6. "Jogo principal / secundários": `user_games.featured_slot` (1 = principal), único por usuário.
7. Wishlist separada de `user_games` (ADR-034).

## Alternativas consideradas

| Alternativa | Por que não |
|---|---|
| CRUD só de estado | apaga histórico |
| Event sourcing completo | complexidade desproporcional; RLS em projeções |

## Consequências

- Apagar o feed nunca afeta a jornada.
- XP e avaliação de medalhas podem ser assíncronos e idempotentes sem afetar a transação de origem.
