# 18 — Análise de Dados da Biblioteca

> Base: ADR-031 (D21 + ajuste 2.2), ADR-012, ADR-013, ADR-016, ADR-018, ADR-029.
> Biblioteca e análise de dados são o foco principal do produto (doc 17).

---

## 1. Princípio

**Estatística é derivada e reconstruível.** A verdade está nas tabelas de eventos da jornada, com data do fato e precisão. Nenhuma estatística é editada à mão; qualquer número precisa poder ser recalculado do zero a partir das fontes.

**Fontes de verdade:** `user_games`, `user_game_status_events`, `game_sessions`, `playtime_snapshots`, `game_completions`, `completion_participants`, `game_moments`, `captures`, `user_game_achievements`, `user_platform_achievements` e dimensões (`games`, `genres`, `platforms`).

**Nunca são fonte:** `activities` (filtradas, limitadas por anti-spam, apagáveis) e `xp_events` (refletem regras, não fatos).

---

## 2. Dois níveis de apresentação

| Onde | Estilo | Conteúdo |
|---|---|---|
| **Início / Grande Salão** | leve, crônica | jogo principal e secundários; frases ("Em 2026 você concluiu 12 jogos, 3 em co-op"); capas em destaque; últimos zerados; marcos recentes; no máximo um elemento gráfico (ex.: mapa de atividade compacto) |
| **Estatísticas** (rota própria) | análise rica e explícita | gráficos, filtros, comparativos, rankings pessoais, distribuições, linha do tempo, mapa de atividade, resumo anual |

O que os docs 03 e 12 proíbem é a **estética** de dashboard corporativo (azul dominante, cards de KPI genéricos, aparência administrativa), não a densidade de informação. A área Estatísticas usa a paleta preto/grafite/âmbar, capas dos jogos e linguagem pessoal ("seus gêneros", "você jogou").

---

## 3. Visões da área Estatísticas

### 3.1 Filtros globais (search params validados com Zod)

- **Período:** ano, mês, intervalo livre, "toda a vida".
- **Plataforma**, **gênero**, **status**, **modo de acompanhamento** (`STORY`/`OPEN_ENDED`).
- **Comparar com:** período anterior equivalente ou período escolhido.
- **Incluir importados** (padrão: sim nos totais; não no mapa de atividade).

### 3.2 Visões

| Visão | Conteúdo | Fontes |
|---|---|---|
| **Panorama** | jogos na biblioteca por status; adicionados no período; tempo total (registrado × declarado); conclusões totais, jogos únicos concluídos, replays | `user_games`, eventos, sessões, snapshots, conclusões |
| **Tempo** | série por dia/semana/mês/ano; média por sessão; nº de sessões; distribuição por dia da semana e horário (quando houver `started_at`); tempo por plataforma e gênero | **apenas** sessões e deltas de snapshot (datados) |
| **Conclusões** | série por mês/ano; linha do tempo com capas; primeiras × replays; solo × co-op; tipo (`kind`); tempo médio até concluir; nota média; plataforma | `game_completions` |
| **Companhia** | com quem mais concluiu jogos; jogos em co-op | `completion_participants` |
| **Gêneros e plataformas** | distribuição na biblioteca, nos jogados, nos concluídos e no tempo; gênero principal opcional | dimensões |
| **Lançamentos** | distribuição por década/ano de lançamento dos jogos jogados e concluídos | `games.first_release_on` |
| **Backlog e pausas** | tamanho do backlog ao longo do tempo; idade média do backlog; funil declarado BACKLOG → PLAYING → COMPLETED; pausados por motivo (`hold_reason`) e há quanto tempo; DROPPED por período | `user_game_status_events` |
| **Rankings pessoais** | top jogos por tempo; gêneros e plataformas mais jogados; jogos mais rejogados | agregações acima |
| **Marcos** | primeira conclusão registrada, 10ª, 50ª…; primeiro co-op; maior sessão; primeiro jogo de cada plataforma; marcos de jogos recorrentes (`MILESTONE`) | stream de eventos + momentos |
| **Mapa de atividade** | calendário anual de dias ativos; intensidade = nº de eventos de jornada no dia; camada opcional de minutos jogados | `v_journey_events` |
| **Resumo anual** | composição das visões acima para o ano Y + comparação com Y−1; compartilhável apenas por escolha | todas |

### 3.3 Fora de escopo

