# ADR-065 — Importação que liga os jogos da biblioteca ao IGDB, em lote e a pedido do dono

- **Status:** APROVADA (emenda das ADR-061 e ADR-064; esclarece a ADR-041)
- **Data:** 2026-12-16
- **Decisão de origem:** Fase 12.1, Etapa 12.1A
- **Relacionadas:** ADR-011 (itens 4, 5 e 7), ADR-017, ADR-026, ADR-041, ADR-061, ADR-064

## Problema

O matching da Fase 12 só liga ao catálogo os jogos que já foram importados do IGDB antes. Com a biblioteca real do dono (centenas de jogos na Steam, GOG e Epic) e um catálogo quase vazio, quase tudo cai em "sem par", e a saída era "criar como jogo manual": jogos sem capa, gênero ou ano. Para o objetivo do produto (biblioteca e análise de dados dos jogos do dono), isso não serve.

## Decisão

1. **"Sob demanda" passa a poder ser em lote, quando o dono pede.** A ADR-041 proíbe importar o IGDB em massa e continua valendo para a busca. A novidade é que o dono pede explicitamente que **os jogos da biblioteca dele** (e só eles) sejam trazidos do IGDB. Cada jogo entra no catálogo pelo mesmo caminho do `catalog-import` (`importCatalogGame` + `catalog_import_game`): capa, gêneros, plataformas, ano e relações (remake, edição…), idempotente por `UNIQUE(source, external_id)`. Nada é importado sem o clique "Procurar no IGDB os N jogos sem par" ou sem aceitar uma sugestão.
2. **Edge Function `import-link`** (JWT; o usuário vem só do token). Ações:
   - `run` — um lote de até 15 entradas "sem par" ainda não procuradas;
   - `accept` — aceita a sugestão do IGDB de uma entrada (importa o jogo e liga);
   - `accept_high` — um lote de até 10 sugestões de alta confiança;
   - `suggest` — até 10 títulos → melhor candidato, sem gravar nada (planilha de zerados e jogos manuais).
3. **Vínculo exato.** Entradas com appid da Steam ou id do GOG são resolvidas por `external_games` do IGDB (fontes 1 e 5), o jogo é importado para o catálogo e a referência (`STEAM`/`GOG`) é gravada por `catalog_link_external_refs` (só service role). O matching do banco reconhece a referência e a entrada vira `EXACT` ("Já ligados"). O id da Epic do Playnite não tem formato compatível com o `uid` do IGDB e **não** é usado como vínculo exato: Epic e jogos sem loja seguem para o título.
4. **Sugestão por título + ano.** Para o resto, a função busca o título no IGDB e escolhe o melhor candidato (só jogo, remake ou remaster; título parecido com semelhança mínima de 0,85; ano igual pontua, ano diferente penaliza; PC desempata). O candidato fica em `external_library_entries.igdb_candidate` (`{id, title, year, cover_url}`) com `match_status = 'SUGGESTED'`. **Não é um jogo do catálogo ainda**: só vira jogo quando o dono aceita. `cover_url` só aceita o domínio de imagens do IGDB (banco e adaptador).
5. **Aceite.** Um a um ("É este", "Não é", "Buscar outro"), ou **"Aceitar as sugestões de alta confiança"**: título normalizado idêntico **e** ano igual (`private.entry_is_high_confidence`), com a contagem mostrada antes de confirmar. Aceitar liga a entrada (`import_resolve_entry`, ação `link`, estado `CONFIRMED`); importar para a biblioteca continua sendo o passo seguinte, com o status que o dono escolhe (nunca "Concluído"). O que sobra fica em "sem par", com "Buscar no IGDB" à mão ou "criar como jogo manual".
6. **Retomada e robustez.** O estado vive no banco (`igdb_checked_at`): uma entrada só é marcada depois de resolvida, então página fechada, função caída ou IGDB fora do ar apenas interrompem; repetir continua de onde parou. Falha do IGDB no meio do lote grava o que já foi resolvido e devolve `unavailable` (mensagem calma, "tentar de novo depois"). Sem chamadas em paralelo: lotes sequenciais e o limitador do servidor (4 requisições/s).
7. **Cota:** 100 chamadas por usuário a cada 10 minutos (`consume_catalog_quota`, ação `link`), além do limite do IGDB. A cota de importação por jogo (`import`) não é cobrada de novo dentro de um lote.
8. **Planilha de zerados (12D):** linhas "não encontradas" ganham "Procurar no IGDB" (ação `suggest`); escolher uma sugestão importa o jogo para o catálogo e a linha entra como Concluído **declarado pelo dono**, como já era.
9. **Jogos manuais já existentes:** o painel "Jogos criados à mão" (RPC `import_manual_games`) procura cada um no IGDB (ação `suggest`); "É este" usa `linkManualToExternal` → `merge_game`, a fusão existente (auditada e reversível, sem duplicar).
10. **Integrações só sugerem.** Nada aqui altera status, conclusões, notas ou avaliações, nem gera XP. Importação continua com `origin = IMPORT`. A atribuição "Dados de jogos: IGDB.com" aparece junto das sugestões.

## Consequências

- Migration `20261109090000_import_igdb.sql`: colunas `igdb_checked_at` e `igdb_candidate`; RPCs `import_link_record`, `import_high_confidence`, `import_igdb_reject`, `import_manual_games`; `import_summary` e `import_review` ganham chaves; `match_pending_entries` preserva as sugestões do IGDB; ação `link` na cota. pgTAP `313_import_igdb`.
- A busca da Steam (ADR-064 item 4) segue só ligando o que já está no catálogo; para trazer o resto, o dono usa "Procurar no IGDB" na revisão.
- A seção "Termos" do IGDB (atribuição e uso a pedido do usuário) continua atendida: nenhuma importação é feita sem pedido.
- Não validado contra o IGDB real (só o IGDB simulado): consultas `external_games` com `external_game_source` 1 e 5 e a busca por título seguem a documentação pública.
