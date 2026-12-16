# ADR-061 — Fundação das integrações e da importação

- **Status:** APROVADA
- **Data:** 2026-12-16
- **Decisão de origem:** Fase 12, Etapa 12B (`docs/PROMPT-FASE-12.md`)
- **Relacionadas:** ADR-011 (matching), ADR-016 (tempo por fonte), ADR-017 (integrações), ADR-026, ADR-038 (grants), ADR-019 (LGPD), ADR-012 (status declarado)

## Contexto

Digitar a biblioteca à mão não escala e o dono precisa saber em qual loja cada jogo está e quanto tempo tem em cada uma. As fontes (Steam, Playnite, planilha de zerados) **sugerem**; nunca mudam status, conclusões, notas ou avaliações e nunca geram XP.

## Decisão

1. **Tabelas** (doc 04 §12): `integration_accounts`, `integration_credentials`, `external_library_entries`, `import_runs`, `import_suggestions` e `playtime_snapshots.integration_account_id`. Enums `integration_source` (`STEAM`, `PLAYNITE`, `CSV`), `integration_status`, `suggestion_kind`, `suggestion_status`.
2. **Segurança no banco.** O cliente só tem `SELECT` (RLS por dono) nas quatro tabelas legíveis; `integration_credentials` tem RLS sem política e nenhum grant ao cliente. `service_role` tem grants explícitos (ADR-038, emenda 9.2). Toda escrita é por RPC `SECURITY DEFINER` que exige `auth.uid()`; quem não é dono recebe `P0002`.
3. **Staging, depois aceite.** Uma importação grava `external_library_entries` (lote de 1 a 500; campos validados no servidor; `raw` ≤ 2 KB; tempo ≤ 100 000 h). Nada entra na biblioteca sem `import_accept`. Reimportar é idempotente (`UNIQUE(conta, external_game_id)`; o tempo é atualizado).
4. **Matching no servidor** (ADR-011): referência externa exata (`game_external_refs`, ex.: Steam appid) → `EXACT`, ligado ao catálogo; título normalizado + ano → `SUGGESTED` (o dono confirma um a um); sem par → `NONE` (pode criar jogo manual ou ignorar). Nunca se cria jogo de catálogo em massa.
5. **Sem duplicar jogos.** O mesmo jogo em duas lojas é **um** `user_game` com duas plataformas (a loja vira plataforma com `origin = IMPORT`). Aceitar um jogo já existente só liga e acrescenta a plataforma.
6. **Status escolhido pelo dono** na tela (Na fila, Jogando, Em pausa, Abandonado); `COMPLETED` é recusado (`22023`). Jogos importados nascem **privados** e com `origin = IMPORT`. O evento de status é gravado com a origem do import, então não há XP, feed nem medalha (as regras ignoram origem diferente de `MANUAL`).
7. **"Concluído" e favorito da fonte** viram `import_suggestions` (`MARK_COMPLETED`, `OTHER`). Aceitar cria a conclusão sem data, com `origin = SUGGESTION_ACCEPTED`, e o status declarado pelo dono; dispensar não muda nada.
8. **Tempo por fonte** (ADR-016): um snapshot por jogo, fonte e dia. Steam grava `STEAM`; o Playnite grava a **soma** de suas lojas em `PLAYNITE` (agregador, excluído do total quando existe fonte específica, regra já existente). O detalhe por loja vem de `game_import_sources`. O snapshot do mesmo dia pode ser atualizado só por import (flag de transação `app.import_playtime_refresh`, só `origin IMPORT`).
9. **Desfazer a última importação.** `import_runs` guarda o que foi criado. `import_undo_last` manda para a lixeira (30 dias) só o que o dono não mexeu; o que ele tocou fica, com o motivo, e as entradas voltam a pendentes.
10. **Desconectar** apaga as credenciais e marca a conta `DISCONNECTED`; jogos, tempos, conclusões e `origin` ficam. Opcionalmente remove entradas ainda não importadas.
11. **LGPD.** Tudo no registro de dados pessoais (`integration_credentials` fora da exportação; nunca saem do servidor).
12. **Lojas.** Seis lojas de PC novas entram como filhas da família `pc`.
13. **Segredos** (ex.: `STEAM_WEB_API_KEY`) só em Edge Functions, nunca no repositório ou no cliente.

## Alternativas consideradas

| Alternativa | Por que não |
|---|---|
| Importar direto para `user_games` | sem revisão, duplicaria jogos e perderia o "sugere, não impõe" |
| Aceitar `COMPLETED` na importação | status é declarado (ADR-012) |
| Matching no cliente | regra de negócio e segurança no banco |
| Snapshot por loja do Playnite | duplicaria horas com a fonte específica; a soma agregada já tem regra |