- Rank por letra a partir de % de conquistas (conclusão ≠ conquistas — doc 17).
- Rankings entre usuários. Comparação com amigos: futuro, só opt-in.
- Sequência diária com punição. "Maior sequência de dias ativos" pode aparecer como informação, sem XP.

---

## 4. Regras de correção (contrato)

1. **Data do fato ≠ data do registro.** Toda agregação por período usa a coluna do fato (`completed_on`, `local_date`, `occurred_on`, `taken_on`), nunca `created_at`. Uma conclusão de 2024 cadastrada em 2026 conta em 2024.
2. **Datas parciais** definem onde o evento aparece:

   | Precisão | Totais do ano | Gráficos mensais | Mapa / dia da semana | Indicador |
   |---|---|---|---|---|
   | `DAY` | ✔ | ✔ | ✔ | — |
   | `MONTH` | ✔ | ✔ | ✘ | "dia desconhecido" |
   | `YEAR` | ✔ | ✘ | ✘ | "mês desconhecido" |
   | `UNKNOWN` | ✘ (só totais da vida) | ✘ | ✘ | "sem data" |

   A UI sempre informa quantos itens ficaram de fora de uma visão ("+4 conclusões sem data").
3. **Fuso horário.** Sessões gravam `local_date` e `tz` na criação. Mudar de fuso depois não move jogadas antigas. Mapa e resumo anual usam `local_date`.
4. **Tempo sem data nunca é rateado.** O total `MANUAL` e o primeiro snapshot de uma integração (que pode trazer anos de histórico) entram apenas no total da vida. Deltas entre snapshots consecutivos são atribuídos ao intervalo entre eles e marcados como "aproximado".
5. **Primeira conclusão × replay é calculado na consulta** (`row_number` por data, desempate por `created_at`), nunca armazenado.
6. **Estados históricos vêm de `user_game_status_events`**, não do status atual ("quantos jogos no backlog em 1º de janeiro").
7. **Relações N:N de gênero e plataforma:** o jogo conta uma vez em cada gênero; a soma pode passar de 100% e a UI explica. Existe a opção "gênero principal". Jogos sem metadados aparecem como "Sem gênero" / "Plataforma desconhecida", nunca somem.
8. **Plataforma por console (ADR-067).** A dimensão `platform` é a plataforma exata do fato (PS2, Switch, "Mega Drive"); `platform_family` agrupa por família. Os filtros por plataforma valem para a família e para qualquer console dentro dela. **Plataforma "mais jogada"** usa a plataforma da sessão ou da conclusão; na ausência, a plataforma principal do `user_game`.
9. **Fusão de jogos não altera estatísticas**, pois eventos apontam para `user_game_id`.
10. **Metadado do catálogo é a verdade atual.** Se o IGDB reclassificar gêneros, os gráficos de gênero mudam retroativamente. Comportamento aceito e documentado; não há snapshot de metadado por usuário.
11. **Itens excluídos saem de tudo**, inclusive filhos de agregados na lixeira. Itens com `origin = IMPORT` são filtráveis e, por padrão, não entram no mapa de atividade (o dia da importação não vira pico falso).
12. **Visibilidade.** Estatísticas de outra pessoa são calculadas **apenas sobre o que o visitante pode ver** (RPCs `SECURITY INVOKER`; RLS filtra). Um total público nunca inclui horas de jogos privados. A seção "estatísticas" do perfil obedece `stats_visibility`.
13. **Fontes proibidas:** `activities` e `xp_events` nunca alimentam estatística.
14. **Custo do jogo** (ADR-053) é a soma das compras ativas (`game_purchases`) na moeda do usuário; compras em outra moeda não são convertidas e aparecem contadas à parte. Valores pagos são só do dono: nunca entram em estatística de outra pessoa.
15. **Custo por hora** = custo ÷ horas totais do jogo (soma das fontes incluídas, ADR-016). Só existe com custo > 0 e **pelo menos 1 h**: custo 0 é "grátis" e menos de 1 h é "pouco tempo jogado"; os dois ficam fora da média e dos rankings.
16. **Custo médio por hora** = Σ custo ÷ Σ horas dos jogos que entram na regra 15 (não é a média dos R$/h).
17. **Gasto por ano** usa a data da compra com a precisão (regra 2): `UNKNOWN` só no total da vida. O período filtra o gasto por `fits_period`; o custo por hora de cada jogo usa todas as compras dele (as horas são da vida toda).
18. **Rankings** "valeram cada centavo" (menor R$/h) e "ainda não se pagaram" (maior R$/h): até 5 jogos, empate pelo título.
19. **"Com quem mais zerou"** (9.1B) soma nomes soltos (`GUEST`, só do dono) e amigos que **confirmaram** a participação (`ACCEPTED`). Agrupa pelo nome, sem diferenciar maiúsculas, e conta **uma vez por conclusão**: a mesma pessoa como nome solto e como amigo na mesma conclusão não conta em dobro. Pendente e recusado nunca entram; bloquear ou desfazer a amizade vira nome solto com o nome da época (ADR-014). Só para quem está autenticado e pode ler a conclusão; visitante sem conta não vê nomes de terceiros. **Desde a 14.2A (ADR-071) agrupa por companheiro** (nome atual do cadastro), soma o amigo ligado ao companheiro que confirmou, e cada item traz o `companion_id` (o app abre a página do companheiro). A regra de contar uma vez por conclusão vale por companheiro.


