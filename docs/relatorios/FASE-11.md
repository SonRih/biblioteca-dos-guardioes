# Relatório da Fase 11 — Uso diário

Data: 2026-12-16. Três etapas, um PR cada: #59 (11A), #60 (11B) e #61 (11C). CI verde e merge squash em todas.

## 11A — Menu enxuto e "Zerados"
- Menu principal: Início, Biblioteca, Zerados, Estatísticas, Wishlist. O resto (Coleções, Amigos, Feed, Perfil, Configurações) fica no "Mais" e no avatar, com os contadores de pendências e novidades.
- "Hall da Fama" virou **Zerados** na interface; rota `/zerados`, com a antiga redirecionando. Nomes internos de código mantidos.
- Texto das Coleções explica que são listas manuais; agrupar por franquia (IGDB) ficou como ideia futura no roadmap.

## 11B — Sessões com pausa (ADR-060, emenda da ADR-052)
- Estados `RUNNING`/`PAUSED` no servidor; RPCs `pause_session`, `resume_session` (idempotentes) e `stop_session` com ajuste opcional ("parei às"), validado entre o último retomar e agora.
- Duração = soma dos trechos em `RUNNING`, calculada no servidor. XP só ao encerrar, pela regra existente.
- Lembrete "Ainda jogando X?" após 3 h em `RUNNING` (configurável em Configurações); teto de 12 h mantido.
- Botões Pausar/Retomar/Encerrar no Início, no widget e na página do jogo; widget mostra "Pausada".
- Migration `20261105090000_sessao_pausa.sql`. pgTAP `231`, Vitest e E2E `sessao-pausa.spec.ts`.

## 11C — Tempo real e "onde está meu jogo"
- Rótulos "Tempo real" (soma das sessões) e "Tempo do save (declarado por você)", com uma linha explicando a diferença. Nenhum cálculo de estatística mudou.
- "Tenho esse jogo?" no topo da Biblioteca: mostra as lojas/plataformas de cada resultado; sem resultado, "Você não tem" com atalhos para adicionar ou pôr na wishlist (o atalho já leva o título).
- Filtro por plataforma/loja com a contagem de jogos por loja.
- Aviso de repetido: na wishlist ("Você já tem este jogo na Steam.", com "Adicionar mesmo assim") e ao registrar compra na plataforma em que o jogo já está ("Registrar mesmo assim"). Comprar em outra loja segue livre e não duplica o jogo.
- Sem migration. Vitest (domínio, Biblioteca, wishlist, compras) e passos novos em `e2e/wishlist.spec.ts`.

## Prints (demo, desktop e mobile, em `docs/relatorios/img/`)
`110-menu-mais`, `111-zerados`, `112-sessao-pausada`, `113-lembrete`, `114-parei-as`, `115-tenho-esse-jogo`, `116-aviso-repetido`. Gerados por `e2e/prints.spec.ts` ("prints da Fase 11"), só local com `pnpm seed:demo`.
O print do Início (112) mostra o cartão de primeira vez do feed, porque o demo foi recriado antes dos prints.

## Migrations para o `db push` (dono)
Pendentes na nuvem, em ordem:
1. `20261104090000_sync_offline.sql` (Fase 10, se ainda não aplicada)
2. `20261105090000_sessao_pausa.sql` (11B)

## Validação
- CI de #59, #60 e #61: lint, typecheck, Vitest, pgTAP, Edge Functions e E2E, gitleaks — tudo verde.
- Localmente, `pnpm db:test` falhou em `210`, `250` e `270` por dados residuais do banco local (testes de sessão `231` passaram); o CI, com banco limpo, passou. O passo de IGDB do `wishlist.spec.ts` não roda no meu ambiente local; rodou no CI.

## Pendências e riscos
- Não há vínculo jogo-base/edição no schema: o aviso de repetido cobre o mesmo jogo do catálogo, sem inferir edições.
- O filtro por loja usa as plataformas do jogo; compras em outra plataforma não as adicionam automaticamente ao jogo.
- Docs a revisar pelo dono: 17 §0 e 06 (sessões com pausa) se quiser refletir o ADR-060 lá.
