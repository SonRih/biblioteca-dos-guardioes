# Relatório — Fase 4: Núcleo da biblioteca

> Concluída em 2026-10-12. Escopo: `docs/PROMPT-FASE-4.md`. Nada foi feito no projeto Supabase em nuvem nem na Vercel: as migrations novas entram no primeiro deploy, que é do dono (`docs/19-DEPLOY.md`).

## Entregas

| Etapa | PR | Commit na `main` | CI |
|---|---|---|---|
| 4A — adicionar jogos | [#13](https://github.com/SonRih/biblioteca-dos-guardioes/pull/13) | `375e904` | verde (4 jobs) |
| 4B — biblioteca e missão atual | [#14](https://github.com/SonRih/biblioteca-dos-guardioes/pull/14) | `3320bf1` | verde (4 jobs, E2E incluído) |
| 4C — página do jogo, tempo de jogo e fusão | [#15](https://github.com/SonRih/biblioteca-dos-guardioes/pull/15) | `36e2edb` | verde (4 jobs, E2E incluído) |

## Telas

Prints com a biblioteca de demonstração (`pnpm seed:demo`, só local), gerados por `E2E_SCREENSHOTS=1 DEMO_PRINTS=1 pnpm exec playwright test e2e/prints.spec.ts`. São 6 telas, cada uma em desktop (1280 px) e mobile (Pixel 7). As capas vêm da CDN pública da Steam (ADR-040). Jogos sem capa usam a capa gerada (*SOS OPS!*, *skate.*). O mesmo vale quando a imagem falha (*Injustice*).

| Tela | Desktop | Mobile |
|---|---|---|
| Início com a missão atual | ![Início](img/30-inicio-missao-atual-desktop.png) | ![Início](img/30-inicio-missao-atual-mobile.png) |
| Biblioteca — grade | ![Grade](img/31-biblioteca-grade-desktop.png) | ![Grade](img/31-biblioteca-grade-mobile.png) |
| Biblioteca — lista (por tempo jogado) | ![Lista](img/32-biblioteca-lista-desktop.png) | ![Lista](img/32-biblioteca-lista-mobile.png) |
| Adicionar jogo | ![Adicionar](img/33-adicionar-jogo-desktop.png) | ![Adicionar](img/33-adicionar-jogo-mobile.png) |
| Página do jogo | ![Jogo](img/34-pagina-do-jogo-desktop.png) | ![Jogo](img/34-pagina-do-jogo-mobile.png) |
| Tempo de jogo (Just Cause 3 — 30 h · Steam 20 h · Epic 10 h) | ![Tempo](img/35-tempo-de-jogo-desktop.png) | ![Tempo](img/35-tempo-de-jogo-mobile.png) |

## O que entrou

### 4A — Adicionar jogos
- **Busca unificada** no catálogo e nos jogos manuais do usuário:
  - sem acento e com tolerância a erro de digitação (trigram);
  - mostra "Na sua biblioteca" quando o jogo já está lá;
  - mostra os relacionados (remake, remaster, edição).
- **Cadastro manual** com título, data parcial, gêneros, plataformas e capa/banner por URL https, com prévia.
- **Adicionar à biblioteca** com status inicial declarado, modo (com final / contínuo, sugerido pelo jogo), plataformas e visibilidade. "Concluído" já registra a conclusão mínima, mesmo com data "não lembro".
- **Pendências herdadas resolvidas:**
  - tipos de INSERT com defaults nas colunas de trigger;
  - `set_manual_playtime`, com correção no mesmo dia auditada em `playtime_snapshot_corrections`.
- **ADR-040:** capas por URL externa, com `img-src https:` na CSP e imagens sem Referer.

### 4B — Biblioteca e missão atual
- **Biblioteca:**
  - grade de capas (padrão) e lista;
  - contadores por status;
  - filtros por plataforma, gênero, modo e favoritos;
  - busca e ordenação (adicionado, título, última atividade, tempo, nota).
  - Tudo fica na URL, validado com Zod; valor inválido vira o padrão.
- **Ações rápidas**, com atualização otimista e rollback se o servidor recusar:
  - mudar status;
  - **pausar com motivo** ("Aguardando o grupo" pré-selecionado);
  - **concluir** com formulário mínimo (ano opcional);
  - **abandonar com confirmação explícita**, com o atalho "Na verdade, só pausar";
  - favoritar;
  - definir jogo principal ou secundário;
  - lixeira com **Desfazer** no aviso.
- **Início:** bloco **Missão atual**. O jogo principal aparece em destaque (capa, banner, status, tempo, última sessão), com os secundários ao lado. A crônica tem um espaço discreto reservado para a Fase 6.
- **Banco:**
  - `my_library()`: a biblioteca numa consulta, com o total de tempo pela política da ADR-016;
  - `playtime_breakdown()`;
  - `set_featured()`: troca atômica de posição.
- **`pnpm seed:demo`:** script local, nunca migration. Recusa qualquer Supabase que não seja o local. Traz a biblioteca real do dono com os status pedidos:
  - *The Division 2* como principal; *SOS OPS!* e *The Crew Motorfest* como secundários;
  - *Borderlands 2* pausado "Aguardando o grupo";
  - *Just Cause 3* com Steam 20 h + Epic 10 h.

### 4C — Página do jogo, tempo de jogo e fusão
- **Página do jogo** (`/biblioteca/jogo/:id`) com abas acessíveis (setas do teclado, `?aba=` na URL).
- **Visão geral completa:**
  - capa e banner;
  - status e ações;
  - histórico de status;
  - nota 1–10 e review;
  - **notas privadas** numa área marcada "Só você vê";
  - modo, plataformas e visibilidade.
- **Abas da Fase 5:** Jornada, Conclusões, Capturas e Conquistas aparecem como espaço reservado.
- **Tempo de jogo:**
  - total somado com o detalhamento por fonte;
  - "Contar no total" em cada fonte, o que também permite forçar a agregadora;
  - aviso de **possível dupla contagem** quando uma fonte de integração soma com o total manual ou com as sessões; nada é desmarcado sozinho (ADR-016 §6);
  - edição do total declarado.
- **Vínculo de jogo manual → catálogo**, com confirmação explícita. Quando os dois estão na biblioteca, o usuário escolhe qual registro continua.
- **Reversão** com `revert_merge`:
  - `merge_game` agora registra o que moveu (`private.game_merge_moves`, só ids);
  - reverter devolve ao descartado o que era dele e tira o descartado da lixeira;
  - depois de 30 dias, a reversão é recusada sem efeito parcial.
- **Code splitting por rota:** o pacote inicial caiu para 490 kB e o aviso de > 500 kB sumiu. Cada página é um pedaço próprio.

## Decisões tomadas sem perguntar (opção mais segura, registradas)

- **Fusão é decisão do usuário sobre o próprio jogo manual**, sem exigir o papel `CURATOR`. O prompt dizia "(curador)", mas doc 06 §3 e ADR-011 item 5 (aprovadas) tratam a fusão como decisão do usuário. Ela não altera dados globais do catálogo. Registrado no doc 04.
- **Reversão com descartado:** o texto de nota anexado ao mantido continua lá, porque era cópia; a nota original volta com o descartado. Depois de 30 dias da lixeira, a reversão é recusada. Registrado no doc 04.
- **`set_featured(slot default null)`:** "tirar dos destaques" não precisa de valor sentinela no cliente.
- **Erro de regra de negócio (`P0001`)** vira `rejected` no cliente, com mensagem própria (ex.: prazo da lixeira).
- **Datas de instantes** (atualização de fonte, fusão) aparecem no fuso de quem vê. As datas de fato (`local_date`) continuam como o servidor gravou.

## Migrations

- `20261014090000_biblioteca_adicionar.sql` (4A)
- `20261014120000_biblioteca.sql` (4B)
- `20261015090000_jogo_detalhe.sql` (4C) — recria `merge_game` com a mesma assinatura (nenhuma migration aplicada foi editada).

Nenhuma variável de ambiente nova.

## Testes

| Suite | Total | Novos nesta fase |
|---|---|---|
| pgTAP | 578 | `100_biblioteca_adicionar`, `110_biblioteca`, `120_jogo_detalhe` (A×B, grants, `set_manual_playtime`, reversão de fusão, defaults) |
| Vitest | 172 | busca, cadastro manual, filtros e URL, ações de status (pausa com motivo, abandono com confirmação), conclusão, jogo principal, rollback otimista, página do jogo, tempo de jogo, vínculo e reversão |
| Integração (Edge Functions) | 12 | — |
| Playwright | 3 fluxos × desktop e mobile | manual → biblioteca → principal → Início → pausa "Aguardando o grupo" → conclusão; página do jogo com total manual, nota privada, vínculo e reversão contra o banco real |

## Pendências e riscos

- **Dono:**
  - primeiro deploy, que aplica as três migrations;
  - revisão jurídica dos termos e da privacidade;
  - rotação de segredos, Google e SMTP (herdadas).
- **Técnicas:**
  - `my_library()` devolve a biblioteca inteira. Basta para centenas de jogos; paginar se as medições pedirem.
  - O pacote inicial (490 kB) está perto do limite do aviso. Separar o vendor (supabase-js) se crescer.
  - Capas dependem de hosts externos (ADR-040); o fallback cobre falhas. A integração IGDB fica para a fase de integrações.
  - `progress_percent` existe no banco e não tem UI ainda. Entra junto com a Jornada (Fase 5), se fizer sentido.
  - As ações rápidas registram a mudança de status com a data de hoje. Escolher outra data do fato fica para a Fase 5 (jornada).
  - Os prints do demo exigem `pnpm seed:demo` local e não rodam no CI.
