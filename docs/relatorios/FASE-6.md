# Relatório — Fase 6: Estatísticas

> Concluída em 2026-10-23. Escopo: `docs/PROMPT-FASE-6.md`. Contrato: `docs/18-ANALISE-DE-DADOS.md`. Decisões: ADR-043, ADR-044, ADR-045 e ADR-046. Nada foi feito no Supabase em nuvem nem na Vercel: as quatro migrations da fase entram no primeiro deploy, que é do dono (`docs/19-DEPLOY.md`).

## Entregas

| Etapa | PR | CI |
|---|---|---|
| 6A — fundação de dados (testes dourados, `v_journey_events`, RPCs, medição) | [#28](https://github.com/SonRih/biblioteca-dos-guardioes/pull/28) | verde (4 jobs, E2E incluído) |
| 6B — área Estatísticas | [#29](https://github.com/SonRih/biblioteca-dos-guardioes/pull/29) | verde (4 jobs, E2E incluído) |
| 6C — crônica, mapa de atividade, resumo do ano e perfil público | [#30](https://github.com/SonRih/biblioteca-dos-guardioes/pull/30) | verde (4 jobs, E2E incluído) |

## Telas

Prints com o demo ampliado (`pnpm seed:demo`), gerados com `E2E_SCREENSHOTS=1 DEMO_PRINTS=1 pnpm exec playwright test e2e/prints.spec.ts -g "Fase 6"`, em desktop (1280 px) e mobile (Pixel 7).

| Tela | Desktop | Mobile |
|---|---|---|
| Estatísticas: Panorama (toda a vida) | ![Panorama](img/60-estatisticas-panorama-desktop.png) | ![Panorama](img/60-estatisticas-panorama-mobile.png) |
| Estatísticas: Tempo (série, dia da semana, horário, rankings) | ![Tempo](img/61-estatisticas-tempo-desktop.png) | ![Tempo](img/61-estatisticas-tempo-mobile.png) |
| Estatísticas: Conclusões (primeiras × replays, co-op, companhia) | ![Conclusões](img/62-estatisticas-conclusoes-desktop.png) | ![Conclusões](img/62-estatisticas-conclusoes-mobile.png) |
| Estatísticas: Gêneros e plataformas | ![Gêneros](img/63-estatisticas-generos-plataformas-desktop.png) | ![Gêneros](img/63-estatisticas-generos-plataformas-mobile.png) |
| Estatísticas: Backlog e pausas | ![Backlog](img/64-estatisticas-backlog-pausas-desktop.png) | ![Backlog](img/64-estatisticas-backlog-pausas-mobile.png) |
| Comparativo: 2025 × 2024 | ![Comparativo](img/65-estatisticas-comparativo-desktop.png) | ![Comparativo](img/65-estatisticas-comparativo-mobile.png) |
| Início com a crônica | ![Início](img/66-inicio-cronica-desktop.png) | ![Início](img/66-inicio-cronica-mobile.png) |
| Mapa de atividade | ![Mapa](img/67-mapa-de-atividade-desktop.png) | ![Mapa](img/67-mapa-de-atividade-mobile.png) |
| Resumo do ano (2025) | ![Resumo](img/68-resumo-do-ano-desktop.png) | ![Resumo](img/68-resumo-do-ano-mobile.png) |
| Perfil público com estatísticas (visto pelo dono) | ![Perfil](img/69-perfil-publico-estatisticas-desktop.png) | ![Perfil](img/69-perfil-publico-estatisticas-mobile.png) |

## O que entrou

### 6A — Fundação de dados

- Testes dourados primeiro (doc 18 §8), em pgTAP (`180_estatisticas_dourados`) e Vitest (`golden.test.ts`): conclusão retroativa, precisões MONTH/YEAR/UNKNOWN, replay e conclusão antiga cadastrada depois, sessão às 23:30 em fusos diferentes, fusão manual → catálogo, lixeira, importação/`origin`, dono × amigo × anônimo, jogo sem gênero/plataforma.
- `v_journey_events` (`security_invoker`) e as RPCs `stats_overview`, `stats_playtime`, `stats_completions`, `stats_distribution`, `stats_rankings`, `stats_backlog`, `activity_heatmap`, `journey_milestones` e `year_recap`. Todas são SECURITY INVOKER, devolvem JSON agregado, validam parâmetros e intervalo máximo (ADR-043).
- Hall da Fama continua no adaptador (ADR-043 §10).

### 6B — Área Estatísticas

- **Gráficos em SVG próprio** (ADR-044): colunas, linha, barras, mapa de calor e `ChartFigure` (título, descrição, resumo em texto, nota do que ficou de fora, "Ver como tabela"). Teclado com setas, anúncio em região viva, nada depende só de cor (tempo aproximado hachurado). A área carrega por rota lazy: `StatsPage` ≈ 8 kB gz, `ActivityView` ≈ 6 kB gz.
- **Filtros globais na URL** (período: mês, ano, intervalo, toda a vida; plataforma, gênero, status, modo, importados), visão e agrupamento também na URL (ADR-045).
- **Visões:** Panorama; Tempo (dia/semana/mês/ano, média e maior sessão, dia da semana, horário quando há início, top jogos/plataformas/gêneros); Conclusões (por mês/ano, primeiras × replays, solo × co-op, tipo, plataforma, com quem mais zerou, tempo médio, nota média, mais rejogados); Gêneros e plataformas (biblioteca × jogados × concluídos × tempo, gênero principal opcional, lançamentos por década); Backlog e pausas (tamanho ao longo do tempo, idade, funil declarado, pausados por motivo e há quanto tempo, abandonos por mês); Marcos.
- **Comparativo** com o período anterior equivalente (ano × ano anterior, mês × mês anterior, intervalo × intervalo do mesmo tamanho).
- **O que ficou de fora** é sempre dito: conclusões sem data, com data parcial que não cabe, "só o ano" numa série mensal, sessões sem horário, tempo aproximado e tempo sem data só em "Toda a vida".
- **Observação da Fase 5 (Alan Wake):** "Sem tempo de jogo declarado · 25 h nas conclusões", sem somar (ADR-045 §5).
- **Correção encontrada nos prints:** `stats_backlog` contava como pausa ou abandono novo a repetição do mesmo status, e media "há quanto tempo" pela data do registro. Agora a repetição continua a sequência e a data é a do fato (migration `20261022090000`, pgTAP 181).

### 6C — Crônica, mapa, resumo do ano e perfil público

- **Início em estilo crônica:** frases do mês e do ano ("Em outubro, você jogou 15 h em 9 sessões."), mapa de atividade compacto como único gráfico, links para Estatísticas e Resumo. Missão atual e Últimos zerados continuam.
- **Mapa de atividade** (visão "Atividade"): ano escolhido, camada Registros × Minutos, importados fora por padrão, dias ativos e maior sequência (só informação), tooltip do dia por tipo (sessão, conclusão, momento, captura, conquista, "começou a jogar"), tabela por mês.
- **Resumo do ano** (`/estatisticas/ano/:ano`): frases, capas dos jogos do ano, números com comparação ao ano anterior, tempo e conclusões por mês, gêneros do ano, mapa de atividade, navegação entre anos. Sem compartilhamento, como pedido.
- **Perfil público:** seção "Estatísticas de AAAA" (números e mapa) só quando o banco permite. Com "Só eu" ou "Amigos" para quem não é amigo, aparece o mesmo espaço reservado das outras seções.
- **Ajuste da revisão (anônimos):** `anon` executa `stats_overview` e `activity_heatmap`; `stats_owner` só aceita visitante anônimo com a seção em `PUBLIC`, e a RLS das fontes limita o cálculo ao que é público. As demais RPCs continuam só para `authenticated` (ADR-046).

## Medições de desempenho (6A, local)

`pnpm stats:load`: usuário com 400 jogos, 8.000 sessões, 600 conclusões, 2.000 eventos de status e 400 momentos (≈ 11 mil eventos); 25 chamadas por RPC pelo PostgREST local (rede incluída).

| RPC | p50 (ms) | p95 (ms) |
|---|---|---|
| `stats_overview` (ano / vida) | 123 / 124 | 131 / 131 |
| `stats_playtime` (mês no ano / ano na vida) | 93 / 172 | 96 / 188 |
| `stats_completions` (mês, vida) | 31 | 32 |
| `stats_distribution` (gênero × tempo / plataforma × jogos) | 107 / 30 | 115 / 32 |
| `stats_rankings` (top jogos, vida) | 13 | 14 |
| `stats_backlog` (24 meses) | 31 | 32 |
| `activity_heatmap` (ano) | 18 | 19 |
| `journey_milestones` | 112 | 120 |
| `year_recap` (composição de 7 consultas) | 472 | 484 |

Todas as RPCs isoladas ficaram abaixo do limiar de 300 ms do doc 18 §7, por isso **`user_stats_daily` não foi criado**. `year_recap` é carregado uma vez por visita e fica em cache no cliente. A correção do `stats_backlog` (6B) acrescenta uma janela `lag` sobre os eventos de status, de custo desprezível nesse volume. Não houve nova medição formal depois dela.

## Testes

- **pgTAP:** 180 (dourados, 48 asserções), 181 (repetição de status no backlog), 182 (anônimo com PRIVATE, FRIENDS e PUBLIC; RPCs que seguem negadas), inventário de funções (001) e retrato de grants (002) atualizados. Suíte toda verde em banco limpo.
- **Vitest:** dourados, filtros na URL e agrupamentos, página Estatísticas (panorama, filtro, comparativo, tempo, conclusões, backlog, URL inválida), componentes de gráfico (figura, tabela, teclado, região viva, mapa), crônica (frases), mapa de atividade, resumo do ano, Início, perfil público (com e sem permissão), cabeçalho do jogo.
- **Playwright** (desktop e mobile): filtrar por plataforma muda os números; Início com crônica; Resumo do ano carrega; perfil público sem estatísticas com "Só eu" e com só o jogo público em "Público".

## Decisões

- ADR-043 — RPCs, regras de período e limites (6A).
- ADR-044 — gráficos em SVG próprio (6B).
- ADR-045 — visões na URL, comparativo, o que ficou de fora, duração de conclusão à parte e repetição de status (6B).
- ADR-046 — estatísticas no perfil público e leitura anônima (6C; ajusta o item 1 da ADR-043).

## Migrations

`20261019090000_estatisticas`, `20261019091000_fuso_rapido` (6A), `20261022090000_estatisticas_backlog_repeticoes` (6B), `20261023090000_estatisticas_publicas` (6C). Nenhuma variável de ambiente nova.

## Pendências e riscos

- **Deploy (dono):** aplicar as quatro migrations no primeiro deploy.
- **Histórico de status retroativo:** o evento de inclusão na biblioteca é gravado com a data de hoje. Se alguém declarar depois uma mudança de status com data anterior, a série do backlog usa as duas datas do fato como estão. A repetição do mesmo status já é tratada; uma inclusão com data declarada fica para quando a UI permitir informá-la.
- **E2E perto da virada do ano:** os testes de perfil público e de crônica usam sessões de "ontem". Em 1º de janeiro, o ano de ontem difere do ano corrente.
- **Mapa compacto no celular:** rola na horizontal (o ano inteiro não cabe em 360 px).
- **Pacote inicial:** ~623 kB (178 kB gz), o mesmo download de antes (o Rollup juntou ao `index` o pedaço `schemas`, que já era pré-carregado). Separar o vendor continua como pendência.
- **Demo:** "17 jogos novos este mês" na crônica, porque o seed cadastra tudo na data em que roda.
