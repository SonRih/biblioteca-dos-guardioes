# 13 — Roadmap

> ADR-033: a arquitetura D1–D21 é o mapa completo, mas **cada fase constrói só o necessário** e entrega uma fatia funcional ponta a ponta, testada, antes da próxima. Tabelas entram por migrations na fase que as usa (doc 04 indica a fase de cada tabela).
>
> Nenhuma fase começa sem autorização explícita do dono do produto.

## Ações manuais antes da Fase 1 (dono do produto)

- [ ] **Rotacionar a secret key do Supabase** do projeto existente (pode ter aparecido em prints/chats).
- [ ] **Rotacionar o Client Secret do Google** OAuth (mesmo motivo).
- [ ] Atualizar o nome do app na tela de consentimento do Google para "Biblioteca dos Guardiões".

## Fase 0 — Fundação ✅ concluída (2026-10-10, CI verde)

Git (repositório privado `biblioteca-dos-guardioes`), pnpm via corepack, Vite + React + TS strict + Tailwind v4, ESLint + Prettier + lint de fronteiras, Vitest, GitHub Actions, Docker Desktop (WSL2) + Supabase CLI com stack local.

**Pronto quando:** CI verde com lint, typecheck, teste de exemplo e `supabase start` local funcionando.

**Resultado:**
- Lint, typecheck, Vitest, build e `supabase test db` verdes localmente; `supabase start` funcionando no Docker. Repositório remoto `SonRih/biblioteca-dos-guardioes` criado; primeiro run do CI (#1, commit `d048492`) **verde** em todos os jobs (segredos, app, banco).
- Versões: Node 24, pnpm 12.10.1 (corepack), Vite 8, React 19, TypeScript 6.0 (o TS 7 nativo ainda não é suportado pelo typescript-eslint), Tailwind 4.3, Vitest 5, ESLint 10, Supabase CLI 2.120.
- **Postgres local: 17.11. `uuidv7()` nativo não existe** (só no PG 18+), nem a extensão `pg_uuidv7`. Decidido no fechamento: PG 17 em todos os ambientes por enquanto; a Fase 1 cria uma função própria de UUID v7 em migration (nota na ADR-020, doc 04 §2.2).
- No pnpm 12, a restrição de scripts de instalação (ADR-022) usa `allowBuilds` em `pnpm-workspace.yaml`; `onlyBuiltDependencies` é ignorado.
- Testes pgTAP de inventário (tabela sem RLS, view sem `security_invoker`, materialized view em `public`) existem e se autoverificam com sondas.

**Fechamento (2026-10-09/10):**
- ADR-036: `src/app/composition.ts` é a única exceção da UI que pode importar `infrastructure`; o lint aplica a regra pelo caminho exato.
- CI ganhou o job `secrets` (gitleaks 8.30.1, fixado por SHA-256) varrendo todo o histórico do Git (nota na ADR-025).
- Notas registradas na ADR-022 (`allowBuilds`) e na ADR-020 / doc 04 (PG 17 e função própria de UUID v7).

## Fase 1 — Banco (núcleo + jornada) ✅ concluída (2026-10-12, CI verde)

Relatório completo: [`docs/relatorios/FASE-1.md`](relatorios/FASE-1.md).

Uma migration inicial (ou poucas) com:
- enums da Fase 1; sequência `sync_seq`; triggers de colunas padrão;
- catálogo: `platforms` (seed: Steam, Epic, GOG, PlayStation, Xbox, Nintendo, Outra), `genres` (seed baseado no IGDB), `games`, `game_external_refs`, `game_relations`, `game_genres`, `game_platforms`;
- conta: `profiles`, `user_settings`, `user_roles` + trigger de criação de perfil;
- jornada: `user_games`, `user_game_private_notes`, `user_game_platforms`, `user_game_status_events`, `game_sessions`, `playtime_snapshots`, `game_completions`, `completion_participants` (só `GUEST`), `game_moments`, `captures`, `user_game_achievements`, `game_merges`;
- funções: `can_view`, `are_friends` (retorna falso até a fase Social), `has_role`, `set_status`, `complete_game`, `merge_game`, exclusão/restauração da lixeira;
- Storage: bucket de capturas e avatares com políticas `{user_id}/…`;
- **todas as colunas exigidas pelas ADR-029 e ADR-031**;
- função própria de UUID v7 e validação de versão dos IDs recebidos (PG 17 em todos os ambientes; ADR-020).

**Testes:** pgTAP A×B em todas as tabelas, inventário de RLS/views, invariantes de status e conclusões, idempotência das RPCs.

**Resultado** (em 3 etapas, um PR cada — `docs/PROMPT-FASE-1.md`; 6 migrations, 23 tabelas, 422 testes pgTAP, CI verde nos três):
- **1A — base, catálogo e conta** ([#1](https://github.com/SonRih/biblioteca-dos-guardioes/pull/1)): extensões, schema `private` (ADR-038), enums, UUID v7 próprio + validação, `sync_seq` e triggers [S]/[E]; catálogo com seed (7 plataformas, 23 gêneros do IGDB); `profiles` + `profile_bios` (ADR-037), `user_settings`, `user_roles`, trigger de cadastro; `has_role`, `can_view`, `are_friends`, `profile_visibility`; RLS e grants por coluna. Tipos gerados em `src/infrastructure/supabase/database.types.ts` (`pnpm db:types`; o CI verifica se estão atualizados).
- **1B — biblioteca e jornada** ([#2](https://github.com/SonRih/biblioteca-dos-guardioes/pull/2)): 12 tabelas (9 [S], 2 [E], `game_merges`), evento inicial de status por trigger, invariante `COMPLETED` (constraint trigger diferida), coerência dono × pai, visibilidade efetiva (`effective_visibility`, `can_view_user_game`), padrões do servidor (visibilidade, data local, caminho da captura), RLS e grants por coluna; jogo manual legível por quem vê um `user_game` que o referencia.
- **1C — RPCs e Storage** ([#3](https://github.com/SonRih/biblioteca-dos-guardioes/pull/3)): `set_status`, `complete_game`, `trash_item`, `restore_trash` (30 dias), `merge_game` (idempotentes, só `authenticated`); buckets `captures` (10 MB) e `avatars` (2 MB) privados, JPEG/PNG/WebP, políticas `{user_id}/…` e leitura de terceiros pela RLS da linha correspondente.

**Pendências levadas adiante:**
- **Fase 2:** expurgo físico após 30 dias (inclui objetos via Storage API); exclusão de conta ordenada (ADR-019); usernames reservados.
- **Fase 4:** reversão de fusão (`reverted_at`); RPC `set_manual_playtime` (correção no mesmo dia do total `MANUAL`, aprovada).
- Teste de upload real pelo storage-api.

## Fase 2 — Conta ✅ concluída (2026-10-13, CI verde)

Cadastro, login (e-mail/senha e Google), sessão, recuperação, onboarding (nome, fuso, visibilidade padrão com "Amigos" pré-selecionado), perfil, `data_requests`, exportação, exclusão de conta, lixeira.

Relatório completo: [`docs/relatorios/FASE-2.md`](relatorios/FASE-2.md).

**Resultado** (3 etapas, um PR cada — `docs/PROMPT-FASE-2.md`; 482 pgTAP, 83 Vitest, 12 testes de integração das Edge Functions, CI verde em todos):
- **2A — fundação do frontend e autenticação** ([#5](https://github.com/SonRih/biblioteca-dos-guardioes/pull/5)): design system base (doc 12), React Router v7, portas/adaptadores com composição (ADR-036), cadastro com metadata, login, sessão, recuperação/redefinição de senha, Google configurável por `env()`, Auth endurecido e e-mails em PT-BR.
- **2B — onboarding, perfil e configurações** ([#6](https://github.com/SonRih/biblioteca-dos-guardioes/pull/6)): usernames reservados no banco, onboarding atômico com "Amigos" pré-selecionado, perfil com bio e avatar recortado, privacidade, fuso, troca de senha com reautenticação, sair de todos os dispositivos.
- **2C — dados e LGPD** ([#7](https://github.com/SonRih/biblioteca-dos-guardioes/pull/7)): `data_requests`, registro de dados pessoais com teste de cobertura, Edge Functions de exportação, exclusão e expurgo, lixeira na UI, expurgo diário por `pg_cron` + Vault (ADR-039).

**Pendências levadas adiante:**
- **Dono:** liberar espaço em disco (Playwright não instalou), credenciais do Google, rotação de segredos.
- **Técnicas:** Playwright e prints; tipos de INSERT exigindo colunas de trigger (rever na Fase 4); templates de e-mail restantes e SMTP; agendar o expurgo em staging/produção; CSP com o deploy (Fase 3).

## Fase 3 — Landing ✅ concluída (2026-10-13, CI verde)

Landing, páginas públicas (perfil público mínimo) e entrada na aplicação.

Relatório completo (com prints): [`docs/relatorios/FASE-3.md`](relatorios/FASE-3.md). Deploy: [`docs/19-DEPLOY.md`](19-DEPLOY.md).

**Resultado** (3 etapas, um PR cada — `docs/PROMPT-FASE-3.md`; 496 pgTAP, 117 Vitest, 12 integração, 4 E2E; CI verde):
- **3A — landing e páginas públicas** ([#9](https://github.com/SonRih/biblioteca-dos-guardioes/pull/9)): landing para visitantes com "em breve" honesto, marca SVG própria, 404/erro, termos e privacidade **em rascunho**.
- **3B — perfil público** ([#10](https://github.com/SonRih/biblioteca-dos-guardioes/pull/10)): `/u/:username` só com o que a RLS devolve; pré-visualização como visitante com cliente sem sessão.
- **3C — headers, E2E e deploy** ([#11](https://github.com/SonRih/biblioteca-dos-guardioes/pull/11)): `vercel.json` com CSP estrita + CSP por ambiente no build; Playwright no CI (cadastro → Mailpit → onboarding → perfil → perfil público); prints; guia de deploy.

**Pendências levadas adiante:** revisão jurídica dos termos/privacidade (antes de abrir), rotação de segredos, Google, SMTP e primeiro deploy (dono); divisão do bundle por rota, tipos de INSERT (Fase 4), imagem OG, deploy automático (ADR).

## Fase 4 — Núcleo da biblioteca ✅ concluída (2026-10-12, CI verde)

Busca no catálogo + cadastro manual, fusão, biblioteca com filtros, status com motivo de pausa, `tracking_mode`, jogo principal/secundários, favoritos, progresso, avaliação, review, notas privadas, plataformas, playtime (total declarado e detalhamento).

Relatório completo (com prints): [`docs/relatorios/FASE-4.md`](relatorios/FASE-4.md). 578 pgTAP, 172 Vitest, 12 integração, 3 fluxos E2E (desktop e mobile).

Etapas (`docs/PROMPT-FASE-4.md`):
- **4A — adicionar jogos** ([#13](https://github.com/SonRih/biblioteca-dos-guardioes/pull/13)): busca unificada, cadastro manual, adicionar à biblioteca, `set_manual_playtime`, defaults das colunas de trigger, capas por URL externa (ADR-040).
- **4B — biblioteca e missão atual** ([#14](https://github.com/SonRih/biblioteca-dos-guardioes/pull/14)): grade de capas e lista, filtros na URL, contadores por status, ações rápidas (pausa com motivo, conclusão mínima, abandono com confirmação, favorito, destaque, lixeira com desfazer), "Missão atual" no Início, `pnpm seed:demo`.
- **4C — página do jogo, tempo de jogo e fusão** ([#15](https://github.com/SonRih/biblioteca-dos-guardioes/pull/15)): página do jogo em abas (Visão geral completa: histórico de status, nota 1–10, review, notas privadas "só você vê", modo, plataformas, visibilidade; demais abas como placeholders da Fase 5), tempo com detalhamento por fonte, aviso de dupla contagem, total manual e fontes incluídas, vínculo manual → catálogo com reversão (`revert_merge`), code splitting por rota.

**Pendências levadas adiante:** primeiro deploy com as migrations da fase (dono); paginação de `my_library` se necessário; separar o vendor se o pacote inicial crescer; UI de `progress_percent` e data do fato nas mudanças de status (Fase 5).

## Fase 4.5 — Catálogo com IGDB (antecipada) ✅ concluída (2026-10-15, CI verde)

Antecipada pelo dono (`docs/PROMPT-FASE-4.5.md`), antes prevista na Fase 11: os testes reais de cadastro já usam busca automática, capas, banners, gêneros, plataformas e datas. ADR-041.

- **4.5A — adaptador e busca** ([#18](https://github.com/SonRih/biblioteca-dos-guardioes/pull/18)): porta `GameMetadataSource`, adaptador IGDB isolado com Zod, Edge Function `catalog-search` (JWT, cota por usuário, cache curto, degradação calma), token no Vault, família PC e plataformas do IGDB como filhas.
- **4.5B — importação sob demanda e UX** ([#19](https://github.com/SonRih/biblioteca-dos-guardioes/pull/19)): `catalog-import` idempotente, busca em três grupos (biblioteca, catálogo, IGDB), vínculo sugerido para jogos manuais (fusão reversível), atribuição e Saúde das conexões.
- **4.5C — qualidade e dados** ([#20](https://github.com/SonRih/biblioteca-dos-guardioes/pull/20)): script local que vincula o demo ao IGDB (`pnpm link:demo-igdb`), matching com casos difíceis, paridade da normalização banco × servidor, agrupamento das edições de jogos já no catálogo.

Relatório: `docs/relatorios/FASE-4.5.md`. **Pendências levadas adiante:** primeiro deploy com as migrations e as funções do catálogo e os secrets do IGDB (dono); acordo com a Twitch antes de qualquer uso comercial; fila central se o limite de 4 req/s por instância apertar; plataformas de celular/VR; resumo do IGDB (localização).

## Fase 5 — Jornada ✅ concluída (2026-10-15, CI verde)

Sessões, conclusões e replays (datas parciais), participantes por nome, momentos, capturas (upload), conquistas do jogo manuais, página do jogo em abas, Hall da Fama básico.

- **5A — sessões e conclusões** ([#23](https://github.com/SonRih/biblioteca-dos-guardioes/pull/23)): `save_completion` com participantes por nome, registrar sessão (Missão atual e página do jogo), abas Jornada e Conclusões, replay com "Rejogando" derivado, data do fato com precisão nas ações de status, `progress_percent` discreto.
- **5B — momentos, capturas e conquistas** ([#24](https://github.com/SonRih/biblioteca-dos-guardioes/pull/24)): momentos e marcos ligados a conclusões, capturas recodificadas no cliente (sem EXIF) com miniatura WebP (ADR-042), galeria ampliada acessível, conquistas manuais com ícone https.
- **5C — Hall da Fama básico** ([#25](https://github.com/SonRih/biblioteca-dos-guardioes/pull/25)): estante por ano com "Sem data", cards informativos, filtros na URL, "Últimos zerados" no Início, jornada no seed demo.

Relatório: `docs/relatorios/FASE-5.md`. **Pendências levadas adiante:** primeiro deploy com as duas migrations da fase (dono); remoção de EXIF no servidor quando houver processamento de mídia; levar o Hall para RPC/paginação junto com as estatísticas (Fase 6); participantes cadastrados na Fase Social.

## Fase 6 — Estatísticas ✅ concluída (2026-10-22, CI verde)

Testes dourados (doc 18 §8) → RPCs e `v_journey_events` → Início em estilo crônica → área Estatísticas (filtros, comparativos, rankings, distribuições, linha do tempo, mapa de atividade, marcos) → Resumo anual. Avaliação e ADR da biblioteca de gráficos. `user_stats_daily` apenas se as medições justificarem.

- **6A — fundação de dados** ([#28](https://github.com/SonRih/biblioteca-dos-guardioes/pull/28)): testes dourados (pgTAP + Vitest), `v_journey_events`, nove RPCs SECURITY INVOKER com limites (ADR-043), medição local (todas < 300 ms; sem `user_stats_daily`).
- **6B — área Estatísticas** ([#29](https://github.com/SonRih/biblioteca-dos-guardioes/pull/29)): gráficos SVG acessíveis (ADR-044), filtros e visões na URL, comparativo, o que ficou de fora (ADR-045), correção da repetição de status no backlog.
- **6C — crônica, mapa, resumo do ano e perfil público** ([#30](https://github.com/SonRih/biblioteca-dos-guardioes/pull/30)): crônica no Início, mapa de atividade, `/estatisticas/ano/:ano`, estatísticas no perfil público com leitura anônima só em PUBLIC (ADR-046).

Relatório: `docs/relatorios/FASE-6.md`. **Pendências levadas adiante:** primeiro deploy com as quatro migrations da fase (dono); data declarada na inclusão na biblioteca; separar o vendor do pacote inicial; compartilhamento do resumo do ano (futuro, opt-in).

## Fase 7 — Coleção ✅ concluída (2026-10-22, CI verde)

Coleções/listas pessoais, wishlist com preços manuais (ADR-034), Hall da Fama completo.

- **7A — listas pessoais** ([#32](https://github.com/SonRih/biblioteca-dos-guardioes/pull/32)): `collections`/`collection_games` com RLS, ordem manual e lixeira (ADR-047); filtro Lista; demo fiel ao dono, eixos inteiros e vendor separado.
- **7B — wishlist** ([#33](https://github.com/SonRih/biblioteca-dos-guardioes/pull/33)): `wishlist_items` com faixa aceita, menor histórico e preço atual manuais, selo "Na sua faixa!", próximos lançamentos, "Comprei" idempotente e seção pública sem preços (ADR-048).
- **7C — Hall da Fama completo** ([#34](https://github.com/SonRih/biblioteca-dos-guardioes/pull/34)): detalhe com linha do tempo, ordenações, tipo e agrupamento na URL, estante por ano pela série anual (com co-op) e Hall no perfil público pela RLS das conclusões (ADR-049).

Relatório: `docs/relatorios/FASE-7.md`. **Pendências levadas adiante:** primeiro deploy com as três migrations da fase (dono); paginação do Hall se as medições pedirem; "ver tudo" do Hall público com a seção Biblioteca (Fase 9).

## Fase 8 — Gamificação ✅ concluída (2026-10-22, CI verde)

`xp_rules`, `xp_events`, níveis, medalhas em tiers, recompensas (títulos, bordas, vitrine). Definição da curva de níveis e dos limiares.

- **8A — XP e níveis** ([#37](https://github.com/SonRih/biblioteca-dos-guardioes/pull/37)): ledger com tetos pela data de registro, compensação e restauração na lixeira, `rebuild_xp`, curva `10 × (L² − 1)` (ADR-050), Seu progresso; ajustes da revisão da Fase 7 (datas reais, ordem das migrations no CI, aviso da conclusão, estante).
- **8B — medalhas** ([#38](https://github.com/SonRih/biblioteca-dos-guardioes/pull/38)): nove medalhas em tiers, avaliadores SQL por comando, evidência e não revogação (ADR-051).
- **8C — recompensas e vitrine** ([#39](https://github.com/SonRih/biblioteca-dos-guardioes/pull/39)): títulos e bordas próprios, `equip_reward`, vitrine e medalhas por `achievements_visibility`, sem a evidência (ADR-054).

Relatório: `docs/relatorios/FASE-8.md`. **Pendências levadas adiante:** primeiro deploy com as três migrations da fase (dono); Anfitrião e FRIENDS na Fase 9; atividades de nível, medalha e recompensa (Fase 9).

## Fase 8.5 — Jornada viva ✅ concluída (2026-10-22, CI verde)

Ideias aprovadas a partir da referência Chrono (doc 20): cronômetro de sessão com estado no servidor (`active_sessions`, ADR-052), faixa "Continuar jogando" no Início e compras por cópia com custo por hora (`game_purchases`, ADR-053; valores pagos são privados). Prompt: `docs/PROMPT-FASE-8.5.md`.

- **8.5A — cronômetro** ([#40](https://github.com/SonRih/biblioteca-dos-guardioes/pull/40)): sessão ativa no servidor, start/stop/cancel e troca de jogo, Sessão atual no Início e widget flutuante.
- **8.5B — Continuar jogando** ([#41](https://github.com/SonRih/biblioteca-dos-guardioes/pull/41)): faixa no Início pela última sessão, com sugestão do backlog quando vazia.
- **8.5C — compras e custo por hora** ([#42](https://github.com/SonRih/biblioteca-dos-guardioes/pull/42)): `game_purchases` privadas, "Comprei" cria a compra, `stats_cost_per_hour` (doc 18 regras 14–18), filtro "Sem preço informado".

Relatório: `docs/relatorios/FASE-8.5.md`. **Pendências levadas adiante:** primeiro deploy com as duas migrations da fase (dono); cronômetro sem rede (Fase 10); conversão de moedas (sem decisão).

## Fase 9 — Social

**Concluída em 2026-12-15:** 9A amizades ([#44](https://github.com/SonRih/biblioteca-dos-guardioes/pull/44)), 9B participantes cadastrados ([#45](https://github.com/SonRih/biblioteca-dos-guardioes/pull/45)), 9C feed, reações e comentários (`feat/feed`). Relatório: `docs/relatorios/FASE-9.md`.

Amizades, participantes cadastrados com aceite, feed (padrões da ADR-035), `feed_preferences` e etapa de feed no onboarding, reações, comentários.

**Pendência (revisão da Fase 7):** antes de amigos existirem, reavaliar se `notes`, `rating` e `duration_seconds` de `game_completions` devem ir para uma tabela privada do dono. Hoje são visíveis pela API para quem pode ler a conclusão (doc 04), e uma conclusão FRIENDS passa a ser lida por amigos. Exige ADR.

## Fase 9.1 — Acabamento do social e preparação do deploy

Feed com subida de nível agrupada por dia, participantes confirmados no perfil público e em "Com quem mais zerou", revisão do doc 19, `pnpm deploy:check` e prints com o demo. Prompt: `docs/PROMPT-FASE-9.1.md`.

**Concluída em 2026-12-15:** 9.1A níveis por dia ([#48](https://github.com/SonRih/biblioteca-dos-guardioes/pull/48)), 9.1B participantes confirmados ([#49](https://github.com/SonRih/biblioteca-dos-guardioes/pull/49)), 9.1C preparação do deploy (`chore/preparar-deploy`). Relatório: `docs/relatorios/FASE-9.1.md`. **Pendências:** primeiro deploy (dono, doc 19); medir o custo de leitura do feed antes de abrir para muitos usuários.

## Fase 10 — Offline

Dexie, fila de mutações, retry, conflitos por entidade (doc 09). Prompt: `docs/PROMPT-FASE-10.md`.

**Concluída em 2026-12-16:** 10A fundação ([#53](https://github.com/SonRih/biblioteca-dos-guardioes/pull/53)), 10B jornada offline ([#54](https://github.com/SonRih/biblioteca-dos-guardioes/pull/54)), 10C capturas e listas ([#55](https://github.com/SonRih/biblioteca-dos-guardioes/pull/55)), 10D experiência (`feat/offline-experiencia`). ADR-058 e ADR-059. Relatório: `docs/relatorios/FASE-10.md`. **Pendências:** `db push` da migration `20261104090000` (dono); aviso explícito quando a visibilidade é ajustada pelo servidor; medir o espaço usado por capturas na fila em aparelhos com pouco armazenamento.

## Fase 11 — Uso diário

Direção do doc 17 §0. Menu enxuto sem remover nada, "Hall da Fama" vira **Zerados**, sessões com pausar/retomar e correção de "esqueci o jogo aberto", tempo real × tempo do save, "tenho esse jogo?" e aviso de jogo repetido. Prompt: `docs/PROMPT-FASE-11.md`.

**Concluída em 2026-12-16:** 11A menu e Zerados ([#59](https://github.com/SonRih/biblioteca-dos-guardioes/pull/59)), 11B sessões com pausa ([#60](https://github.com/SonRih/biblioteca-dos-guardioes/pull/60)), 11C tempo real e "onde está meu jogo" ([#61](https://github.com/SonRih/biblioteca-dos-guardioes/pull/61)). ADR-060. Relatório: `docs/relatorios/FASE-11.md`. **Pendência:** `db push` da migration `20261105090000` (dono).

**Melhoria futura (registrada na Fase 11.1):** aproveitar a largura em monitores grandes (ultrawide/QHD): layouts com colunas laterais na Biblioteca, nas Estatísticas e no Início. Na 11.1A só o conteúdo ganhou largura útil maior a partir de `2xl`.

**Ideia futura (fora da Fase 11):** agrupar coleções por franquia automaticamente a partir do IGDB. Hoje as coleções são listas manuais.

## Fase 11.1 — Acabamento do uso diário e identidade visual

Widget do cronômetro em todas as telas (no Início, quando o cartão sai da vista), menu completo no desktop, Início sem repetição, landing com prateleira de caixas de jogos e logo controle + teclado. Prompt: `docs/PROMPT-FASE-11.1.md`.

### Fase 11.1 — Acabamento do uso diário e identidade visual

**Concluída em 2026-12-16:** 11.1A widget à vista, menu completo e Início sem repetição ([#64](https://github.com/SonRih/biblioteca-dos-guardioes/pull/64)); 11.1B landing de jogos e novo logo ([#65](https://github.com/SonRih/biblioteca-dos-guardioes/pull/65)). Sem migrations. Relatório: `docs/relatorios/FASE-11.1.md`.

## Fase 12 — Importação e integrações

Importar a biblioteca do **Playnite** (posse por loja, tempo por fonte, sem duplicar jogos) e sincronizar a **Steam** pela Steam Web API oficial (jogos e horas). GOG e Epic entram pelo Playnite enquanto não houver API oficial. Integrações sugerem; nunca mudam status nem geram XP. Staging, sugestões e saúde das conexões (a tela já existe).

### Fase 12 — Importação e integrações

**Concluída em 2026-12-16:** 12A prateleira maior na landing ([#68](https://github.com/SonRih/biblioteca-dos-guardioes/pull/68)); 12B fundação das integrações e tela "Importar e conectar" ([#69](https://github.com/SonRih/biblioteca-dos-guardioes/pull/69), ADR-061); 12C importação do Playnite ([#70](https://github.com/SonRih/biblioteca-dos-guardioes/pull/70), ADR-062); 12D planilha de zerados em CSV ([#71](https://github.com/SonRih/biblioteca-dos-guardioes/pull/71), ADR-063); 12E Steam ([#72](https://github.com/SonRih/biblioteca-dos-guardioes/pull/72), ADR-064). Migrations `20261106090000`, `20261107090000` e `20261108090000`; segredo novo `STEAM_WEB_API_KEY` (só nas Edge Functions, a cargo do dono). Relatório: `docs/relatorios/FASE-12.md`.

**Fora desta fase (registrado):** sincronização diária automática da Steam; importar do IGDB em lote jogos que ainda não estão no catálogo.


## Fase 12.1 — Importação que liga os jogos de verdade

Trazer do IGDB, em lote e a pedido do dono, os jogos sem par da importação (appid da Steam = vínculo exato; título + ano = sugestão lado a lado; aceite em lote de alta confiança) e corrigir textos desatualizados sobre integrações. Prompt: `docs/PROMPT-FASE-12.1.md`.

**Concluída em 2026-12-16:** 12.1A procurar no IGDB os jogos sem par, em lote e a pedido do dono ([#75](https://github.com/SonRih/biblioteca-dos-guardioes/pull/75), ADR-065); 12.1B textos de integrações atualizados ([#76](https://github.com/SonRih/biblioteca-dos-guardioes/pull/76)). Migration `20261109090000`; Edge Function nova `import-link`; sem variáveis novas. Relatório: `docs/relatorios/FASE-12.1.md`.

## Fase 13 — Experiência de uso

Retorno do dono após usar as integrações (doc 17 §0.1): Configurações em seções, Perfil de verdade com cabeçalho e banner por nível, recorte da foto, senha atual para trocar a senha, sair com confirmação, plataformas por console e personalizadas, XP por marcos da biblioteca, tempo das lojas nas estatísticas sem inventar horas por ano, rankings clicáveis, importação guiada para iniciantes e varredura de UX. Prompt: `docs/PROMPT-FASE-13.md`.

**Concluída em 2026-12-17:** 13A Configurações e Perfil ([#81](https://github.com/SonRih/biblioteca-dos-guardioes/pull/81)); 13B plataformas por console ([#83](https://github.com/SonRih/biblioteca-dos-guardioes/pull/83), ADR-067); 13C XP por marcos da biblioteca ([#84](https://github.com/SonRih/biblioteca-dos-guardioes/pull/84), ADR-066); 13D tempo das lojas ([#85](https://github.com/SonRih/biblioteca-dos-guardioes/pull/85)); 13E importação guiada ([#86](https://github.com/SonRih/biblioteca-dos-guardioes/pull/86)); 13F varredura e relatório. Migrations `20261110090000` a `20261113090000`; Edge Function a reimplantar: `steam-sync`. Relatório: `docs/relatorios/FASE-13.md`.

## Fase 13.1 — Visibilidade da biblioteca importada (hotfix)

Correção urgente antes da Fase 14: as importações criavam itens `PRIVATE` fixos, então amigos não viam a biblioteca importada; a pré-visualização "Ver como os outros veem" mostrava o perfil como o dono, e o perfil de amigo vazio não explicava por quê. Prompt: `docs/PROMPT-FASE-13.1.md`.

**Concluída em 2026-12-17:** 13.1A importações respeitam o padrão, correção com consentimento e visibilidade em lote ([#89](https://github.com/SonRih/biblioteca-dos-guardioes/pull/89)); 13.1B "Ver como: Visitante · Amigo" feito no servidor e estados claros por seção (ADR-068). Migrations `20261114090000` e `20261115090000`; sem Edge Function nova nem variável nova. Relatório: `docs/relatorios/FASE-13.1.md`.

## Backlog do dono (próximas sprints)

Pedidos registrados em 16/12/2026, para entrar numa sprint futura:

- **Perfil — recorte da foto:** ao trocar a foto, abrir uma janela de recorte (como no WhatsApp) com zoom, arrastar para enquadrar e prévia redonda, em vez do recorte automático a partir do centro. O recorte acontece no navegador e só a imagem final é enviada (mesmos limites de tipo e tamanho).
- **Perfil — cabeçalho único com banner:** juntar identidade (foto maior, nome, @, título) e progresso (nível, XP, quanto falta) num só bloco, com um **banner de fundo** desbloqueado por nível, como as molduras (nova categoria de recompensa, arte própria). Some o bloco preto vazio.
- **Telas largas:** colunas laterais na Biblioteca, nas Estatísticas e no Início para monitores ultrawide/QHD.
- **Extensão do Playnite:** botão "Enviar para a Biblioteca dos Guardiões" com o SDK oficial do Playnite e um token do app só para importar (GOG, Epic, Amazon sem guardar login de loja no servidor).
- **Personalização visual avançada:** temas e layout escolhidos pelo usuário.
- **Pílula do cronômetro (web):** menor, com **nome curto** do jogo (abreviação popular como "GTA V" ou "NFS", vinda do IGDB quando houver ou definida pelo usuário por jogo), botões compactos (pausar / parar), **arrastável** para qualquer canto, com estados expandida / só o tempo / oculta (aparece ao passar o mouse) e posição lembrada por aparelho.
- **Guardião local (app de PC opcional, ideia a amadurecer):** detectar sozinho quando um jogo é aberto (e de qual loja: Steam, Epic, GOG, Amazon…), iniciar/pausar/encerrar a sessão automaticamente e mostrar um cronômetro sempre visível por cima do jogo (útil para quem grava vídeos), arrastável inclusive para outro monitor, recolhível ou oculto. O navegador não consegue ver os processos do PC, então isso exige um app instalado. Requisitos do dono: **opcional** (o site continua completo sem ele), **um só sistema** (usa as mesmas RPCs da sessão; o que acontece no app aparece no site e vice-versa) e **muito leve** (precisa rodar junto de jogos em PCs modestos, ex.: i5 8ª geração + GTX 1050 Ti). Caminhos a avaliar por ADR quando chegar a hora: (1) a **extensão do Playnite**, que já recebe os eventos oficiais de "jogo iniciado/encerrado" e sabe a loja — o caminho mais leve para quem usa Playnite; (2) um app próprio pequeno (ex.: Tauri, como o Chrono do amigo do dono) lendo a lista de processos e os manifestos das lojas. Limite conhecido: janela por cima funciona em tela cheia "sem bordas" e no segundo monitor; em tela cheia exclusiva pode não aparecer.
- **Perfil — "Resumo da conta" geral (17/12):** o bloco do perfil deixa de ser "Estatísticas de 2026" e vira um resumo **de toda a vida**, consolidando todas as plataformas (Steam, Epic, GOG, consoles, manuais): jogos na biblioteca, zerados, horas totais (todas as fontes) e, se fizer sentido, os números por plataforma. Recortes por período, plataforma, gênero e status ficam nas Estatísticas. Se a Fase 14 entregar a versão "do ano", ajustar para esta.
- **Estatísticas — ver os jogos por trás dos números (17/12):** todo número filtrável (ex.: status "Concluído" → "1 jogo") deve abrir a **lista dos jogos** que formam aquele número, cada um clicável para a página do jogo, sem precisar ir ao Panorama ou aos Zerados. Varrer as Estatísticas atrás de outros números "mudos".
- **Página do jogo — completar informações:** o dono vai zerar um jogo do começo ao fim acompanhando o app e trazer o que faltar; manter este item aberto para esse retorno.
- **IsThereAnyDeal (19/12):** o cadastro de apps novos está pausado até o 1º trimestre de 2027. O app funciona sem a chave (sem comparação entre lojas nem menor preço histórico). Quando reabrir: registrar o app com a conta do projeto e gravar `ITAD_API_KEY` por nome (nunca `--env-file`).
- **Objetivos do ano (19/12, ideia do painel de um amigo do dono):** metas pessoais declaradas ("10 jogos 100% · 5/10"), com progresso calculado das conclusões, sem XP nem recompensa (ADR-028). Exige ADR e tabela própria.
- **CI:** a Steam simulada às vezes falha com "porta em uso" (54398) no job de integração; usar porta livre ou esperar a anterior liberar.

## Auditoria externa de 24/12/2026 — destino de cada ponto

Análise feita por outra IA, conferida no código. O relatório completo está em
`docs/relatorios/AUDITORIA-2026-12-24.md`.

**Feito:** leitura de terceiros (ADR-089), dependências com falha conhecida, `pnpm audit` no CI e
Dependabot, central de fontes, Playnite com menos passos, cache da importação, filtros salvos, lista em
lote, busca vazia com saída, acessibilidade e documentação.

**Fica para depois:** extensão do Playnite, preço entre lojas (chave do ITAD), objetivos do ano.

## Backlog do dono — 23/12/2026 (noite), para os próximos pacotes

O dono está testando com calma e prefere **pacotes de atualização** em vez de soltar cada ponto. Os
itens abaixo ficam anotados e saem juntos.

### Pacote A — acabamento de telas (sem banco)

- **LED dos Zerados:** a luz que cai ainda parece concentrada no centro; deixar mais **linear** ao
  longo da prateleira (fita uniforme, sem foco no meio).
- **Salão dos Heróis — destaque automático:** o herói com **mais jogos zerados juntos** vira o
  destaque sozinho (o "Destacar" manual continua como escolha do dono, se ele quiser fixar outro).
- **Banner da Missão atual:** a arte é cortada em telas largas (o nome do jogo some). Enquadrar
  a arte no espaço em qualquer largura (sem cortar o logotipo; fundo desfocado da mesma arte nas
  sobras).
- **Números do Início clicáveis:** cada cartão leva ao que ele representa (zerados do ano → Zerados
  filtrado por ano; jogado no mês → Estatísticas/Tempo; biblioteca → Biblioteca; jogando agora →
  Biblioteca filtrada por "Jogando").
- **"Jogando agora":** a capa da missão maior ou como fundo do cartão; mostrar os outros em
  andamento.
- **Janelas das ações rápidas mais largas:** Importar e Adicionar jogo usam boa parte da tela;
  "Escolher o próximo da fila" mais largo e com capas maiores.
- **Feed:** cards com mais informação e menos espaço vazio (capa grande, contexto do jogo, nota
  e tempo quando houver, agrupar conquistas do mesmo dia), em grade/colunas na tela larga.

- **Título da aba por página (23/12, da análise externa):** hoje quase todas as páginas mostram o
  mesmo título no navegador ("Biblioteca dos Guardiões — sua jornada nos jogos"). Cada rota passa a
  ter o seu ("Salão dos Heróis — Biblioteca dos Guardiões"), o que ajuda abas, histórico e leitor de
  tela.
- **Busca e ordem no Salão na URL:** a busca de herói já existe; refletir busca e ordenação na URL
  para reabrir igual.

### Pacote B — dados e integrações

- **Wishlist com preço automático:** preço atual da Steam (já existe para jogos ligados à Steam
  desde a Fase 14C; revisar por que o formulário ainda pede à mão) e **menor preço histórico + loja
  vindos da integração**, não digitados. O menor histórico depende do IsThereAnyDeal (cadastro de
  apps reaberto só no 1º tri de 2027). Sem integração, o campo some em vez de pedir à mão. A faixa
  que aceita pagar, plataforma desejada, prioridade e nota continuam do dono.
- **Publisher/desenvolvedora:** a página do jogo já mostra (Fase 14D) quando o IGDB tem; conferir
  por que faltou nos jogos do dono e completar pelo IGDB.
- **Franquias:** página de franquias em ordem alfabética, com os jogos de cada uma (lançados no
  IGDB), quais você zerou, progresso (%), publisher e um texto "Sobre a franquia" — inspirada na
  planilha do Sonnet (aba Franquias). Vem do IGDB (`franchises`/`collections`), separado das
  Coleções manuais. Exige ADR e tabelas globais.
- **Plataformas com imagem:** cartões de console com ilustração própria (PC, PS1–PS5, Switch, 3DS,
  GBA, Arcade…), com jogos e horas por plataforma.

- **Prévia de link do perfil público (`/u/:username`):** no WhatsApp/Discord aparece só o título
  genérico, porque o site é montado no navegador. Gerar título, descrição e imagem do perfil
  público por uma função de borda (só o que o dono deixou público). As páginas logadas continuam
  fora de buscadores (`robots`), já que são privadas.

### Pacote C — arte e personalização

- **Avatar personalizado de cada herói** (estilo "Hall dos Parceiros" da planilha do Sonnet: cada
  companheiro com um avatar ilustrado que lembra a pessoa), com o número de jogos juntos. Na tela,
  dar foco à imagem (formato retrato/medalhão em vez de card genérico). O upload de foto do herói já
  existe (14.4B); falta a apresentação e as artes.
- **Banner da amizade que evolui por nível** no destaque do Salão.
- **Banners mais elaborados** (perfil e recompensas): os atuais estão genéricos. Precisa de arte de
  melhor qualidade — ver a sugestão de ferramenta de imagem abaixo.
- **Prompts prontos:** `docs/design/prompts-arte.md` (avatares, banners da amizade por nível,
  banners do perfil e plataformas).

### Referência

A planilha do amigo do dono (Sonnet) serve de **inspiração, não de cópia**: Hall dos Parceiros,
consoles com imagem, franquias com progresso e publisher, retrospectiva por ano e objetivos do ano.
Manter a identidade visual do Guardiões.

## Fase 13.1 — Visibilidade da biblioteca importada

Hotfix: importações passam a respeitar a visibilidade padrão do usuário; correção dos jogos já importados só com consentimento (aviso + aplicar o padrão) e visibilidade em lote; "Ver como os outros veem" com simulação real de visitante e de amigo; estados claros no perfil de amigo. Prompt: `docs/PROMPT-FASE-13.1.md`.

## Fase 14 — Valor da biblioteca

Painel no estilo da calculadora do SteamDB, sem usar o SteamDB (sem API e com raspagem proibida): preços atuais pela loja da Steam (`appdetails`, BRL), menor preço histórico e entre lojas pela API oficial do IsThereAnyDeal, nível e idade da conta pela Steam Web API. Valor da biblioteca por loja, "você pagou" × estimado, custo por hora (todos/pagos/jogados), horas em pagos/grátis/demos, "Quanto paguei?" em lote, wishlist com preços automáticos e página do jogo com desenvolvedora, publicadora e onde roda. Prompt: `docs/PROMPT-FASE-14.md`.

**Concluída em 2026-12-17:** 14A fundação de preços e dados de loja, `prices-refresh`, demos e programas marcados ([#93](https://github.com/SonRih/biblioteca-dos-guardioes/pull/93), ADR-069); 14B painel Valor da biblioteca, Quanto paguei? e totais por jogo no perfil ([#94](https://github.com/SonRih/biblioteca-dos-guardioes/pull/94)); 14C wishlist com preços ([#95](https://github.com/SonRih/biblioteca-dos-guardioes/pull/95)); 14D página do jogo ([#96](https://github.com/SonRih/biblioteca-dos-guardioes/pull/96)); 14E relatório. Migrations `20261116090000` e `20261117090000`; Edge Functions: `prices-refresh` (nova) e `steam-sync`; segredo `ITAD_API_KEY`. Relatório: `docs/relatorios/FASE-14.md`.

## Fase 14.1 — Planilha de zerados sem retrabalho

Importação de zerados com tempo, tipo (100%), parceiros e notas com meio ponto; jogos já na biblioteca viram "Concluído" com a confirmação do dono; reimportar completa dados sem duplicar; busca no IGDB por linha; "Vincular ao catálogo" na página do jogo passa a buscar no IGDB. Prompt: `docs/PROMPT-FASE-14.1.md`.

**Concluída em 2026-12-17:** 14.1A planilha de zerados completa — tempo, tipo, parceiros, meio ponto, "completar dados" e IGDB na prévia ([#100](https://github.com/SonRih/biblioteca-dos-guardioes/pull/100), ADR-070); 14.1B "Vincular ao catálogo" com catálogo e IGDB, busca ampla e aviso na Biblioteca; relatório. Migration `20261118090000`; sem Edge Function nova nem variável nova. Relatório: `docs/relatorios/FASE-14.1.md`.

## Fase 14.2 — Companheiros, notas consolidadas e passado que conta

Salão dos Heróis (companheiros de jornada do usuário, ligáveis a amigos do app), nota do jogo derivada da média das conclusões, conclusões importadas no mapa de atividade e nas visões por mês (zerados no mês e tempo para zerar, sem distribuir horas), números que abrem a lista de jogos e revisão em lote depois de importações grandes. Prompt: `docs/PROMPT-FASE-14.2.md`.

**Concluída em 2026-12-18:** 14.2A Salão dos Heróis, seletor de companheiros e importação por companheiro ([#102](https://github.com/SonRih/biblioteca-dos-guardioes/pull/102), ADR-071); 14.2B nota consolidada ([#103](https://github.com/SonRih/biblioteca-dos-guardioes/pull/103), ADR-072); 14.2C o passado conta nas estatísticas — mapa, zerados e tempo para zerar por mês, lista por trás de cada número (ADR-073); 14.2D Revisar o que entrou, com edição em lote, filtros prontos, correções sugeridas e desfazer (ADR-074). Migrations `20261119090000` a `20261123090000`; sem Edge Function nem variável nova. Relatório: `docs/relatorios/FASE-14.2.md`.

## Fase 14.3 — Planilhas de verdade, busca precisa e biblioteca grande

**Concluída em 22/12/2026** (PRs #108, #109, #110, #112, #113; ADR-075 a ADR-078). Relatório: `docs/relatorios/FASE-14.3.md`.

Importador de zerados pronto para planilhas reais (ano com 2 dígitos, caixas de seleção, `[feat. …]` como companheiros, tipo sem falsos 100%, console específico, ano de lançamento, replays agrupados, dificuldade da conclusão), busca que exige todas as palavras e IGDB sem duplicados, desempenho com 1.500 jogos, anos lado a lado e grade de consoles nas Estatísticas e textos legais finais com o e-mail do projeto. Prompt: `docs/PROMPT-FASE-14.3.md`.

## Fase 14.4 — Zerados mais compacto e Salão dos Heróis de verdade

**Concluída em 22/12/2026** (PRs #115, #116, #117; ADR-079 e ADR-080). Relatório: `docs/relatorios/FASE-14.4.md`.

Zerados com densidade compacta (padrão) e detalhada; cadastro completo do herói com foto privada (bucket do dono, sem metadados, nunca pública); Salão com herói em destaque, galeria, nível de parceria por faixas pela quantidade de jogos zerados juntos (Conhecido → Irmão de jornada, derivado, sem XP); herói é qualquer pessoa que o dono registrar, ligação com amigo do app opcional, números da parceria e últimos zeramentos juntos. Fora: presença online e nível de jogador de terceiros. Prompt: `docs/PROMPT-FASE-14.4.md`.

## Fase 15 — Mobile

PWA e, depois, app nativo. A tecnologia (Capacitor × React Native/Expo) será decidida por ADR nessa fase.

## Regras do roadmap

- Nenhuma fase ignora dependências críticas anteriores.
- Cada fase termina com testes, documentação atualizada e, quando houver decisão nova, ADR.
- Migrations entram apenas por PR e passam pelos testes de RLS no CI.

## Pendências registradas

| Item | Quando decidir |
|---|---|
| ~~Escala de avaliação~~ | **decidido (Fase 1):** inteiro 1–10, NULL = sem nota |
| ~~Tamanho máximo de captura e de avatar~~ | **decidido (Fase 1):** captura 10 MB, avatar 2 MB; JPEG/PNG/WebP; limite no bucket |
| ~~Limites de `statement_timeout`/intervalo das RPCs de estatística~~ | **decidido (Fase 6):** ADR-043 |
| ~~Biblioteca de gráficos~~ | **decidido (Fase 6):** SVG próprio (ADR-044) |
| ~~Curva de níveis, valores de XP e limiares de medalhas~~ | **decidido (Fase 8):** ADR-050, ADR-051 e ADR-054 |
| ~~Antecipar a busca no IGDB para antes da Fase 11~~ | **decidido:** Fase 4.5 (ADR-041) |
| Fonte de preços | Fase 14 |
| Tecnologia mobile | Fase 15 |
| ~~Política de privacidade e termos de uso (LGPD)~~ | **decidido (Fase 14.3E, 19/12/2026):** textos simples de projeto pessoal em `/privacidade` e `/termos` (responsável Richard Souza, contato bibliotecadosguardioes@gmail.com, idade mínima 16 anos), sem aviso de rascunho; revisão jurídica só se abrir ao público. Publicar o app OAuth do Google é tarefa do dono |
