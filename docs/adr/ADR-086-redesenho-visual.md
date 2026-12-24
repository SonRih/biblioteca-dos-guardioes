# ADR-086 — Redesenho visual: gamer moderno sem neon, com as mesmas cores

- **Status:** APROVADA
- **Data:** 2026-12-23
- **Decisão de origem:** o dono pediu o redesenho do site todo mantendo as cores (22/12). Das propostas no canvas de design, escolheu a "Mescla" (menu no topo, painel no Início) e aprovou a versão de teste (23/12): "Ficou bom, pode rodar no app principal", com a landing repaginada.
- **Relacionadas:** doc 03 (navegação), doc 12 (design system), doc 17 §0 (cinco itens no menu)

## Decisão

1. **Cores iguais** (preto, grafite, âmbar; ouro, prata e bronze). Muda a tipografia: **Sora** nos títulos e números e **Onest** no texto, servidas pelo próprio site (`@fontsource-variable/sora` e `@fontsource-variable/onest`, licença OFL), por causa da CSP `font-src 'self'`. A serifa dos títulos sai.
2. **Menu numa linha**, com ícones: Início, Biblioteca, Zerados, Estatísticas e Salão dos Heróis; o resto (Wishlist, Coleções, Amigos, Feed, Perfil, Configurações) fica sempre no "Mais". Sai o modo que mostrava os onze itens em telas largas.
3. **Início em painel**: saudação, quatro cartões de números com contexto, missão atual com a arte do jogo, "Continuar jogando" em grade com o progresso declarado, últimos zerados e, ao lado, o mapa de atividade e ações rápidas. As frases da crônica continuam para leitores de tela.
4. **Landing repaginada** no mesmo visual (cartões com ícones, passos numerados, chamada final).
5. As demais telas recebem só as fontes e o menu agora; o layout delas é refeito aos poucos, uma por vez.

## Consequências

- Duas dependências de fontes (só arquivos de fonte, sem código). Nenhuma mudança de banco.
- Testes do menu, da crônica e da landing atualizados.

## Emenda (23/12/2026) — Início em ordem de destaque e Estatísticas como painel

Retorno do dono após a primeira versão:

- **Início:** a missão atual (jogo em destaque) fica logo abaixo dos números; o mapa de atividade
  divide a linha com as ações rápidas, na mesma altura. O cabeçalho usa a mesma largura do
  conteúdo e cabe numa linha.
- **Cores do jogo em destaque:** a arte da missão atual aparece borrada e esmaecida atrás do topo
  do Início (só decoração, `aria-hidden`), e o cartão da missão ganha um brilho âmbar discreto.
  Sem extrair cores por canvas: a imagem vem de outra origem e o CSS faz a mistura.
- **Estatísticas:** abas em pílulas, números em cartões separados, figuras com degradê; gráficos
  com degradê nas barras, linha suave que não inventa picos (pontos de controle presos entre os
  vizinhos) e rosca nova (`DonutChart`) para partes de um todo. O Panorama virou painel: tempo no
  período (linha), biblioteca por status (rosca), conclusões no período (colunas) e onde você
  zerou (barras). A leitura acessível (título, resumo, tabela, legenda com valores) continua.
- **Processo:** por pedido do dono, ajustes visuais sobem direto para produção quando o CI passa;
  ele pede para refazer ou voltar se não gostar.

## Emenda (23/12/2026) — telas largas e Novidades

- **Telas largas:** breakpoints `3xl` (1800 px, Full HD) e `4xl` (2400 px, QHD/ultrawide). O
  contêiner do cabeçalho e das páginas cresce de 1280 px para ~1536/1730/2300 px conforme a tela,
  as grades de capas ganham colunas (Biblioteca até 10, Zerados até 10, Continuar jogando até 6)
  e, a partir de 2400 px, a letra base sobe para 17 px.
- **Novidades (changelog):** página `/novidades` no menu "Mais", com o conteúdo num arquivo do
  repositório (`src/features/changelog/entries.ts`), sem banco. Cada PR com mudança visível
  acrescenta a linha do dia. O "visto" fica só no aparelho (localStorage), como estado de
  interface.

## Emenda (23/12/2026) — cards da Biblioteca "capa sangrando"

Entre oito formas comparadas (`docs/design/cards-biblioteca-opcoes.html`, também no artefato do
dono), ele escolheu a **H**: informações sobre a capa num degradê escuro e cantos diagonais
(20 px no superior esquerdo e inferior direito, 4 px nos outros). "+ Lista" e "•••" aparecem ao
passar o mouse (sempre visíveis no toque e com foco do teclado). Zerados e Continuar jogando
continuam como estão até o dono pedir.

## Emenda (23/12/2026, tarde) — margem proporcional, Início compacto e prateleira

- **Margem:** 4% de cada lado a partir de 1024 px (conteúdo em 92% da largura), em qualquer
  resolução; abaixo disso, 16–24 px. Sai o aumento de letra em telas grandes. As grades de capas
  usam `auto-fill` com largura mínima, então o número de colunas acompanha a tela.
