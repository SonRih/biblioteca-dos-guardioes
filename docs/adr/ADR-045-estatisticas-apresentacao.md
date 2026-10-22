# ADR-045 — Estatísticas: apresentação das visões e do que ficou de fora

- **Status:** APROVADA
- **Data:** 2026-10-22
- **Decisão de origem:** Fase 6, Etapa 6B (decisão técnica e de UX dentro do escopo autorizado)
- **Relacionadas:** ADR-016, ADR-031, ADR-043, ADR-044, doc 12, doc 18

## Contexto

A área Estatísticas (doc 18 §3) tem seis visões, filtros globais e comparativo. Carregar todas de uma vez dispararia mais de 15 RPCs por visita. O doc 18 exige mostrar o que não entrou no cálculo. A revisão da Fase 5 também apontou que a página de um jogo dizia "Sem tempo registrado" embora as conclusões tivessem duração.

## Decisão

1. **Uma visão por vez, na URL.** `?visao=` (panorama, tempo, conclusoes, generos, backlog, marcos) e `?agrupar=` (dia, semana, mês, ano) ficam nos search params, junto com os filtros (validados com Zod; valor inválido volta ao padrão). Cada visão só chama as próprias RPCs, e o link reabre exatamente o que se via.
2. **Comparativo** = "Comparar com o período anterior" (`?comparar=1`): ano → ano anterior, mês → mês anterior, intervalo → intervalo do mesmo tamanho logo antes (`previousPeriod`). A diferença aparece por extenso ("+3 em relação ao período anterior") ao lado de cada número. Para isso, só `stats_overview` do período anterior é consultado. Em "Toda a vida" não há comparativo.
3. **O que ficou de fora é sempre dito**, em texto, perto do número: conclusões sem data e com data parcial que não cabe no período (panorama), conclusões fora do gráfico (sem data, data que cruza o período, "só o ano" numa série mensal), sessões sem horário de início (gráfico por hora), tempo aproximado (hachurado + nota) e "tempo sem data só em Toda a vida".
4. **Números principais em lista de definição**, como frases curtas ("42 h · jogados"), e não em cartões de KPI (doc 12).
5. **Duração de conclusão ≠ tempo de jogo (ADR-016).** Quando o jogo não tem tempo de jogo, o cabeçalho diz "Sem tempo de jogo declarado · 25 h nas conclusões". A soma das durações é informada à parte e nunca vira tempo de jogo nem entra nas estatísticas de tempo.

6. **Repetir o mesmo status não é fato novo** (migration `20261022090000`). No `stats_backlog`, um evento que declara o status em que o jogo já estava (por exemplo, o registro de inclusão na biblioteca depois de um histórico retroativo) continua a sequência: não conta abandono de novo nem reinicia a pausa. "Pausado há quanto tempo" e "idade do backlog" vêm da **data do fato** do início da sequência atual, e não mais de `status_changed_at` (data do registro), conforme a regra 1 do doc 18.
7. **Ranking "Jogos mais jogados" em "Toda a vida"** usa o total da ADR-016 (inclui tempo sem data), e a figura diz isso. Com período ou plataforma, só sessões e deltas datados.

## Alternativas consideradas

| Alternativa | Por que não |
|---|---|
| Página única com todas as visões | 15+ RPCs por visita; leitura longa demais no celular |
| Comparativo com séries sobrepostas em todos os gráficos | dobra as consultas pesadas (`stats_playtime`) para pouco ganho; fica para o Resumo do ano |
| Somar a duração das conclusões ao tempo do jogo | dupla contagem e precisão inventada (ADR-016) |

## Consequências

- Trocar de visão faz uma nova consulta (com cache de 60 s por chave).
- Novos números do comparativo exigem campos no `stats_overview` ou nova consulta.