20. **Tempo das lojas: duas leituras, nunca horas inventadas (Fase 13D, ADR-064).** A Steam só informa o total acumulado (`playtime_forever`), o das últimas 2 semanas (`playtime_2weeks`) e a última vez jogado (`rtime_last_played`); não existe histórico de sessões. A aba **Tempo** tem duas leituras:
    - **Tempo registrado** (padrão): só sessões e **intervalos entre snapshots** (a diferença entre dois snapshots consecutivos é tempo jogado *naquele intervalo*, atribuído à data do mais novo e marcado "aproximado", regra 4). A cada sincronização o app grava o snapshot do total, a última vez jogado e as 2 semanas; daí em diante a Steam passa a gerar horas por período com precisão de intervalo. O primeiro snapshot nunca vira horas de um período.
    - **Total por jogo (lojas + sessões)** (`stats_game_totals`): lista os jogos **jogados no período** (sessão no período, intervalo de snapshot no período ou última vez jogado da loja no período), cada um com o **total acumulado** (ADR-016) e o rótulo "total acumulado; última vez jogado em MM/AAAA". Sem período, é a soma por jogo da vida toda. **Nunca** se chama de "horas jogadas em 2026": o total do jogo pode incluir anos anteriores.
21. **Todo jogo citado é um link.** Em Estatísticas, no Resumo do ano, em Zerados e no Feed, o jogo abre a página dele quando está na biblioteca de quem vê. Estatísticas de outra pessoa mostram o jogo sem link, porque não há página de jogo de terceiros.

---

