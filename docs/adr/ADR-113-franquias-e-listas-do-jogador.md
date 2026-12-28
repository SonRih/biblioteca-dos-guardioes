# ADR-113 — Franquias ajustáveis e listas com jogos que não se tem

- **Status:** APROVADA (dono, 28/12/2026: pedido na análise enviada por ele; "pode fazer direto […] e eu aprovo depois")
- **Relacionadas:** ADR-047 (listas), ADR-088, ADR-109 e ADR-110 (franquias), ADR-017

## Decisão

1. **Franquia é do IGDB; o ajuste é de cada pessoa.** `franchise_edits` guarda o que ela tirou e o que pôs. O catálogo não
   muda, a busca no IGDB não mexe nos ajustes, e "Voltar ao automático" apaga todos.
2. **Universos e séries misturadas são coleções,** as listas que já existem (nome, descrição, ordem, privacidade). Não há
   um terceiro conceito de "franquia pessoal".
3. **Listas aceitam jogos que a pessoa não tem** (`collection_wanted`). Só o dono vê. Ao entrar na biblioteca, o jogo passa
   sozinho para a ordem da lista.
4. **O que está na biblioteca nunca aparece como "não tenho".** O vínculo usa a lista da franquia, mesmo quando a busca pôs
   o jogo em outra.

## Consequências

Migration `20270112100000_franquias_e_listas_do_jogador.sql`; pgTAP 359. Ajustes e jogos desejados entram na exportação e
na exclusão da conta. Precisam de conexão.
