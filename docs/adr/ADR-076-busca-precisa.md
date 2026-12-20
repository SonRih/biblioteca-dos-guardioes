# ADR-076 — Busca precisa: todas as palavras e homônimos da fonte

- **Status:** APROVADA
- **Data:** 2026-12-19
- **Decisão de origem:** Fase 14.3 (`docs/PROMPT-FASE-14.3.md`), Etapa 14.3B
- **Relacionadas:** ADR-011 (catálogo e matching), ADR-041 (IGDB), ADR-065 (procurar no IGDB em lote), doc 07

## Contexto

Casos reais do dono:

1. Buscar "hollow knight" mostrava **Batman: Arkham Knight** em "Na sua biblioteca": `search_games` aceitava `word_similarity > 0,45`, e a palavra "knight" bastava.
2. O IGDB devolve dois "Hollow Knight Silksong": o jogo de 2025 e uma entrada de 2021 sem plataformas. Os dois apareciam lado a lado.

## Decisão

1. **`search_games`** (mesma assinatura):
   - com **2 ou mais palavras de 3+ letras** (fora "the", "and", "for", "of", "das", "dos", "com"…), **todas** precisam aparecer no título normalizado, como palavra ou começo de palavra. No máximo **uma** pode faltar se for um erro de digitação (a palavra tem `word_similarity` ≥ 0,5 com o título: "hollw knight" acha Hollow Knight; "hollow knight" não acha o Batman);
   - com menos que isso ("zelda", "gta v", "re 4"), casa o título que contém o termo, a semelhança (> 0,45) ou todas as palavras como começo de palavra ("re 4" → Resident Evil 4, não o 5);
   - **ordem:** título exato → começa com o termo → todas as palavras → semelhança (a semelhança só desempata dentro de cada faixa).
2. **Resultados externos (catalog-search):** títulos iguais depois de normalizar viram **um** resultado quando só um deles é reconhecível (tem plataforma e ano): fica o mais completo (plataformas, capa, precisão da data) e os outros vão para "Edições e extras". Dois jogos completos com o mesmo título (Resident Evil 4 de 2005 e o remake de 2023) continuam separados. Entradas **sem plataforma e sem data** vão para o fim da lista. No vínculo (link), havendo opção reconhecível, a vazia sai.
3. **"Procurar no IGDB" das importações** (`import-link`, 12.1; e a sugestão da planilha de zerados): a entrada sem plataforma e sem data perde 0,3 de pontuação, e o homônimo completo é escolhido.

## Consequências

- Migration `20261125090000_busca_precisa.sql` (só `search_games`).
- Edge Functions a reimplantar: `catalog-search` e `import-link` (código compartilhado em `_shared/catalog` e `_shared/import-link`).
- Busca de uma palavra só continua tolerante; buscas de várias palavras ficam estritas: um título com duas palavras erradas não aparece (melhor do que ruído em "Na sua biblioteca").
