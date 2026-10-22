# Relatório — Fase 7: Coleção

> Concluída em 2026-10-22. Escopo: `docs/PROMPT-FASE-7.md`. Decisões: ADR-047 (listas), ADR-048 (wishlist) e ADR-049 (Hall completo), sobre a ADR-034. Nada foi feito no Supabase em nuvem nem na Vercel. As três migrations da fase entram no primeiro deploy, que é do dono (`docs/19-DEPLOY.md`).

## Entregas

| Etapa | PR | CI |
|---|---|---|
| 7A — listas pessoais e ajustes da revisão da Fase 6 | [#32](https://github.com/SonRih/biblioteca-dos-guardioes/pull/32) | verde (o revisor reexecutou uma falha instável no `supabase db start` da main) |
| 7B — wishlist com preços manuais | [#33](https://github.com/SonRih/biblioteca-dos-guardioes/pull/33) | verde (4 jobs, E2E incluído) |
| 7C — Hall da Fama completo | [#34](https://github.com/SonRih/biblioteca-dos-guardioes/pull/34) | verde (4 jobs, E2E incluído) |

## Telas

Prints feitos com o demo (`pnpm seed:demo`) por `E2E_SCREENSHOTS=1 DEMO_PRINTS=1 pnpm exec playwright test e2e/prints.spec.ts -g "Fase 7"`, em desktop (1280 px) e mobile (Pixel 7).

| Tela | Desktop | Mobile |
|---|---|---|
| Coleções: lista | ![Coleções](img/70-colecoes-lista-desktop.png) | ![Coleções](img/70-colecoes-lista-mobile.png) |
| Coleções: detalhe | ![Lista](img/71-colecoes-detalhe-desktop.png) | ![Lista](img/71-colecoes-detalhe-mobile.png) |
| Estatísticas com eixo inteiro ("Conclusões por mês") | ![Eixo](img/72-estatisticas-eixo-inteiro-desktop.png) | ![Eixo](img/72-estatisticas-eixo-inteiro-mobile.png) |
| Wishlist: selo "Na sua faixa!" e próximos lançamentos | ![Wishlist](img/73-wishlist-desktop.png) | ![Wishlist](img/73-wishlist-mobile.png) |
| Wishlist: editar item (faixa, preços, prioridade) | ![Editar](img/74-wishlist-editar-desktop.png) | ![Editar](img/74-wishlist-editar-mobile.png) |
| Hall da Fama com a estante por ano | ![Estante](img/75-hall-estante-desktop.png) | ![Estante](img/75-hall-estante-mobile.png) |
| Hall: detalhe de um jogo com replay (Alan Wake) | ![Detalhe](img/76-hall-detalhe-replay-desktop.png) | ![Detalhe](img/76-hall-detalhe-replay-mobile.png) |
| Hall: sem agrupar, por nota, só "História principal" | ![Ordenado](img/77-hall-ordenado-por-nota-desktop.png) | ![Ordenado](img/77-hall-ordenado-por-nota-mobile.png) |
| Perfil público com o Hall (visto pelo dono) | ![Perfil](img/78-perfil-hall-desktop.png) | ![Perfil](img/78-perfil-hall-mobile.png) |

## O que entrou

### 7A — Listas pessoais (ADR-047)

- `collections` e `collection_games` com RLS, visibilidade (padrão do usuário, efetiva = a mais restritiva), ordem manual por `position`, lixeira e RPCs. pgTAP `190` cobre A×B, IDOR, anônimo e lixeira, e confirma que o status do jogo não muda (ADR-012).
- Telas Coleções e detalhe: criar, renomear, descrever, capa (colagem automática ou escolhida), reordenar arrastando ou pelo teclado, remover. Ação rápida no card da biblioteca, "Nas suas listas" na página do jogo, filtro "Lista" na Biblioteca e sugestões de nomes ("No radar", "Dando uma pausa", "Me salve", "Jogos para jogar com a squad", "Meu 2026") que só são criadas se o usuário escolher.
- Ajustes da revisão da Fase 6:
  - o demo voltou à verdade do dono (doc 15/17), e o volume de estatística ficou no `stats:load`;
  - contagens usam só ticks inteiros;
  - o vendor ganhou pedaços próprios e o aviso de 500 kB sumiu (index ≈ 165 kB).

### 7B — Wishlist com preços manuais (ADR-034, ADR-048)

- `wishlist_items`: menor preço histórico (valor, data, loja), faixa aceita (mínimo e máximo), preço atual opcional com data de verificação, BRL padrão, prioridade, plataforma desejada e nota. "Comprei" é idempotente e leva o jogo para a biblioteca. Lixeira e RLS: pgTAP `191`.
- Adição pela busca (catálogo e IGDB, `GameSearchPanel` reaproveitado) e pela página do jogo. Cards com o selo **"Na sua faixa!"**, ordenação por prioridade, por "mais perto da faixa" e por lançamento, e seção "Próximos lançamentos".
- `wishlist_visibility` (padrão PRIVATE) e a seção no perfil público, só com os jogos e sem preços. Integração de preços só na Fase 11, e nada de raspagem.

### 7C — Hall da Fama completo (ADR-049)

- **Detalhe** `/hall-da-fama/:userGameId`: linha do tempo das conclusões (1ª e replays) com tipo, modo, duração, nota, plataforma, com quem, notas, e os momentos e capturas ligados a cada conclusão. Para editar, o usuário segue para a página do jogo.
- **Ordenações e agrupamento** na URL: mais recentes, maior nota, mais tempo (soma das durações das conclusões), mais replays. Agrupar por ano ou não agrupar. Novo filtro **Tipo** (história, história + extras, 100%, desafio, outro). "Limpar filtros" mantém a ordem e o agrupamento.
- **Estante por ano** com zerados, replays e co-op do ano. Os contadores vêm de `stats_completions('year')`, cuja série ganhou `coop` (migration aditiva `20261026090000_hall_estante.sql`), e o cliente não conta as conclusões. Escolher um ano filtra o Hall.
- **Hall no perfil público**: lê as conclusões que a RLS libera para quem olha (conclusão ∧ jogo ∧ biblioteca, sem a lixeira). O Hall pede só data, tipo e modo. Nota, tempo e notas não são exibidos no perfil, mas são visíveis pela API para quem pode ler a conclusão (doc 04); participantes e capturas seguem as próprias regras. Sem nada visível, a seção não aparece.
- Cards do Hall e "Últimos zerados" do Início levam ao detalhe.

## Testes

| Tipo | Resultado | Novidades da fase |
|---|---|---|
| pgTAP | 30 arquivos, 813 testes, verde | `190_colecoes`, `191_wishlist`, `192_hall` (série anual com co-op, B e anônimo só com conclusões PUBLIC, biblioteca privada esconde tudo, lixeira, B sem a estante de A). Teste dourado `180` atualizado para `coop` |
| Vitest | 41 arquivos, 412 testes, verde | listas (criar, reordenar por teclado, sugestões), wishlist (faixa, selo, conversão), Hall (domínio: tipo, ordenações, agrupamento, linha do tempo, estante; app: detalhe, ordenações, estante, jogo fora do Hall; perfil público por visitante), eixos inteiros |
| Playwright | desktop e mobile | lista "No radar" → jogo → filtro na Biblioteca; wishlist pelo IGDB → faixa → selo → "Comprei"; jornada → replay → "Zerado 2×" → **detalhe com a linha do tempo** |

## Migrations

- `20261024090000_colecoes.sql` (7A)
- `20261025090000_wishlist.sql` (7B)
- `20261026090000_hall_estante.sql` (7C: `create or replace` aditivo de `stats_completions`)

Nenhuma variável de ambiente nova.

## Riscos e pendências

- **Primeiro deploy** com as três migrations da fase, mais as das fases anteriores (dono).
- O Hall do dono ainda lê até 5000 conclusões no adaptador (ADR-043 §10, ADR-049 §4). A estante já sai do banco, e paginar fica para quando as medições pedirem.
- O Hall público mostra até 12 jogos. "Ver tudo" no perfil fica para a Fase 9 (Social), junto com a seção Biblioteca.
- Amigos veem, no perfil, o recorte FRIENDS que a RLS já libera. As amizades entram na Fase 9.
- Pendências que vêm de antes: remoção de EXIF no servidor, data declarada na inclusão na biblioteca e compartilhamento do resumo do ano.
