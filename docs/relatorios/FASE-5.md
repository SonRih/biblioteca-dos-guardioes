# Relatório — Fase 5: Jornada

> Concluída em 2026-10-15. Escopo: `docs/PROMPT-FASE-5.md`. Decisões: ADR-042. Nada foi feito no Supabase em nuvem nem na Vercel: as duas migrations da fase entram no primeiro deploy, que é do dono (`docs/19-DEPLOY.md`).

## Entregas

| Etapa | PR | CI |
|---|---|---|
| 5A — sessões e conclusões | [#23](https://github.com/SonRih/biblioteca-dos-guardioes/pull/23) | verde (4 jobs, E2E incluído) |
| 5B — momentos, capturas e conquistas | [#24](https://github.com/SonRih/biblioteca-dos-guardioes/pull/24) | verde (4 jobs, E2E incluído) |
| 5C — Hall da Fama básico | [#25](https://github.com/SonRih/biblioteca-dos-guardioes/pull/25) | verde (4 jobs, E2E incluído) |

## Telas

Prints com a jornada do demo (`pnpm seed:demo`), gerados com `E2E_SCREENSHOTS=1 DEMO_PRINTS=1 pnpm exec playwright test e2e/prints.spec.ts -g "Fase 5"`, em desktop (1280 px) e mobile (Pixel 7). As capturas do demo são imagens geradas pelo próprio script, sem material de terceiros.

| Tela | Desktop | Mobile |
|---|---|---|
| Início com "Últimos zerados" | ![Início](img/50-inicio-ultimos-zerados-desktop.png) | ![Início](img/50-inicio-ultimos-zerados-mobile.png) |
| Registrar sessão (pela Missão atual) | ![Sessão](img/51-registrar-sessao-desktop.png) | ![Sessão](img/51-registrar-sessao-mobile.png) |
| Jornada (Alan Wake): linha do tempo com datas parciais | ![Jornada](img/52-jornada-desktop.png) | ![Jornada](img/52-jornada-mobile.png) |
| Conclusões: "1ª conclusão" e "2ª — replay" em co-op | ![Conclusões](img/53-conclusoes-desktop.png) | ![Conclusões](img/53-conclusoes-mobile.png) |
| Capturas: galeria | ![Galeria](img/54-capturas-galeria-desktop.png) | ![Galeria](img/54-capturas-galeria-mobile.png) |
| Capturas: visualização ampliada | ![Ampliada](img/55-capturas-ampliada-desktop.png) | ![Ampliada](img/55-capturas-ampliada-mobile.png) |
| Conquistas manuais | ![Conquistas](img/56-conquistas-desktop.png) | ![Conquistas](img/56-conquistas-mobile.png) |
| Hall da Fama (por ano, "Sem data" no fim) | ![Hall](img/57-hall-da-fama-desktop.png) | ![Hall](img/57-hall-da-fama-mobile.png) |
| Marcos de jogo contínuo (Counter-Strike 2) | ![Marcos](img/58-marcos-jogo-continuo-desktop.png) | ![Marcos](img/58-marcos-jogo-continuo-mobile.png) |

## O que entrou

### 5A — Sessões e conclusões
- **`save_completion`** (migration `20261017090000_jornada_conclusoes`): cria ou edita a conclusão e os **participantes por nome** numa transação. Os nomes são privados ao dono, aparados e sem repetição, no máximo 20. Ao criar, pode marcar Concluído com o evento datado pela conclusão; também registra conclusões antigas sem mudar o status.
- **Registrar sessão** no card da Missão atual e na página do jogo. O dia padrão é hoje no fuso do usuário; a duração vai de 1 min a 24 h, com mensagens claras.
- **Aba Jornada:** sessões, mudanças de status, conclusões e momentos pela data do fato. Datas parciais levam selo ("só o mês", "só o ano") e há um grupo "Sem data". A mudança para Concluído que acompanha uma conclusão não aparece repetida.
- **Aba Conclusões:**
  - ordinal derivado e mais campos: tipo, modo, plataforma, duração, nota, observações, "com quem?";
  - criar, editar e apagar (lixeira com Desfazer);
  - apagar a única conclusão de um jogo Concluído pede o novo status.
- **Replay:** "Rejogar" leva a Jogando, e o "Rejogando" é derivado. A nova conclusão não toca nas anteriores.
- **Pendências herdadas resolvidas:**
  - data do fato com precisão (dia, mês, ano, "não lembro") nas ações de status e ao concluir;
  - `progress_percent` discreto na página do jogo, que nunca muda o status.

### 5B — Momentos, capturas e conquistas
- Migration `20261018090000_jornada_momentos_capturas`.
- **Momentos e marcos:**
  - data parcial e vínculo opcional a uma conclusão do mesmo jogo (garantido por trigger);
  - marcos destacados na linha do tempo e sugeridos em jogos contínuos.
- **Capturas** ([ADR-042](../adr/ADR-042-miniaturas-de-capturas-no-cliente.md)):
  - validação de tipo e tamanho;
  - toda imagem é recodificada no navegador (até 2560 px), o que **remove EXIF e localização** antes do envio;
  - miniatura WebP gerada no cliente, porque a transformação do Storage está desligada no local e depende do plano no hospedado;
  - envio na ordem original → miniatura → linha, com limpeza dos arquivos se a linha falhar;
  - legenda, data parcial, vínculo a momento ou conclusão e visibilidade (padrão do usuário).
- **Galeria ampliada acessível:** diálogo modal, setas trocam de imagem, Esc fecha e o foco volta à miniatura.
- **Storage:**
  - a miniatura segue a visibilidade da captura;
  - a remoção de órfãos não alcança arquivos de captura existente;
  - o expurgo inclui a miniatura.
- **Conquistas manuais:** nome, descrição, data parcial e ícone opcional por URL `https://` (CHECK no banco e Zod), com contagem.
- Tudo com UUID v7 do cliente e atualização otimista com rollback.

### 5C — Hall da Fama básico
- **Hall da Fama** (`/hall-da-fama`): jogos com conclusões, pela conclusão mais recente, agrupados por ano, com "Sem data" no fim.
- **Cards** com:
  - capa grande e "Zerado N×";
  - primeira e última data, respeitando a precisão;
  - tempo e modo da última conclusão;
  - nota e captura de destaque.
- **Filtros** por ano, plataforma e modo, guardados na URL.
- **Início:** "Últimos zerados" (4 cards) no lugar de "Sua crônica". A crônica completa continua na Fase 6.
- **Seed demo** (só local): conclusões com precisões diferentes, Alan Wake 2× (replay co-op com o Bruno), sessões recentes em The Division 2 e SOS OPS!, momentos e marcos (inclusive CS2), conquistas e capturas geradas pelo script.

## Testes

| Suite | Total | Novos nesta fase |
|---|---|---|
| pgTAP | 695 | `160_jornada_conclusoes` (grants, anônimo, A×B, replay, idempotência, participantes, data do fato), `170_jornada_momentos_capturas` (vínculos, CHECK do ícone, miniaturas no Storage, A×B, anônimo, expurgo) |
| Vitest | 345 | datas parciais e fuso; ordinal; linha do tempo; limites de sessão; conclusões e última com novo status; replay; participantes; momentos; captura (tipo, tamanho, preparo, galeria); conquistas; Hall (por ano, "Sem data", filtros) |
| Playwright | 7 testes × desktop e mobile (2 novos) | sessão pela Missão atual → Jornada; conclusão com data parcial → replay → "Zerado 2×" no Hall; captura enviada → galeria → ampliada → Esc |

## Decisões

- **ADR-042:** compressão e miniaturas de capturas geradas no cliente, com recodificação sempre feita (sem EXIF).
- `vite.config.ts`: `testTimeout` de 15 s, porque testes de app inteira carregam páginas lazy a frio e o primeiro teste de cada arquivo passava de 5 s com os arquivos em paralelo.

## Pendências e riscos

- **Dono:**
  - primeiro deploy (migrations `20261017090000` e `20261018090000`);
  - conferir os prints;
  - pendências herdadas: segredos, Google, SMTP e a revisão jurídica.
- **Técnicas:**
  - a remoção de EXIF vale para o cliente oficial; um cliente que chame o Storage direto pode enviar metadados para a própria pasta. Remoção no servidor fica para quando houver processamento de mídia (doc 05);
  - as URLs assinadas das capturas valem 1 h, e o Hall renova a cada 10 min de uso;
  - o Hall lê até 5000 conclusões e 2000 capturas por consulta, folgado para bibliotecas pessoais. Paginar ou levar para RPC na Fase 6, junto com as estatísticas;
  - participantes cadastrados (amigos com aceite) chegam na Fase Social.
- **Prints:** exigem `pnpm seed:demo` e não rodam no CI.
