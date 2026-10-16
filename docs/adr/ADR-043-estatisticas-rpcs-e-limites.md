# ADR-043 — Estatísticas: RPCs, regras de período e limites

- **Status:** APROVADA
- **Data:** 2026-10-15
- **Decisão de origem:** Fase 6, Etapa 6A (decisão técnica dentro do escopo autorizado)
- **Relacionadas:** ADR-012, ADR-013, ADR-016, ADR-018, ADR-031, ADR-038, doc 18

## Contexto

O doc 18 define o contrato das estatísticas (regras 1–13, stream virtual, RPCs, custo), mas deixa para a Fase 6 vários detalhes: como uma data parcial entra num período arbitrário, como aplicar o filtro de plataforma, como atribuir tempo de snapshots, quais limites usar e quando criar o rollup `user_stats_daily`.

## Decisão

1. **RPCs `SECURITY INVOKER` em `public`**, todas recebendo `p_user_id` (padrão: quem chama), que devolvem `jsonb` agregado: `stats_overview`, `stats_playtime`, `stats_completions`, `stats_distribution`, `stats_rankings`, `stats_backlog`, `activity_heatmap`, `journey_milestones` e `year_recap`. Só `authenticated` executa. Os auxiliares ficam em `private`, com grant explícito.
2. **Quem vê o quê:** pedir estatísticas de outra pessoa exige que a seção "estatísticas" dela seja visível ao visitante (`can_view` + `stats_visibility`, padrão "Só eu"); senão, `42501`. Mesmo permitido, a RLS das fontes limita o cálculo ao que o visitante pode ver (regra 12). Nomes de quem jogou junto nunca aparecem para terceiros (RLS de `completion_participants`).
3. **Período:** `[p_from, p_to]`, os dois ou nenhum (nenhum = toda a vida). **Uma data parcial entra no período só se o intervalo inteiro dela couber nele**: `MONTH` precisa do mês todo dentro, `YEAR` do ano todo, e `UNKNOWN` só entra na vida toda. Isso generaliza a tabela da regra 2 para intervalos livres. Itens que cruzam o período sem caber (`partial`) e os sem data (`unknown`) são contados e devolvidos, para a UI dizer o que ficou de fora. Espelho no cliente: `src/domain/stats/period.ts`.
4. **Séries:** mensal só com `DAY`/`MONTH`; anual com `DAY`/`MONTH`/`YEAR`. Semanas ISO (segunda). Os buckets ficam limitados ao período: dia ≤ 366 dias, semana ≤ 1100 dias, mês/ano ≤ 100 anos. Dia e semana exigem período.
5. **Plataforma do fato (regra 8):** a da sessão ou da conclusão; senão a principal do jogo; senão a primeira plataforma cadastrada do jogo. O filtro e as distribuições usam a **família** (as plataformas filhas do IGDB contam na família).
6. **Tempo no período (regra 4):** sessões (precisas) + **deltas entre snapshots consecutivos** da mesma fonte incluída pela política da ADR-016, atribuídos à data do snapshot mais novo e marcados como aproximados (`approx_seconds`). O total `MANUAL` e o primeiro snapshot de cada fonte só entram no total da vida, calculado por `playtime_breakdown`.
7. **Ordinal das conclusões (regra 5):** `row_number` por data do fato (sem data por último) e desempate pelo registro, sobre todas as conclusões ativas do jogo. Os filtros não mudam o ordinal. Uma conclusão "2024" (só o ano) é normalizada para 1º de janeiro e por isso vem antes de "março de 2024". O cliente (`numberCompletions`) faz igual.
8. **Limites:** o `statement_timeout` é o do papel (Supabase: `authenticated` 8 s, `anon` 3 s). Um `SET` na própria função não rearma o timer da instrução em andamento, então não é usado. `limit` dos rankings vai de 1 a 50, e os parâmetros são validados (`22023`).
9. **Rollup:** `user_stats_daily` **não foi criado**. Na medição local (abaixo), toda RPC isolada ficou abaixo do limiar de 300 ms do doc 18 §7. A reavaliação fica para quando houver dados reais.
10. **Hall da Fama:** continua lendo as próprias conclusões e capturas pelo adaptador. O volume é limitado pelo número de conclusões (centenas), não de sessões, e a derivação já é compartilhada com o domínio no cliente. Migrar para RPC não simplificaria agora.

## Medição (Etapa 6A)

`pnpm stats:load` (só local) cria um usuário com 400 jogos, 8.000 sessões, 600 conclusões, 2.000 eventos de status e 400 momentos (cerca de 11 mil eventos), e chama cada RPC 25 vezes pelo PostgREST local (rede incluída).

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

Ajustes que a medição motivou:
- funções puras de data sem `SET search_path`, para o planejador expandi-las (inline) em vez de chamá-las por linha;
- plataforma padrão calculada uma vez por jogo;
- séries e distribuições pré-agregadas antes de juntar;
- correção de `is_valid_timezone`, que lia o catálogo de fusos a cada linha (cerca de 20 ms por chamada; migration `20261019091000_fuso_rapido`).

Com isso, todas as RPCs isoladas ficam bem abaixo de 300 ms. `year_recap` passa porque compõe sete consultas: é carregado uma vez por visita ao resumo e fica em cache no cliente. Cachear anos encerrados (doc 18 §7.4) fica como opção, se necessário.

## Alternativas consideradas

| Alternativa | Por que não |
|---|---|
| Rateio de datas parciais entre meses/dias | inventa precisão que o usuário não deu (regra 2) |
| Contar data parcial se o início estiver no período | "2024" apareceria em janeiro, falsificando a série mensal |
| `SECURITY DEFINER` com filtro manual de visibilidade | duplicaria a RLS e abriria espaço para vazamento (regra 12) |
| Rollup já na 6A | sem medição que justifique; mais uma fonte para divergir (doc 18 §7) |

## Consequências

- Mudar gêneros no catálogo muda as distribuições retroativamente (regra 10, aceito).
- Delta de snapshot fica no dia do snapshot mais novo: num gráfico diário, aparece como pico "aproximado". A UI marca esses valores.
- Se o p95 de alguma RPC passar de 300 ms com dados reais, o caminho é o rollup do doc 18 §7, com teste de reconstrução == consulta direta.
