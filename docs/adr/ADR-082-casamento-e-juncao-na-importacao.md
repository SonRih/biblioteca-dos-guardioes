# ADR-082 — Casamento mais forte com o IGDB e junção na importação

- **Status:** APROVADA
- **Data:** 2026-12-22
- **Decisão de origem:** retorno do dono (22/12): Minecraft e Marvel's Spider-Man: Miles Morales não acharam par no IGDB pela planilha; a biblioteca do Playnite (~1.000 jogos) precisa casar sozinha; zerados importados antes da biblioteca da loja não podem virar cópia.
- **Relacionadas:** ADR-011 (fontes sugerem), ADR-065 (procurar no IGDB em lote), ADR-076 (busca precisa)

## Contexto

- O IGDB marca **expansões independentes** (Miles Morales, Uncharted: The Lost Legacy) como expansão; o casamento só aceitava jogo principal, remake ou remaster.
- Um título com edição ("Minecraft: Java Edition", "… - Deluxe Edition") ou com o ano do PC (que sai depois do console) não casava: o ano diferente descartava a sugestão.
- `import_accept` juntava só pelo jogo do catálogo: um zerado que tinha virado cadastro manual ganhava uma segunda cópia quando a loja chegava.
- Na página do jogo manual, sem sugestão automática não aparecia nada no topo; a busca ficava no fim da Visão geral.

## Decisão

1. **Expansão independente com o mesmo título normalizado** representa o jogo (sugestão e vínculo).
2. **Edição no fim do título não muda o jogo** (Deluxe, GOTY, Definitive, Java/Bedrock, "(PC)", ™…), dos dois lados; o subtítulo nunca é cortado.
3. **Ano diferente não descarta**: o mesmo ano ganha, perto (±2) quase não pesa, e o vínculo manual lista o ano mais próximo primeiro. Continua sendo sugestão: o dono confere.
4. **Busca com variações** quando o título inteiro não acha: sem a edição, sem o selo da editora ("Marvel's", "Tom Clancy's"…), número arábico ↔ romano. No máximo 3 buscas a mais, só quando a anterior falhou (planilha, biblioteca e página do jogo).
5. **Página do jogo manual:** a busca no IGDB, já com o título, fica no topo quando não há sugestão (ou quando o dono diz "Não é nenhum desses").
6. **Importar junta com o manual**: se a entrada casou com um jogo do catálogo e o dono tem **exatamente um** jogo manual com o mesmo título normalizado, `import_accept` funde o manual ao catálogo (`merge_game`, reversível) e a loja entra nele. Dois manuais iguais: não adivinha.

## Consequências

- Migration `20261201090000_importar_junta_manual.sql`; Edge Functions `catalog-search` e `import-link` a reimplantar.
- Testes: Vitest do matching (casos reais) e pgTAP `333_importar_junta_manual`.

## Emenda (22/12/2026, Fase 14.6E) — erro de digitação na busca

"Hollow knigth" não achava nada: o IGDB não tolera letras trocadas. Quando a busca (não o vínculo) volta vazia, a Edge Function `catalog-search` tenta as 2 palavras mais longas do termo (4+ letras), uma por vez, e mostra só os resultados parecidos com o termo inteiro (distância de edição com troca de vizinhas, semelhança ≥ 0,8, comparando também com o começo do título). No máximo 2 buscas a mais, só quando a primeira não achou nada; termo de uma palavra só não entra.
