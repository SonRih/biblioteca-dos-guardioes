# Relatório — Fase 9 (Social)

Data: 2026-12-15. ADRs: 055, 056, 057 (e emenda da ADR-014).

## O que entrou

- **9A — amizades** (PR #44): `friendships` por RPC, recusa e bloqueio silenciosos, limite diário, `are_friends` real, observações da conclusão privadas (`completion_notes`), matriz pgTAP de visibilidade, tela Amigos, perfil público com Biblioteca e "Ver tudo", Início unificado e vitrine só com o maior tier.
- **9B — participantes cadastrados** (PR #45): `USER` só amigo, marcação pendente, aceite/recusa pelo amigo (nada é copiado; "Registrar minha própria conclusão" abre o formulário preenchido), só aceitos aparecem para terceiros, desfazer amizade ou bloquear vira `GUEST` com o nome da época.
- **9C — feed** (`feat/feed`): atividades por triggers (idempotentes, só fonte manual e fato recente), visibilidade calculada na leitura pela RLS, `feed_preferences`, etapa de feed no onboarding, aviso único no Início e seção em Configurações, tela Feed (filtros, paginação por cursor), reações e comentários com limite e bloqueio, contador de novidades no menu.

## Decisões técnicas (dentro do escopo autorizado)

- Visibilidade da atividade **não é copiada** (ADR-057 §4): reclassificar é automático. Desvio do doc 04: sem `visibility`/`deleted_at` em `activities` e sem `deleted_at`/`edited_at` em `comments`.
- Antienchente: conclusões e conquistas com data só geram atividade nos últimos 30 dias.
- Desligar um tipo esconde também as atividades já existentes.
- Recusa de participação é visível ao dono (diferente do pedido de amizade). Ver ADR-014, emenda 9B.

## Migrations

`20261029090000_amizades.sql`, `20261030090000_participantes_amigos.sql`, `20261031090000_feed.sql`. Variáveis de ambiente: nenhuma nova.

## Testes

- pgTAP: 1171 (novos: 250–252 da 9A, 260 da 9B, 270 da 9C; 002 e 160 atualizados).
- Vitest: 487 (amigos, convites, participantes, feed, onboarding).
- Playwright (`e2e/social.spec.ts`, desktop e mobile): A pede amizade e B aceita → A conclui com B marcado → B confirma e registra a própria conclusão → atividade no feed de B, que reage e comenta → A rebaixa para "Só eu" e a atividade some → A bloqueia B.

## Prints

Em `docs/relatorios/img/` (desktop e mobile; usuários de teste fictícios). Os prints com o demo do dono e uma amiga de exemplo estão em `FASE-9.1.md` e substituem estes como referência visual: `social-amigos`, `social-perfil-adicionar-amigo`, `social-feed`, `social-feed-dono`, `social-onboarding-feed`, `social-conclusao-amigo-marcado`, `social-inicio-unificado`.

## Riscos e pendências

- Primeiro deploy com as três migrations da fase (dono).
- Custo de `activity_visible` no feed com muitos amigos: medir antes de abrir a mais usuários.
- "Com quem mais zerou" conta só nomes (`GUEST`), não amigos confirmados.
- Participantes confirmados ainda não aparecem na tela do perfil público de terceiros (a RPC `completion_confirmed_participants` e a regra já existem e são testadas).
- Atividade de `LEVEL_UP` coberta pelo motor real nos testes de integração/e2e; sem asserção pgTAP dedicada.
- Prints com o demo fiel ao dono não foram refeitos.
