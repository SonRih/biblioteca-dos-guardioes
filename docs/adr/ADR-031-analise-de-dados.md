# ADR-031 — Análise de dados da biblioteca

- **Status:** APROVADA
- **Data:** 2026-10-08
- **Decisão de origem:** D21 (+ ajuste 2.2, R10)
- **Relacionadas:** ADR-012, ADR-013, ADR-016, ADR-018, ADR-028, ADR-029, doc 18

## Contexto

Análise de dados é o foco principal do produto junto com a biblioteca (doc 17). As estatísticas precisam ser corretas — respeitando data do fato, datas parciais, fuso, origem, visibilidade e edições retroativas — e baratas de calcular. Os docs 03 e 12 proíbem a estética de dashboard corporativo.

## Decisão

1. **Estatística é derivada e reconstruível.** A verdade está nas tabelas de eventos com data do fato e precisão. `activities` e `xp_events` nunca são fonte.
2. **Regras de correção 1–13** do doc 18 são contrato.
3. **Cálculo:**
   - RPCs agregadoras (`SECURITY INVOKER`, RLS aplicada) devolvem agregados em JSON, com intervalo máximo e `statement_timeout`;
   - view `v_journey_events` (`security_invoker`) como stream virtual para mapa de atividade e marcos;
   - **rollup** `user_stats_daily` (tabela comum com RLS, reconstruível) só quando medições justificarem (gatilho inicial: p95 > 300 ms ou usuário com mais de 20 mil eventos);
   - materialized views apenas para agregados globais anônimos.
4. **Apresentação em dois níveis** (ajuste 2.2):
   - **Início / Grande Salão:** leve, estilo crônica (frases, capas, destaques, jogo principal), sem excesso de gráficos;
   - **Área Estatísticas** (rota própria): análise rica e explícita — gráficos, filtros por período/plataforma/gênero/status, comparativos entre períodos, rankings pessoais, distribuições, linha do tempo, mapa de atividade e resumo anual.
   - O que é proibido é a **estética** de dashboard corporativo (azul dominante, cards de KPI genéricos, aparência administrativa), não a densidade de informação.
5. **Biblioteca de gráficos:** não escolhida agora; avaliada na fase de estatísticas (leve, acessível, tematizável), com ADR própria.
6. **Sem estatísticas offline no MVP:** online com cache persistido.
7. Estatísticas de outra pessoa são calculadas só sobre itens visíveis ao visitante.

## Alternativas consideradas

| Alternativa | Por que não |
|---|---|
| Calcular tudo no cliente | baixa todas as linhas; definições divergem; viola privacidade em estatísticas de terceiros |
| Event store + projeções | duplica a verdade |
| Materialized views para dados pessoais | não respeitam RLS; refresh global |
| Data warehouse externo | exporta dados pessoais; desproporcional |

## Consequências

- Colunas exigidas pela análise entram na Fase 1 (doc 04).
- Suíte de testes dourados (doc 18 §8) é pré-requisito das telas de estatística.
- Medalhas da plataforma reaproveitam as agregações (ADR-028).
