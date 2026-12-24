# 12 — Design System

## Identidade

- preto;
- grafite;
- cinza;
- âmbar como cor de destaque;
- baixo uso de neon;
- estética gamer madura;
- biblioteca/coleção;
- sensação pessoal e acolhedora;
- capas e artes dos jogos como protagonistas.

## Tipografia e forma (Fase 15, ADR-086)

- **Sora** nos títulos e números (peso 700, espaçamento −0,015em); **Onest** no texto. As duas servidas pelo próprio site (pacotes `@fontsource-variable`), por causa da CSP `font-src 'self'`.
- Números com algarismos tabulares em todo o app.
- Cartões com cantos de 16 px, borda sutil (`border`) e fundo `surface`; sem sombra com borda ao mesmo tempo, exceto em painéis que flutuam (menus, prévia ao passar o mouse).
- Ícones de traço de 2 px, desenhados em SVG; nada de emoji ou caractere como ícone.
- Âmbar cheio para a ação principal e para a área atual do menu; dourado só para o 10+.

## Evitar (estética)

- aparência de dashboard corporativo ou administrativo;
- azul dominante;
- cards de KPI genéricos (número grande + rótulo seco, sem contexto) — os cartões de números do Início sempre trazem a linha de contexto;
- gráficos decorativos, sem pergunta clara;
- gamificação visual exagerada.

**Densidade de informação não é proibida.** A área Estatísticas (doc 18) é rica em gráficos e filtros; o Início é leve e narrativo (doc 03).

## Dados e gráficos

- Paleta derivada da identidade: âmbar para a série principal; grafites e cinzas para contexto; uma ou duas cores de apoio de baixa saturação para comparações. Nunca depender só de cor (usar rótulos, padrões ou posição).
- Linguagem pessoal nos títulos ("Seus gêneros mais jogados", "Quanto você jogou por mês").
- Números sempre com contexto: período, comparação ou frase ("12 jogos concluídos — 3 a mais que em 2025").
- Capas como elemento de dado: rankings e linhas do tempo mostram as capas.
- Itens fora da visão (datas parciais) indicados no rodapé do gráfico.
- Acessibilidade: alternativa textual/tabela, contraste AA, navegação por teclado, tooltips acessíveis.
- **Biblioteca de gráficos:** não escolhida. Avaliada na fase de Estatísticas (leve, acessível, tematizável) e registrada em ADR (doc 18 §9).

## Componentes

**Base:** Button, Input, Select, Textarea, Modal, Dialog, Card, Badge, Tabs, Avatar, Progress, EmptyState, Skeleton, Toast, Navigation, VisibilityPicker.

**Biblioteca/jornada:** GameCard, GameShelf, CoverImage (com fallback), StatusPicker (com motivo de pausa), CompletionForm, CompletionTimeline, PlaytimeBreakdown, SessionQuickLog.

**Estatísticas (fase 6):** PeriodFilter, StatSentence (frase com número em destaque, alternativa ao card de KPI), ChartFrame (título, filtros, nota de itens fora da visão), ActivityHeatmap, Timeline, RankingList com capas.

**Gamificação (fase 8):** LevelBar discreta, AchievementBadge com tier, Showcase, AvatarBorder.

Desktop é importante, mas a arquitetura deve permitir mobile.

### Componentes de página (24/12/2026)

- `PageHeader`: título, descrição e ações de toda página. Não criar cabeçalho próprio nem etiqueta acima do título.
- `FilterToggle`: botão que recolhe filtros, com a contagem dos ativos. O que a pessoa veio ver aparece antes dos filtros.
- `EmptyState` com `art`: telas vazias das áreas principais usam uma arte de `src/shared/arte`; resultados de busca vazios usam a versão sem arte.
- `LevelEmblem`: o escudo do nível.
- Elementos presos embaixo usam `bottom-[calc(… + var(--dock))]`, para não ficarem sob a barra do celular.
