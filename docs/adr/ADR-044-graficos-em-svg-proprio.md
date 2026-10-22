# ADR-044 — Gráficos: componentes SVG próprios

- **Status:** APROVADA
- **Data:** 2026-10-15
- **Decisão de origem:** Fase 6, Etapa 6B (doc 18 §9, decisão técnica dentro do escopo autorizado)
- **Relacionadas:** ADR-023, ADR-031, ADR-043, doc 12, doc 18

## Contexto

A área Estatísticas precisa de barras/colunas (séries no tempo, distribuições), linhas (backlog ao longo do tempo), barras horizontais (rankings) e um mapa de calor anual. Critérios do doc 18 §9: **leve**, **acessível** (título, descrição, alternativa em tabela, nada só por cor, teclado), **tematizável** (preto/grafite/âmbar, sem estética corporativa) e com suporte às formas acima.

## Opções comparadas

| Opção | Peso no bundle (min+gz, aprox.) | Acessibilidade | Tematização | Manutenção |
|---|---|---|---|---|
| **Recharts** | ~95–110 kB (inclui partes do d3) | SVG, mas sem tabela alternativa nem navegação por teclado prontas; tooltip só por mouse | por props; estilo padrão "dashboard" a desfazer | API grande, atualizações frequentes; sem heatmap de calendário |
| **visx** | ~15–40 kB, conforme os módulos | baixo nível: a acessibilidade é toda nossa | total | muitas peças para montar; ganho pequeno sobre SVG próprio nas formas de que precisamos |
| **uPlot** | ~15 kB | **canvas**: sem DOM por marca, leitor de tela não percorre os dados; teclado exige trabalho extra | por opções | ótimo para séries enormes, que não são o nosso caso |
| **SVG próprio** | ~6–8 kB do nosso código | feita sob medida: `figure` + título + descrição, tabela sempre disponível, navegação por setas com anúncio em região viva | tokens do design system direto | 5 componentes pequenos e testáveis; o mapa de calor seria próprio de qualquer jeito |

## Decisão

**Componentes SVG próprios** em `src/shared/charts`: colunas (1 ou 2 séries empilhadas), linha, barras horizontais, mapa de calor anual e o contêiner `ChartFigure` (título, descrição, resumo em texto e "Ver como tabela").

- **Escalas simples:** linear com ticks "redondos". Não há eixo duplo nem zoom; as formas são poucas.
- **Paleta** validada com o validador de paleta (CVD e contraste) contra a superfície `#16161a`:
  - série 1 âmbar `#c98500`;
  - série 2 violeta `#9085e9` (ΔE 27 normal, 27 protan);
  - tempo aproximado (deltas de snapshot) em âmbar com **textura** hachurada, não só cor;
  - rampa sequencial do mapa em âmbar, do escuro ao claro.
- **Interação:** o gráfico recebe foco; as setas percorrem as marcas, e o valor ativo é anunciado numa região viva e mostrado num tooltip. O mouse faz o mesmo.
- **Área Estatísticas por rota lazy:** o código dos gráficos não entra no pacote inicial.

## Consequências

- Formas novas (dispersão, áreas empilhadas complexas) exigem componente novo. Se a lista crescer muito, reavaliar visx.
- O teste dos gráficos é o mesmo dos componentes (Testing Library): resumo textual, tabela e teclado.