22. **Valor da biblioteca: custo por jogo em quatro camadas (Fase 14B, ADR-069).** O custo de cada jogo é o primeiro que existir: (1) o que o dono pagou (`game_purchases`, na moeda dele); (2) grátis na loja (R$ 0); (3) o menor preço histórico do catálogo, marcado como **estimado** (`~`); (4) o preço atual do catálogo, também estimado. Preço estimado nunca é gravado como compra.
23. **Demos e outros produtos ficam fora.** Demos, programas, trilhas e DLC não entram no valor, no custo nem na contagem de jogos. As horas deles aparecem em linhas separadas ("Em demos", "Em outros produtos").
24. **Custo por hora = Σ custo ÷ Σ horas**, nunca a média dos custos por hora de cada jogo. Há três leituras: todos os jogos, só os pagos e só os jogados. Jogos com menos de uma hora ou sem tempo entram na soma, mas não têm custo por hora próprio na tabela.
25. **Cobertura sempre visível.** O painel diz "preço informado em X de Y jogos" e quanto do custo é estimado, para o dono saber o quanto confiar no número.
26. **Por loja, o jogo conta nas duas.** O filtro e a tabela por loja usam `user_game_platforms`; um jogo em duas lojas aparece nas duas linhas, e a soma das lojas pode passar do total. O total usa cada jogo uma vez.
27. **Perfil usa a mesma leitura da aba Tempo.** O bloco de estatísticas do perfil usa os totais por jogo (`stats_game_totals`), com ano e vida inteira, e respeita a visibilidade da seção.
28. **Nota consolidada do jogo** (14.2B, ADR-072). Para qualquer visão que mostre "a nota de um jogo" (Biblioteca, Zerados, "Valeu a pena?", "nota média"): vale a nota que o dono deu ao jogo; sem ela, a **média das notas das conclusões** com nota (uma casa decimal). Cada jogo entra **uma vez** na média geral, nunca somando a nota do jogo com as das conclusões. Derivada e reconstruível: nada é gravado sozinho; o atalho "Usar como minha nota" grava a média arredondada a meio ponto por ação explícita.
29. **O passado conta no mapa** (14.2C, ADR-073). Conclusão com data de **dia exato** conta como registro daquele dia **de qualquer origem**, inclusive importada; "incluir importados" continua valendo para os outros tipos de evento. Mês e ano ficam em "Fora do mapa" (contados). O dia lista os jogos zerados.
30. **Jogos zerados e tempo para zerar por mês.** A métrica principal por mês e ano é **jogos zerados**; dias ativos é secundária. "Tempo para zerar dos jogos concluídos no mês" soma o tempo das conclusões **do mês** (data do fato, precisão do doc 18 regra 2); **não** é tempo jogado, **não** é distribuído por dia e **não** soma com sessões nem com o tempo das lojas.
31. **Todo número tem a lista por trás.** Qualquer número de conclusões (total, primeiras vezes, replays, co-op, por modo, tipo, plataforma ou companheiro) abre a lista dos jogos que o compõem, com o mesmo período e filtros, cada jogo clicável (`stats_completion_games`).
32. **Por dificuldade** (14.3A, ADR-075). A dificuldade é declarada na conclusão (texto livre curto). Agrupa sem diferenciar maiúsculas, acentos e espaços ("Difícil" = "dificil"); o rótulo é a grafia mais usada no grupo. Conclusões sem dificuldade aparecem à parte ("Sem dificuldade"), nunca somadas a um grupo. Respeita o período, os filtros e a visibilidade da conclusão; cada número abre a lista (regra 31).
33. **Anos lado a lado** (14.3D, ADR-078). Um cartão por ano com conclusões, do mais recente ao mais antigo: jogos zerados (conclusões), tempo para zerar somado (declarado; não é tempo jogado), co-op e 100%. Dia, mês ou só o ano entram no ano (regra 2); as sem data ficam num cartão à parte, nunca somadas a um ano. A faixa é a vida toda (sem período); os demais filtros valem. O cartão abre a retrospectiva do ano.
34. **Consoles** (14.3D, ADR-078). Um cartão por console específico das conclusões do período (o da conclusão; sem ele, o do jogo, como a regra de plataforma), com quantos zerados e o tempo para zerar somado. Ícone genérico da família, sem marca. Cada número abre a lista (regra 31).
35. **Nível de parceria e números do Salão** (14.4C, ADR-080). "Junto" é a conclusão do dono com o herói (por nome ou pelo amigo do app ligado que confirmou). O **nível** vem da quantidade de **jogos diferentes** zerados juntos: Conhecido (1), Companheiro (3), Parceiro de batalha (8), Aliado lendário (15), Irmão de jornada (30); replay do mesmo jogo conta uma vez. É derivado e recalculável: sem XP, medalha nem notificação. **Tempo para zerar junto** soma só as conclusões juntos com tempo informado e diz quantas são. **Taxa de co-op** = conclusões juntos com data ÷ conclusões com data, com numerador e denominador visíveis. O destaque automático é quem tem mais jogos diferentes zerados juntos nos últimos 12 meses (o fixado pelo dono vence).
36. **Estilo de jogador e Ficha do Guardião** (ADR-090). Derivados na leitura, sem gravar. **Estilo:** vale o sinal que mais passa da própria referência; nenhum acima dela = Guardião completo. Companheiro: 50% das conclusões em co-op (mínimo 3). Especialista: 40% do tempo num jogo só (mínimo 10 h). Conquistador: no ano, 12 jogos zerados; na vida, 60% dos jogos com final começados (mínimo 10 zerados). Explorador: no ano, 5 gêneros sem nenhum acima de 35% do tempo; na vida, 12 gêneros jogados. Colecionador: só na vida, metade da estante sem jogar (mínimo 50 jogos); no ano não existe, porque importar a conta inteira num dia contaria como coleção. **Ficha:** quatro proporções reais com a conta escrita (exploração, conclusão, variedade, parceria). Não é nota nem medida de habilidade; não rende XP nem muda status. O motivo do estilo sempre aparece.
37. **Metas do baú do ano** (ADR-091). Calculadas no servidor, com fatos que cabem inteiros no ano. **Jogar:** 3 e 10 jogos diferentes zerados; 50 e 150 horas (o maior entre sessões + integrações e o tempo anotado nas conclusões, para não somar duas vezes). **Registrar** (só origem diferente de importação): 10 sessões, 3 jogos zerados com nota, 3 momentos, 3 capturas. O baú sai do número de metas cumpridas (0, 3, 5 e 7). Não rende XP.
38. **Raridade das cartas** (ADR-093). Vale o motivo mais forte. **Lendária:** nota 10+ (ADR-085). **Épica:** nota 9 ou mais, 3 conclusões ou mais, uma conclusão 100% ou um desafio. **Rara:** 2 conclusões, alguma conclusão em co-op ou 40 horas ou mais (última conclusão ou soma). **Comum:** as outras. A nota é a consolidada (ADR-072). Derivada na leitura; não rende XP.
39. **Missões do guarda-roupa** (ADR-094). Calculadas no servidor (`private.quest_value`). Jogos, co-op, gêneros, nota 9 ou mais e décadas contam jogos diferentes com conclusão ativa; a década é a do lançamento. Rejogar é concluir um jogo que já tinha outra conclusão registrada antes. Memórias = momentos + capturas. Sessão conta a partir de 15 minutos. Missão com data só aceita fatos que cabem inteiros no período e não vieram de importação.
40. **Cartão do presente** (ADR-095). Jogos na biblioteca, jogos diferentes zerados, a conclusão com data mais antiga e a mais recente, e o herói com mais jogos diferentes zerados juntos, tudo no dia em que o presente foi aberto. É a exceção à regra de derivar na leitura: fica gravado (`user_rewards.evidence`) porque é uma lembrança daquele dia.

