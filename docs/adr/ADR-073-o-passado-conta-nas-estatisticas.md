# ADR-073 — O passado conta nas estatísticas e na atividade

- **Status:** APROVADA
- **Data:** 2026-12-18
- **Decisão de origem:** Fase 14.2 (`docs/PROMPT-FASE-14.2.md`), Etapa 14.2C
- **Relacionadas:** ADR-043 (estatísticas), ADR-070 (importador de zerados), doc 18 regras 29–31

## Contexto

Conclusões importadas têm data e tempo para zerar, mas o mapa "Atividade em 2026" as escondia (importados ficavam fora por padrão) e as visões por mês só falavam de dias ativos e de tempo de sessões. Em janeiro de 2026 o dono zerou Just Cause 3 (26/01) e Alan Wake (31/01) e nada aparecia.

## Decisão

1. **Mapa de atividade.** Conclusão com data de **dia exato** conta como registro daquele dia, **de qualquer origem**. O filtro "incluir importados" continua valendo para os demais tipos de evento (o dia de uma importação em massa não vira pico falso). Mês e ano ficam em "Fora do mapa", com contagem. O dia traz os títulos zerados (`completed`) para o tooltip ("Zerou Alan Wake").
2. **Métrica principal por mês e por ano: "jogos zerados"**; "dias ativos" vira frequência secundária. A tabela mensal ganha jogos zerados, tempo para zerar, dias ativos e tempo registrado.
3. **"Tempo para zerar dos jogos concluídos no mês"** é a soma do `duration_seconds` das conclusões daquele mês (`stats_completions.series[].duration_seconds`), em série e linha separadas do tempo registrado. **Nunca** é distribuído por dia nem somado a sessões ou ao tempo da Steam.
4. **Página do jogo:** "Tempo real 0 h · Steam — · Para zerar: 6 h 20 (1ª) · 5 h (2ª)": três tempos, três significados.
5. **Todo número tem a lista por trás.** `stats_completion_games(group, key, filtros)` devolve os jogos de cada número das conclusões (total, primeiras vezes, replays, co-op, modo, tipo, plataforma específica ou família, companheiro), no mesmo período e filtros do número; no app, o número é um botão que abre a lista, e cada jogo abre a página dele. Respeita a RLS como as outras RPCs de estatística (outro usuário nunca vê a lista do dono).

## Consequências

- Migration `20261122090000_estatisticas_passado.sql` (recria `activity_heatmap` e `stats_completions`; nova `stats_completion_games`).
- O mapa de quem não importou nada não muda. Para quem importou, dias antigos passam a aparecer e a "maior sequência" pode crescer.
