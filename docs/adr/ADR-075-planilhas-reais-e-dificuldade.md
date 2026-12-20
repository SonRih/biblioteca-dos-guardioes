# ADR-075 — Planilhas reais na importação de zerados e dificuldade da conclusão

- **Status:** APROVADA
- **Data:** 2026-12-19
- **Decisão de origem:** Fase 14.3 (`docs/PROMPT-FASE-14.3.md`), Etapa 14.3A
- **Relacionadas:** ADR-063 (importação de zerados), ADR-067 (plataformas personalizadas), ADR-070 (importador completo), ADR-071 (companheiros), ADR-073 (o passado conta), doc 18 regra 32

## Contexto

A planilha de zerados de um amigo do dono (cerca de 300 linhas, 7 anos, exportada do Google Planilhas) tem o formato de uma planilha feita à mão: datas `dd/mm/aa`, colunas de caixa de seleção (`TRUE`/`FALSE`), parceiros escritos dentro da condição (`[feat. Ana, Beto]`), consoles abreviados (`X360`, `DSi`), emoji no título (`🔁`) e replays repetindo o jogo em outra linha. Com o importador da 14.1, quase todas as linhas cairiam como problema, a coluna `co-op` viraria um companheiro chamado "TRUE" e "Complete o Modo Carreira" viraria 100%.

## Decisão

1. **Leitura (domínio, `zerados.ts`):**
   - ano com 2 dígitos (`dd/mm/aa`, `mm/aa`): até o ano atual vira 20aa, depois 19aa; datas futuras continuam recusadas;
   - **colunas de caixa**: uma coluna em que 90% dos valores preenchidos (no mínimo 2) são booleanos nunca é mapeada para "Com quem", "Tipo", "Dificuldade" ou "Observação". Campos novos "Foi 100%? (caixa)" (→ tipo 100%) e "Foi co-op? (caixa)" (→ co-op online **sugerido** quando o modo está vazio ou solo);
   - `[feat. …]`, `(feat. …)` e `ft. …` no tipo ou na observação viram companheiros (somados à coluna "Com quem", sem repetir) e saem do texto do tipo; `[co-op]` marca o modo;
   - tipo: verbos (complete, conclua, termine…) são **História**; 100% só com `100%`, "completo/completa" (adjetivo), platina/🏆 ou a caixa; `[+ …]` ou "extras" são História + extras;
   - **console específico** (os slugs da 13B: `ps2`, `xbox-360`, `ds`…), com apelidos; sem par, a prévia oferece **criar a plataforma personalizada** com o nome da planilha (marcado por padrão, desmarcável → "Outra");
   - título sem emoji ou símbolo nas pontas (o original aparece na prévia);
   - **ano de lançamento** como campo próprio, só para casar com o catálogo e o IGDB (nunca vira a data da conclusão);
   - colunas não mapeadas podem ir para a observação ("Publisher: Creepy Jar"), desligado por padrão.
2. **Replays:** linhas com o mesmo título normalizado e o mesmo ano de lançamento são o mesmo jogo. A prévia decide junto (confirmar o jogo, o IGDB ou "criar manual" vale para todas as linhas do jogo) e procura no IGDB **uma vez por jogo**. A linha com o mesmo jogo, data e precisão de outra é marcada "repetida na planilha" e não é enviada. No servidor, linhas do mesmo jogo em lotes diferentes caem no mesmo `user_game` (já estava assim; agora há teste).
3. **Dificuldade da conclusão:** coluna `game_completions.difficulty` (texto curto, até 40 caracteres, sem espaços nas pontas, nula por padrão). Segue a visibilidade da conclusão, como a nota. O formulário sugere Fácil · Normal · Difícil · Muito difícil e aceita outro texto. `save_completion` ganha `p_difficulty` (nulo = manter, vazio = apagar), para que um cliente antigo ou a fila offline não apague a dificuldade ao editar. A importação **completa** a dificuldade vazia e nunca sobrescreve.
4. **Plataforma na importação:** `import_completions` aceita `platform_id` (do catálogo ou personalizada **do próprio dono**) e o slug passa a casar **só** plataformas do catálogo. Antes, o slug `custom-…` de outra pessoa podia ser usado (corrigido aqui).
5. **Prévia que cabe na tela:** resumo por situação ("280 prontas · 12 sugestões para conferir · 8 com problema"), problemas no topo com o motivo e o título, filtros (Para conferir, Prontas, Já registradas, Ficam de fora), "Confirmar as N sugestões do catálogo" e 100 linhas por vez. As correções em lote continuam em "Revisar o que entrou" (ADR-074).
6. **Estatísticas:** "Por dificuldade" em Conclusões (doc 18 regra 32), cada número abre a lista.

## Consequências

- Migration `20261124090000_planilha_real.sql` (coluna, `private.difficulty_key`, `save_completion` com `p_difficulty`, `import_completions`, `stats_completions`, `stats_completion_games`).
- A planilha real do amigo não entra no repositório: a fixture `zerados-planilha-real-ficticia.csv` tem o mesmo formato com companheiros e textos inventados.
- O título original (com 🔁) aparece só na prévia; não há tabela de linhas importadas de planilha, e não se cria uma só para isso.
- Plataformas personalizadas criadas na prévia respeitam o limite de 50 (ADR-067); se o limite estourar, a linha vai como "Outra" e o app avisa.
