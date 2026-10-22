# Relatório — Fase 8: Gamificação

> Concluída em 2026-10-22. Escopo: `docs/PROMPT-FASE-8.md`. Decisões: ADR-050 (XP, compensação e curva), ADR-051 (medalhas) e ADR-054 (recompensas e vitrine), sobre a ADR-028. Nada foi feito no Supabase em nuvem nem na Vercel. As três migrations da fase entram no primeiro deploy, que é do dono (`docs/19-DEPLOY.md`).

## Entregas

| Etapa | PR | CI |
|---|---|---|
| 8A — XP e níveis, e ajustes da revisão da Fase 7 | [#37](https://github.com/SonRih/biblioteca-dos-guardioes/pull/37) | verde (4 jobs, E2E incluído; um erro de lint no teste novo corrigido no mesmo PR) |
| 8B — medalhas da plataforma | [#38](https://github.com/SonRih/biblioteca-dos-guardioes/pull/38) | verde (4 jobs, E2E incluído) |
| 8C — recompensas e vitrine, e este relatório | [#39](https://github.com/SonRih/biblioteca-dos-guardioes/pull/39) | verde (4 jobs, E2E incluído) |

## Telas

Prints feitos com o demo (`pnpm seed:demo`) por `E2E_SCREENSHOTS=1 DEMO_PRINTS=1 pnpm exec playwright test e2e/prints.spec.ts -g "Fase 8"`, em desktop (1280 px) e mobile (Pixel 7).

- O XP e as medalhas do demo vêm da jornada registrada (triggers e `rebuild_xp`), sem nada inventado.
- Título, borda e vitrine são escolhas feitas pela tela no próprio print.
- Para o print do visitante, o perfil e as Medalhas do demo ficaram públicos neste ambiente local.

| Tela | Desktop | Mobile |
|---|---|---|
| Seu progresso: nível, barra e histórico de XP | ![Progresso](img/79-seu-progresso-desktop.png) | ![Progresso](img/79-seu-progresso-mobile.png) |
| Medalhas: obtidas, por obter, próximo tier | ![Medalhas](img/80-medalhas-desktop.png) | ![Medalhas](img/80-medalhas-mobile.png) |
| Perfil com título, borda e vitrine | ![Perfil](img/81-perfil-recompensas-desktop.png) | ![Perfil](img/81-perfil-recompensas-mobile.png) |
| Perfil público visto por um visitante sem conta | ![Público](img/82-perfil-publico-anonimo-desktop.png) | ![Público](img/82-perfil-publico-anonimo-mobile.png) |

## O que entrou

### Ajustes da revisão da Fase 7 (na 8A)

- Datas reais (2026-10-22) no relatório, no roadmap e nas ADRs das Fases 6 e 7. As migrations antigas não foram renomeadas.
- `scripts/check-migration-order.mjs`, com um passo no job App: o CI falha se uma migration nova ordenar antes da última da `main`, ou se uma existente for removida ou renomeada.
- O formulário de conclusão explica que nota, duração e observações aparecem para quem pode ver a conclusão, com a visibilidade efetiva atual. FASE-7 e ADR-049 corrigidos. A pendência de mover essas colunas para uma tabela privada ficou registrada na Fase 9 do roadmap.
- Estante do Hall: "2 conclusões · 1 replay · 1 em co-op".

### 8A — XP e níveis (ADR-050)

- **Ledger:** `xp_rules`, `levels`, `xp_events` [E], `user_levels` (cache) e `user_level_ups` [E], com a primeira vez em cada nível para a atividade futura e as recompensas.
- **Crédito:** `private.grant_xp` é a única porta, chamada por triggers `AFTER INSERT` nas fontes, na mesma transação e por qualquer caminho.
  - Só `origin = MANUAL` credita; importação, edição, fusão e "Comprei" não rendem XP extra.
  - O teto diário conta pela data local de registro.
- **Lixeira:** mandar uma fonte para a lixeira grava uma compensação, e restaurar grava uma restauração (`voids_event_id`). O líquido de uma fonte é sempre 0 ou o valor da regra, e o expurgo não mexe no ledger.
- **Histórico existente:** `private.rebuild_xp` rodou na migration para todos os usuários e prova que o cache é reconstruível.
- **Tela:** nível e barra no cabeçalho e no perfil; `/progresso` com o motivo legível de cada evento, inclusive as compensações; aviso discreto ao subir de nível. Sem moeda, loja, ranking ou sequência.

### 8B — Medalhas da plataforma (ADR-051)

- **Catálogo:** nove medalhas em bronze, prata e ouro: Zerador, De novo!, Squad, Explorador, Multiplataforma, Cronista, Fotógrafo, Curador e Guardião da biblioteca. O Anfitrião está definido e fica inativo até a Fase 9.
- **Avaliação:**
  - avaliadores SQL por `criteria_key` sobre as bases das estatísticas (ADR-031);
  - triggers por comando, uma avaliação por usuário a cada escrita;
  - a migration avaliou todos os usuários;
  - `evidence` guarda o valor, o limiar e quanto veio de importação;
  - o desbloqueio nunca é revogado.
- **Tela:** `/medalhas` com as obtidas e as por obter, o tier atual, o próximo e "7 de 10". Ícones SVG próprios. Fica separada das conquistas do jogo.

### 8C — Recompensas e vitrine (ADR-054)

- **Catálogo:** 22 recompensas próprias, títulos e bordas em CSS, desbloqueadas por nível ou por tier e nunca revogadas.
- **Equipar e vitrine:** `equip_reward` e `set_showcase` (até 6 medalhas) validam no banco, e `profiles.equipped_*` não tem grant ao cliente.
- **Visibilidade:**
  - medalhas e vitrine seguem `achievements_visibility` (padrão PRIVATE; o anônimo só vê com PUBLIC);
  - `evidence` não é lida pela API, porque o valor exato poderia contar itens privados;
  - título e borda são do cartão do perfil.
- **Tela:** borda no avatar (cabeçalho, perfil e perfil público), título sob o nome e "Vitrine" no perfil público.
- **Feed:** não foi criado. Nível, medalha e recompensa já têm data e fonte para virar atividade na Fase 9 (ADR-035).

## Curva de níveis

`xp_required(L) = 10 × (L² − 1)`, de 1 a 100. Cada nível pede 20 XP a mais que o anterior.

| Nível | XP total | Para o próximo |
|---|---|---|
| 2 | 30 | 50 |
| 5 | 240 | 110 |
| 10 | 990 | 210 |
| 20 | 3 990 | 410 |
| 30 | 8 990 | 610 |
| 50 | 24 990 | 1 010 |
| 100 | 99 990 | — |

Simulação no Supabase local (ADR-050 §8):

| Cenário | XP | Nível |
|---|---|---|
| Demo, tudo cadastrado num dia (17 jogos, 5 conclusões, 6 momentos, 5 capturas, 3 listas) | 1 045 | **10** |
| Demo, registrado ao jogar (312 dias com atividade) | 5 755 | 24 |
| Carga, tudo num dia (400 jogos, 8 000 sessões, 600 conclusões) | 1 185 | 10 |
| Carga, registrada ao jogar (~10 anos) | 139 320 | 100 |

Quem traz a biblioteca do demo chega ao nível 10 no primeiro dia. O lançamento em massa não compra nível.

## Testes

| Tipo | Resultado | Novidades da fase |
|---|---|---|
| pgTAP | 33 arquivos, 909 testes, verde | `200_xp` (47), `210_medalhas` (22) e `220_recompensas` (27): inserção direta falha (cliente e anônimo), fonte repetida não duplica, teto pela data de registro com 100 conclusões retroativas, importação e edição sem XP, lixeira → restaurar sem passar do valor, `rebuild_xp` reproduz `user_levels`, avaliação idempotente com `evidence` de importação, `equip_reward` recusa o não desbloqueado e o de outro usuário, A×B e anônimo com PRIVATE/FRIENDS/PUBLIC. Grants (`002`), cartão (`020`) e registro de dados pessoais atualizados |
| Checagem de ordem das migrations | verde | `scripts/check-migration-order.mjs` no job App |
| Vitest | 44 arquivos, 426 testes, verde | barra de XP, histórico com compensação, aviso de subida, medalhas com progresso, equipar título e borda, vitrine, perfil público com e sem a seção, rótulo da estante, aviso da conclusão |
| Playwright | desktop e mobile, verde | conclusão → XP no histórico → nível 4; medalha → equipar título e borda → perfil; visitante sem a vitrine com Medalhas "Só eu" e com ela em "Público" |

Localmente, os seis testes E2E que dependem do IGDB simulado (biblioteca, catálogo e wishlist) falharam porque a Edge Function não sobe nesta máquina; no CI eles passam.

## Migrations

- `20261027090000_xp.sql` (8A, com o `rebuild_xp` inicial)
- `20261027120000_medalhas.sql` (8B, com a avaliação inicial)
- `20261027150000_recompensas.sql` (8C, com o desbloqueio inicial)

As três têm carimbo maior que o da última da Fase 7 (`20261026090000`), e a checagem do CI vale para elas. Nenhuma variável de ambiente nova.

## Riscos e pendências

- **Primeiro deploy** com as três migrations da fase, mais as anteriores (dono). O `rebuild_xp` e as avaliações rodam na migration, uma vez.
- **Limite conhecido do `rebuild_xp`** (ADR-050 §6): uma sessão editada de menos para mais de 15 min, eventos movidos por fusão e tetos contados em outro fuso podem dar um resultado um pouco diferente do ao vivo. O `rebuild` só roda por migration ou pela service role.
- Com uma década de jogo pesado se chega ao nível 100. Níveis acima disso, se pedidos, vêm por migration.
- **Pendência da Fase 9:** a medalha Anfitrião e a visibilidade FRIENDS (hoje ninguém é amigo); atividades a partir de `user_level_ups`, `user_platform_achievements` e `user_rewards`; e reavaliar as notas de conclusão em tabela privada antes de amigos existirem.
- Pendências que vêm de antes: remoção de EXIF no servidor, data declarada na inclusão na biblioteca e compartilhamento do resumo do ano.