- **Início:** cartões de número menores com mini gráfico (zerados por mês, tempo por dia, anel de
  status, capa da missão) e o "Destaque do dia" (`domain/home/highlight.ts`: oferta da wishlist,
  desejo, sugestão da fila ou recorde; muda por dia; "Sortear outro"). Ações rápidas abrem
  janelas: o mesmo fluxo de Adicionar jogo (`AddGameFlow`), o assistente de importação e
  "Escolher o próximo da fila" com busca e sorteador.
- **Zerados:** cards de topo arredondado sobre uma prateleira (`ShelfItem`/`ShelfBar`) com fita de
  LED âmbar e luz caindo na fileira de baixo; no Início, uma prateleira só sob a fileira.

## Emenda (23/12/2026, noite) — margem 8%, menu adaptável, prateleira por fileira e perfil

- Margem lateral de 8% (conteúdo em 84%) a partir de 1024 px.
- Menu do topo mede o espaço (cópia invisível dos itens + ResizeObserver): todas as áreas cabem →
  sem "Mais"; senão as últimas vão para o "Mais". Sem medida (testes), fica 5 + "Mais".
- Zerados: `ShelfGrid` mede as fileiras e desenha uma prateleira inteira por fileira; a luz do LED
  é um cone em degradê radial com queda suave (`ShelfLight`). Títulos com duas linhas reservadas.
- Mapa de atividade com `ActivityInsightsPanel` ao lado (`domain/stats/activity-insights.ts`,
  derivado dos dias já devolvidos). Perfil em duas colunas a partir de 1280 px.

## Emenda (23/12/2026) — auditoria das telas renderizadas

- **Celular:** grades com largura mínima usam `minmax(min(100%, N), 1fr)`; o topo mostra só o
  emblema abaixo de 640 px; os números do Início ficam em duas colunas; a arte da Missão atual
  ocupa o topo do cartão e some em degradê.
- **Ultrawide (a partir de 2400 px):** Missão atual e Continuar jogando lado a lado; Atividade e
  Ações rápidas na linha de baixo; o mapa de atividade aumenta a célula até ocupar a largura.
- **Início:** saem os links repetidos do cabeçalho; até 1024 px fica um botão "Adicionar jogo", que
  abre a janela.
- **Movimento:** utilitários `fade-in` e `pop-in` (`@starting-style`) em janelas e menus; botões
  encolhem de leve ao pressionar.
- Conferência com dados de teste em 8 larguras (320 a 3440 px), sem rolagem lateral.

## Emenda (24/12/2026) — Início mais baixo, resumo do ano e Salão em 3D

- **Início:** Missão atual e Continuar jogando dividem a linha a partir de 1024 px (antes, 2400).
  No mapa compacto o dia é um retângulo de até 18 px de altura; com o painel ao lado, a frase de
  resumo sai (repetia os números) e nota e tabela dividem uma linha (`ChartFigure dense`). Ações
  rápidas viram seis atalhos em grade, com a mesma altura da Atividade.
- **Resumo do ano:** números, frases e jogos em lista (capa de 48 px e barra de horas), gráficos em
  três colunas e o mapa compacto.
- **Salão:** herói sem foto recebe um de oito bonecos 3D (`features/companions/figures.ts`), sem
  moldura. A escolha é derivada (ordem do cadastro, ou o nome quando lembra um boneco); nada é
  gravado no banco. Com foto, a foto continua valendo.
- **Banner da amizade:** uma cena por nível de parceria (ADR-080), que substitui os degradês.
- **Artes:** próprias, modeladas em código em `scripts/arte/` e renderizadas com o Blender
  (`pip install bpy`, só na máquina de quem gera; não é dependência do app). Saem em WebP.

## Emenda (24/12/2026, tarde) — telas do dia a dia, navegação do celular e telas vazias

Pedido do dono: "atualmente eu quero mexer em tudo o que for relacionado ao design". Cores, fontes,
logo e artes já criadas não mudam.

- **Navegação abaixo de 1024 px:** barra fixa embaixo (`MobileDock`), com quatro áreas e "Mais" (as
  outras áreas e Sair). Só um dos menus existe por vez (`useIsDesktop`). A altura da barra vira a
  variável `--dock`; tudo o que fica preso embaixo (sessão em andamento, avisos, seleção) sobe com ela.
- **Biblioteca:** uma busca só. Ela substitui o bloco "Tenho esse jogo?" (11C) e mantém a função:
  o cartão mostra as lojas, "Você não tem…" oferece adicionar ou pôr na wishlist, e avisa quando o
  jogo existe mas outro filtro o esconde. Filtros recolhidos (`FilterToggle`) com os ativos em
  etiquetas removíveis. "Iniciar sessão" fica sempre à vista só nos jogos em andamento.
- **Página do jogo:** painéis do mesmo desenho, em 1, 2 ou 3 colunas. Review, notas, progresso e
  detalhes são lidos como conteúdo e viram campo ao editar.
- **Cabeçalho único** (`PageHeader`), sem etiqueta acima do título.
- **Telas vazias com arte 3D própria** (`EmptyState art`, `src/shared/arte`), gerada por
  `scripts/arte/vazios.py` com as peças do Salão dos Heróis.
- **Franquias** com as capas como capa do cartão; **emblema de nível** (`LevelEmblem`) no perfil e em
  Seu progresso; **Novidades** agrupadas por tipo; **Panorama** sem espaço sobrando.

Sem mudança de banco, permissões ou contratos.
