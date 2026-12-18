# ADR-072 — Nota consolidada do jogo

- **Status:** APROVADA
- **Data:** 2026-12-18
- **Decisão de origem:** Fase 14.2 (`docs/PROMPT-FASE-14.2.md`), Etapa 14.2B
- **Relacionadas:** ADR-070 (nota de conclusão com meio ponto), doc 18 regra 28

## Contexto

A planilha de zerados traz a nota **da conclusão**; a Biblioteca, os Zerados e a tabela "Valeu a pena?" mostravam só a nota **do jogo** e deixavam o campo vazio para quem importou. Um jogo zerado duas vezes com notas 7 e 5 aparecia "sem nota".

## Decisão

1. A **nota consolidada** é derivada, nunca gravada: vale a **nota do jogo** (`user_games.rating`) quando existe; sem ela, a **média das notas das conclusões** que têm nota, arredondada a uma casa. Sem nenhuma nota, nada é mostrado.
2. Nada é gravado sozinho. Na página do jogo, sem nota do dono, aparece "6 · média de 2 conclusões" e o botão **"Usar X como minha nota"**, que grava a média arredondada a meio ponto (constraint de meio ponto, ADR-070). Com nota do dono, a média aparece pequena ao lado.
3. A regra vale no banco para que todos os leitores concordem: `my_library()` ganha `completion_rating_avg` e `completion_rating_count`; `stats_library_value` e `stats_completions` ("nota média") usam a nota consolidada **uma vez por jogo** (nunca somam a nota do jogo e a das conclusões, nem contam duas conclusões como dois jogos).
4. O cliente aplica a mesma função (`consolidatedRating`) nos cards da Biblioteca, nos Zerados e no Salão da Fama, ordenação por nota inclusive.

## Consequências

- Migration `20261121090000_nota_consolidada.sql` (recria `my_library`, `stats_library_value`, `stats_completions`).
- Offline: os itens locais novos nascem sem média; ela chega no próximo pull da biblioteca.
