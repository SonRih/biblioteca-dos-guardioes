# ADR-048 — Wishlist: detalhes de modelo, "Comprei" e lançamentos

- **Status:** APROVADA
- **Data:** 2026-10-25
- **Decisão de origem:** Fase 7, Etapa 7B (decisão técnica dentro do escopo autorizado)
- **Relacionadas:** ADR-034 (decisão de produto), ADR-012, ADR-018, ADR-019, ADR-041, doc 04 §9 e §14

## Contexto

A ADR-034 define a wishlist com preços manuais e o "Comprei". A Fase 7 pede ainda plataforma desejada, histórico de quanto pagou, selo "Na sua faixa!", próximos lançamentos e a seção no perfil público.

## Decisão

1. **Acréscimos ao doc 04 §9:** `platform_id` (plataforma desejada, `SET NULL`) e `paid_amount` (quanto pagou, informado no "Comprei"). `priority` vai de 1 (alta) a 3 (baixa). Preços ≥ 0; máximo aceito ≥ mínimo; moeda ISO de 3 letras, `BRL` por padrão.
2. **Visibilidade.** Padrão do item = `wishlist_visibility` do usuário. Efetiva = a mais restritiva entre o item e a seção Wishlist (doc 04 §14). O jogo precisa ser do catálogo ou um manual do próprio usuário (trigger, contra IDOR).
3. **"Comprei" = `convert_wishlist_item`** (SECURITY DEFINER, idempotente):
   - status inicial só `BACKLOG` ou `PLAYING` (concluído exige conclusão, que se registra depois);
   - se o jogo já está na biblioteca, liga o item ao `user_game` existente (nada duplicado); senão cria pelo `add_to_library`, com a plataforma escolhida (ou a desejada) e o modo sugerido pelo jogo;
   - o item continua, com `converted_at`, `converted_user_game_id` e `paid_amount`. O cliente não escreve essas colunas.
   - Depois de comprado, o mesmo jogo pode voltar à wishlist (unicidade só entre itens ativos não convertidos).
4. **"Na sua faixa!"** quando há preço atual e máximo aceito e o preço atual ≤ máximo. É derivado na tela, sem coluna. Alertas continuam futuros (ADR-034 item 4).
5. **Lançamentos.** "Lança em …" e "Próximos lançamentos" usam `games.first_release_on` com a precisão informada: um jogo é futuro se o fim do período da data (dia, mês ou ano) é depois de hoje. Sem data, não é "próximo lançamento".
6. **Lixeira.** `trash_wishlist_item`; `restore_trash`, `purge_expired_trash` e `list_trash` conhecem o item (título = nome do jogo). Restaurar não cria um segundo item ativo do mesmo jogo.
7. **Nada privado na linha.** Como a review em `user_games`, todos os campos do item (preços, nota, quanto pagou) são lidos por quem pode ver o item: a visibilidade do item é a do item inteiro, e o padrão é "Só eu". A tela de visibilidade diz isso. Uma anotação que nunca deva ser compartilhada exigiria tabela própria, como `user_game_private_notes` (não pedida agora).
8. **Perfil público.** A seção mostra os itens que a RLS libera para quem olha, com capa, título e "lança em …" (preços ficam na tela do dono, por discrição). Com a seção "Só eu", o espaço reservado de sempre.

## Alternativas consideradas

| Alternativa | Por que não |
|---|---|
| Coluna `in_range` calculada no banco | regra simples e só de exibição; uma coluna a mais para manter |
| "Comprei" pelo cliente (insert em `user_games` + update no item) | duas escritas sem transação; o cliente precisaria de grant em `converted_at` |
| Permitir "Comprei" direto como Concluído | exigiria criar conclusão sem data informada (doc 06) |

## Consequências

- A integração de preços (Fase 11) grava em `price_observations` e nunca sobrescreve estes campos.
- Mostrar preços no perfil público exige nova decisão de produto.
