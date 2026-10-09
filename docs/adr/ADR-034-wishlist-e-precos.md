# ADR-034 — Wishlist com preços manuais; integração de preços futura

- **Status:** APROVADA
- **Data:** 2026-10-08
- **Decisão de origem:** R7
- **Relacionadas:** ADR-017, ADR-027, doc 17 §6

## Contexto

Requisito herdado da v1: a wishlist deve registrar o menor preço histórico e quanto o usuário aceita pagar. Não há fonte de preços definida, e o modo manual precisa funcionar sozinho.

## Decisão

1. `wishlist_items` separada de `user_games` (o jogo ainda não é possuído), com campos **manuais desde a primeira versão**:
   - menor preço histórico: valor, data e loja (opcionais);
   - **faixa de preço aceita**: mínimo e máximo (ex.: R$ 15–20);
   - preço atual (opcional) e data da verificação;
   - moeda, `BRL` por padrão.
2. "Comprei" converte o item em `user_game` e mantém o item com `converted_at`.
3. **Integração de preços (futura):** na fase de integrações, pesquisar se o **SteamDB** tem API oficial e termos de uso compatíveis, e comparar com alternativas (ex.: IsThereAnyDeal). Dados de integração vão para `price_observations` (global) e nunca sobrescrevem os campos manuais.
4. **Alerta** quando o preço atual entrar na faixa desejada: funcionalidade futura.

## Alternativas consideradas

| Alternativa | Por que não |
|---|---|
| Wishlist como status de `user_games` | mistura jogo possuído com desejado |
| Preços só por integração | viola ADR-003 |

## Consequências

- Wishlist entra na fase de Coleção (doc 13).
- Raspagem de sites sem permissão não é aceitável como fonte.
