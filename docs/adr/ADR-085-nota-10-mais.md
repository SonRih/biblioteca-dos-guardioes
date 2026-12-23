# ADR-085 — Nota 10+ (jogo especial) sem abrir a escala

- **Status:** APROVADA
- **Data:** 2026-12-22
- **Decisão de origem:** pedido do dono (22/12): a planilha de teste usa nota 11 para os jogos especiais (Mafia, Cyberpunk 2077, Minecraft, Skyrim, GTA V, The Last of Us, Clair Obscur…); o dono quer aceitar essa nota extra e destacar esses jogos com selo e borda dourada.
- **Relacionadas:** ADR-070 (notas com meio ponto), ADR-072 e ADR-083 (nota consolidada)

## Decisão

1. A escala continua de 1 a 10 (meio ponto). O jogo especial é **nota 10 + selo**: `user_games.masterpiece`, mostrado como **"10+"**, com selo e borda dourada nos cards (Biblioteca, Zerados, Início), na prévia ao passar o mouse e no título da página do jogo.
2. O selo só existe com nota 10: um gatilho tira o selo de qualquer outra nota (ou sem nota), venha de onde vier a escrita.
3. Na página do jogo, "Sua avaliação" ganha a opção **"10+ · obra-prima"**.
4. Na planilha, **11** ou **"10+"** na coluna Nota: a conclusão entra com 10 e o jogo ganha o selo (se a nota dele for ou ficar 10; nota própria diferente não é trocada). Acima de 11 continua sendo problema.
5. Médias e estatísticas não mudam: contam 10.

## Alternativa descartada

Aceitar 11 como nota: as médias passariam de 10 e todas as funções de estatística precisariam limitar o valor.

## Consequências

- Migration `20261204090000_nota_10_mais.sql` (coluna, gatilho, `sync_update_user_game`, `my_library` e `import_completions` recriadas).
- Testes: pgTAP `336_nota_10_mais`, Vitest do parser, da página do jogo e da Biblioteca.
