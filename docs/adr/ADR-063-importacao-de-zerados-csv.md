# ADR-063 — Importação da planilha de zerados (CSV)

- **Status:** APROVADA
- **Data:** 2026-12-16
- **Decisão de origem:** Fase 12, Etapa 12D
- **Relacionadas:** ADR-012, ADR-061, ADR-050 (XP), ADR-055 (observações)

## Decisão

1. **Leitura e mapeamento no navegador** (CSV simples RFC 4180, separador detectado; 2 MB, 5 000 linhas; texto puro). O mapeamento de colunas é sugerido pelos cabeçalhos e confirmado pelo dono. O arquivo é descartado.
2. **Datas parciais preservadas** (`DAY`, `MONTH`, `YEAR`, `UNKNOWN`); data ilegível, impossível ou futura não é importada.
3. **Prévia e confirmação no servidor:** `import_completions(rows, commit, run_id)`. Sem `commit` nada é gravado. Classificação: `FOUND` (título normalizado na biblioteca), `SUGGESTED` (catálogo; só entra se o dono confirma com `game_id`), `NOT_FOUND` (só vira jogo se o dono marca `create`), `DUPLICATE` (mesmo jogo + data + precisão + tipo `MAIN`; conclusões manuais contam).
4. **Origem e efeitos:** conclusão com `origin = IMPORT`, tipo `MAIN`, sem XP, feed ou medalhas (as regras ignoram origem ≠ `MANUAL`). Jogo novo entra como `COMPLETED` **declarado pelo dono na tela**, privado, `origin = IMPORT`. Jogo já existente **não muda de status**. Observação vai por `private.set_completion_note` (ADR-055).
5. **Desfazer** (`import_runs.kind = COMPLETIONS`, lotes agrupados por `run_id`): a função `import_undo_last` passa a ignorar as conclusões da própria importação ao decidir se o jogo criado por ela pode ser desfeito; conclusões editadas depois seguem protegidas.
6. A conta `CSV` (`integration_accounts`) registra a última importação; não há credencial.