## 5. Stream virtual de eventos

View `v_journey_events` (`security_invoker = true`): `UNION ALL` normalizado de sessões, conclusões, eventos de status, momentos, capturas, conquistas do jogo e medalhas da plataforma.

| Coluna | Significado |
|---|---|
| `user_id`, `user_game_id` | dono e jogo |
| `event_type` | `SESSION`, `COMPLETION`, `STATUS_CHANGE`, `MOMENT`, `CAPTURE`, `GAME_ACHIEVEMENT`, `PLATFORM_ACHIEVEMENT` |
| `local_date`, `date_precision` | data do fato |
| `origin`, `effective_visibility` | filtros |
| `source_id` | id da linha de origem |

É um stream **virtual**: não há tabela duplicada que possa divergir.

**Dia ativo** = dia com ao menos um evento de jornada com precisão `DAY` dos tipos `SESSION`, `COMPLETION`, `MOMENT`, `CAPTURE`, `GAME_ACHIEVEMENT`, `PLATFORM_ACHIEVEMENT` ou `STATUS_CHANGE` para `PLAYING`. Exclui edições e, por padrão, importações. A definição vive só no SQL.

---

## 6. RPCs de estatística

Todas são `SECURITY INVOKER`, recebem `p_user_id` (default `auth.uid()`), devolvem **agregados em JSON** (nunca linhas brutas), validam parâmetros e têm intervalo máximo e `statement_timeout` (valores iniciais definidos na Fase 6).

| RPC | Parâmetros principais | Retorno |
|---|---|---|
| `stats_overview` | período, filtros | contagens por status, totais de tempo e conclusões, itens fora de período por precisão |
| `stats_playtime` | período, `bucket` (`day`/`week`/`month`/`year`), filtros | série de tempo + marcação de valores aproximados |
| `stats_cost_per_hour` | período (só o próprio usuário) | gasto no período e na vida, gasto por ano, custo médio por hora, grátis e pouco tempo, rankings (regras 14–18) |
| `stats_completions` | período, `bucket`, filtros | série (total, primeiras, replays e `coop` por balde — ADR-049); primeiras × replays; por `kind`, `mode`, plataforma |
| `stats_distribution` | `dimension` (`genre`, `platform`, `release_decade`, `status`, `tracking_mode`), `measure` (`games`, `completions`, `playtime`), período, filtros | distribuição |
| `stats_game_totals` | período, filtros, `limit` ≤ 200 | `{games, total_seconds, items[{user_game_id, title, total_seconds, last_played_on, reason}]}`: leitura "Total por jogo" (regra 20) |
| `stats_rankings` | `kind` (`top_games_by_time`, `top_genres_by_time`, `top_platforms_by_time`, `top_companions`, `most_replayed`), período, `limit` ≤ 50 | ranking |
| `stats_backlog` | período | série do tamanho do backlog, idade, pausas por motivo, DROPPED |
| `activity_heatmap` | ano, `include_imports` | dias com contagem de eventos, minutos e jogos zerados (conclusão de dia exato conta de qualquer origem, regra 29) |
| `journey_milestones` | — | marcos derivados |
| `year_recap` | ano | composição do resumo anual + comparação com o ano anterior; `year_games`, `year_genres` e `year_seconds` usam, em cada jogo, o maior entre o tempo medido e o tempo até zerar no ano (ADR-101) |

