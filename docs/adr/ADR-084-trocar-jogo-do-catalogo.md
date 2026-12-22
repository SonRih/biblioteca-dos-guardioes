# ADR-084 — Trocar o jogo do catálogo de um registro e não adivinhar homônimos

- **Status:** APROVADA
- **Data:** 2026-12-22
- **Decisão de origem:** retorno do dono (22/12): o Tomb Raider zerado em 2026 (o reboot de 2013) entrou como o Tomb Raider de 1996; a data do zeramento veio, mas não havia como corrigir o jogo.
- **Relacionadas:** ADR-011 (fontes sugerem; vínculo manual → catálogo), ADR-065 (procurar no IGDB em lote), ADR-082 (casamento com o IGDB)

## Contexto

- Só o jogo **manual** podia ser vinculado (`merge_game`). Um registro já ligado a um jogo do catálogo ficava preso ao par errado; a saída era apagar e cadastrar de novo, perdendo a jornada.
- Sem o ano, a planilha e a busca automática escolhiam entre homônimos por critério arbitrário (id ou ano mais antigo).

## Decisão

1. **Trocar o jogo** (`relink_game`): o dono escolhe o jogo certo (do catálogo ou do IGDB, importado sob demanda) e o **mesmo** `user_game` passa a apontar para ele. Status, conclusões, sessões, notas, compras e listas continuam no registro. Nada global muda.
2. Só jogo do catálogo → outro do catálogo; jogo manual segue no vínculo (`merge_game`). Se o jogo escolhido já está na biblioteca, a troca é recusada (não junta dois registros).
3. A troca é auditada em `game_merges` com `kind = 'RELINK'` e desfeita pelo mesmo `revert_merge` ("Desfazer vínculo"), que recusa se o jogo de antes já tiver voltado à biblioteca por outro caminho.
4. **Homônimos sem ano não são adivinhados:** na planilha (passo do catálogo) e na sugestão do IGDB, sem o ano e com jogos de mesmo título e anos diferentes, não há sugestão automática; o dono escolhe na lista, onde o ano aparece.

## Consequências

- Migration `20261203090000_trocar_jogo.sql` (coluna `game_merges.kind`, `relink_game`, `revert_merge` e `import_completions` recriadas); Edge Function `import-link` a reimplantar.
- Página do jogo do catálogo: seção "Não é este jogo?" com "Trocar o jogo do IGDB".
- Testes: pgTAP `335_trocar_jogo`, Vitest da escolha do IGDB e da página do jogo.