Comparativos entre períodos são feitos com duas chamadas da mesma RPC. Semanas seguem ISO-8601 (início na segunda-feira).

**Filtros:** plataforma aplica-se à plataforma da sessão/conclusão (com fallback da regra 8); gênero e status aplicam-se ao jogo/`user_game`.

---

## 7. Estratégia de custo

1. **Fase 6 (início):** RPCs e views sobre as tabelas-fonte, com os índices do doc 04 §15. O volume típico (centenas a poucos milhares de linhas por usuário) torna isso barato.
2. **Rollup quando medido:** se o p95 de uma RPC passar de **300 ms** ou um usuário tiver mais de **20 mil eventos** (valores iniciais, a calibrar com dados reais), criar `user_stats_daily` (doc 04 §8):
   - tabela comum com RLS, **somente o dono**;
   - mantida por trigger ou job a partir das fontes;
   - reconstruível por `rebuild_user_stats(user_id)`;
   - teste obrigatório: rollup reconstruído == consulta direta.
   - Estatísticas de terceiros continuam calculadas direto nas fontes (regra 12).
3. **Materialized views** só para agregados globais e anônimos (ex.: gêneros mais jogados na plataforma), com limite mínimo de usuários por grupo. Nunca para dados pessoais (não respeitam RLS e o refresh é global).
4. **Resumo anual:** ao vivo para o ano corrente. Anos encerrados podem ser cacheados com invalidação por `stats_dirty_at` (marcado em qualquer edição retroativa). Compartilhar gera uma atividade com cópia de publicação, que não é fonte.
5. **Cliente:** TanStack Query com chave `['stats', viewerId, userId, rpc, params]`, invalidada por mutações de sessão, conclusão, status, momento e captura; cache persistido para visualização offline do último resultado. **Sem estatísticas offline no MVP** (ADR-029).

---

## 8. Testes dourados (pré-requisito das telas)

Fixtures compartilhadas entre pgTAP e Vitest:

1. conclusão retroativa (fato em 2024, registro em 2026);
2. conclusões com precisão `MONTH`, `YEAR` e `UNKNOWN`;
3. replay e, depois, cadastro de conclusão mais antiga (muda a "primeira");
4. sessão às 23h30 em fusos diferentes;
5. fusão de jogo manual com o catálogo;
6. item na lixeira e filhos de agregado excluído;
7. importação em massa (não gera pico no mapa por padrão);
8. dono × amigo × anônimo vendo totais diferentes;
9. rollup reconstruído == consulta direta (quando existir);
10. jogo sem gênero e sem plataforma;
11. jogo em duas lojas (tempo somado) e Playnite + Steam (Playnite excluído).

---

## 9. Biblioteca de gráficos

Não escolhida. Será avaliada no início da Fase 6 e registrada em ADR, com critérios:

- **leve** (impacto no bundle; preferência por SVG);
- **acessível** (rótulos, alternativa textual/tabela, não depender só de cor, navegação por teclado);
- **tematizável** (paleta preto/grafite/âmbar, modo escuro, tipografia do design system);
- suporte a: barras, linhas/áreas, distribuição, linha do tempo e mapa de calor (este pode ser componente próprio).

---

## 10. Segurança

- RPCs `SECURITY INVOKER`: a RLS filtra o que o visitante vê.
- Validação de parâmetros (enums, intervalo máximo, `limit`).
- `statement_timeout` e rate limit contra consultas abusivas.
- Notas privadas nunca entram em nenhuma agregação ou texto gerado.
