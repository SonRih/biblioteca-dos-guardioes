# Contexto histórico do projeto (conversas com o ChatGPT)

> Consolidado em 08/10/2026 a partir de três chats compartilhados do ChatGPT.
> Este arquivo é **contexto**, não especificação. Onde houver conflito, valem `CLAUDE.md`, `docs/00–14` e as ADRs aprovadas.
> Arquivos anexados nesses chats (ZIPs, PDFs, prints) **não** ficam acessíveis pelos links compartilhados — só o texto.

---

## Linha do tempo

| # | Chat | Período | Fase |
|---|------|---------|------|
| 1 | "Game Hub" | 27/06 → 28/09/2026 | Versão 1 (protótipo) e decisão de recomeçar |
| 2 | "Analisar projeto Game Hub" | entre ago e out/2026 | Plano de migração + configuração Supabase e Google OAuth |
| 3 | "Avaliar conteúdo do site" | 08/10/2026 (hoje, ~17h) | Projeto do zero no VS Code com Claude Code |

---

## 1. Versão 1 — "Game Hub" (jun–ago/2026)

**Stack:** Python + HTML + CSS + JavaScript, construído com o Codex. Começou local e depois foi para GitHub + **Render** (deploy) + **Supabase** (PostgreSQL). Pasta local: `C:\Users\Son Rih\Documents\game-hub`.

**Funcionalidades/pedidos ao longo do caminho:**
- Dashboard com capas dos jogos; "missão atual" (jogo principal em destaque) + jogos secundários.
- Aba Jogando: só "jogando" e "pausados" (remover seção "recorrentes").
- Login admin (usuário `SonRih`) × visitante.
- Correções de layout: cards achatados, espaço vazio, telas que não abriam, menu lateral.
- Problema de encoding (ex.: "Sem informaÃ§Ã£o") em várias telas.
- Lista de pedidos de ajuste (sprint):
  1. Aproveitar o espaço abaixo de "Últimos zerados" com informações úteis e cards maiores.
  2. Remover "Atividades recentes" e "Estatísticas" do dashboard (já existe aba de estatísticas).
  3. Remover tela própria de Backlog (ver pela Biblioteca).
  4. **Wishlist** funcional, contendo obrigatoriamente **menor preço histórico** e **valor que estou disposto a pagar**.
  5. **Capturas** = só as que eu subir, nos jogos zerados — integrações nunca devem puxar capturas externas.
  6. Corrigir acentos na aba Capturas.
- IGDB não chegou a funcionar: capas/banners só apareciam quando inseridas manualmente por URL.

**Conclusão (09/08):** recomeçar do zero em vez de remendar. Direção apontada:
- Supabase/PostgreSQL como fonte oficial + cache local (IndexedDB no web; SQLite no mobile).
- React + TypeScript + Vite; mobile futuro com React Native + Expo.
- Imagens como URLs externas (`cover_url`, `banner_url`), não arquivos.
- Sem servidor Python; lógica em TypeScript.
- Ordem: banco → modelo de dados → API → cache → componentes → telas.
- Foi gerado um PDF "Game Hub Histórico Completo" (não acessível pelo link).

**Nome (28/09):** escolhido **Refúgio dos Aventureiros**, derivado do antigo blog "Refúgio dos Guardiões".

---

## 2. Plano de migração + Supabase/Google OAuth

Plano de 34 etapas pensado para o **Google AI Studio** (depois substituído pelo Claude Code). Pontos que continuam válidos:

**Já feito (segundo o chat):**
- Projeto Supabase criado; identificadas a *publishable key* e a *secret key*.
- Google Cloud: reaproveitado o projeto `bibliotecadosguardioes`; OAuth Client (Web application) criado com o **Callback URL do Supabase** como redirect URI.

**Pendente naquele ponto:**
- Colar Client ID + Client Secret em Supabase → Authentication → Providers → Google e ativar.
- Authorized JavaScript origin: `http://localhost:5173`.
- Supabase → URL Configuration: Site URL `http://localhost:5173`, Redirect `http://localhost:5173/**`.
- Tela de consentimento: tipo **External**, escopos só `openid email profile`.

**Regras de segredos:**
- Frontend só recebe `VITE_SUPABASE_URL` e `VITE_SUPABASE_PUBLISHABLE_KEY`.
- Secret key do Supabase, Google Client Secret e senha do banco nunca vão para o frontend, GitHub ou IA.
- `.env.local` no `.gitignore`; `.env.example` versionado sem valores.

**Ordem sugerida:** login Google funcionando antes de qualquer tabela → migrations → RLS → testes A×B → Dexie/sync → perfil/onboarding → gamificação → social → GitHub → **Vercel** (deploy).

**Tabelas esboçadas nessa fase:** profiles, user_settings, games, user_games, franchises, franchise_games, adventures, captures, wishlist, companions, achievements, user_achievements, levels, titles, xp_events, missions, user_missions, activities.

---

## 3. Projeto atual no VS Code — "Biblioteca dos Guardiões" (08/10/2026)

**Local:** `C:\Users\Son Rih\Desktop\Biblioteca dos Guardioes`
**Conteúdo:** `CLAUDE.md`, `PROMPT-INICIAL-CLAUDE.md`, `README.md`, `docs/00` a `docs/14`. Nenhum código, sem Git.
**Máquina:** Node v24.20.0, npm 11.19, corepack 0.35, Git 2.55. Sem pnpm, Docker, Supabase CLI, gh, psql, Vercel CLI.

### Auditoria do Claude Code (resumo)
Lacunas encontradas nos docs:
- Quem escreve no catálogo global `games` (risco de vandalismo/duplicatas).
- Relação status `COMPLETED` × `game_completions`; status durante replay; jogos recorrentes.
- Backlog × wishlist; plataformas por `user_game`; playtime com várias origens.
- `sync_queue` é conceito do cliente; `integrations` guarda tokens (nunca legíveis pelo cliente).
- Conquistas globais × criadas pelo usuário; modelo de visibilidade por item.
- LGPD, exclusão lógica/física, datas parciais, IDs gerados no cliente.
- Nome: pasta "Biblioteca dos Guardiões" × produto "Game Club" nos docs. *(Resolvido: nome oficial **Biblioteca dos Guardiões** — ADR-032.)*

Proposta técnica: Vite + React + TS strict + Tailwind v4, Zod, Vitest/Testing Library, pgTAP, ESLint/Prettier, CI no GitHub Actions; estrutura `src/{app,domain,features,infrastructure,shared}` + `supabase/{migrations,tests,functions}`.

### Posição do ChatGPT sobre as decisões
| Decisão | Posição |
|---|---|
| Catálogo | `games` global só escrito pelo servidor; jogo manual com escopo do usuário, depois vinculável ao IGDB ("manual ≠ jogo inferior") |
| Status × histórico | `user_games.status` = estado atual; `game_completions` = eventos históricos |
| Replay | Cada conclusão é um registro (data, modo solo/co-op, duração, tipo); exibir "Concluído N vezes" |
| Participantes | Tabela `completion_participants`, não `friend_name` |
| Recorrentes | Característica do jogo/relação; sem data de conclusão obrigatória |
| Playtime | Registros por fonte (MANUAL, SESSION, STEAM, GOG, EPIC, PLAYNITE, OTHER); total calculado |
| Integrações | Enriquecem, nunca apagam dado manual |
| Privacidade | PRIVATE / FRIENDS / PUBLIC por item; **privado por padrão** |
| LGPD | Banco preparado desde já (exclusão, exportação, uploads, tokens, logs) |
| IDs | UUID gerado no cliente; Claude deve justificar v7 × v4 |
| Pacotes | **pnpm** com lockfile versionado |
| Roteador | **React Router** |
| Ambiente | **Docker Desktop + Supabase CLI: sim** (testes de RLS automatizados no CI) |
| GitHub | Repositório **privado** |
| Nome | "Biblioteca dos Guardiões" como codinome; nome final em aberto |
| Camadas | UI → caso de uso → domínio → repository → Supabase; ex.: `completeGame()` concentra as regras |

### Próximo passo combinado
Enviar ao Claude Code o prompt de **definição arquitetural D1–D20** (sem criar código, migrations, arquivos ou instalar nada), cobrindo também: D16 camadas, D17 domínio central, D18 gamificação, D19 offline/sync, D20 matriz de segurança. Formato de saída: resumo, decisões, modelo conceitual (Mermaid), fluxos, autorização, sync, riscos, ADRs, ordem de implementação e checklist D1–D20.
Depois: ADRs → fundação técnica → Git → Supabase local → banco → auth → primeira tela.

---

## Pontos em aberto / inconsistências entre os chats

- **Nome:** Refúgio dos Aventureiros (chat 1–2) × Biblioteca dos Guardiões (pasta) × Game Club (docs). *(Resolvido: nome oficial **Biblioteca dos Guardiões** — ADR-032.)*
- **Ferramenta:** Codex (v1) → Google AI Studio (plano) → **Claude Code** (atual).
- **Deploy:** Render (v1) → Vercel (plano atual).
- **Supabase/Google OAuth:** já existe projeto e client OAuth criados; o plano novo prevê Supabase **local** com Docker para desenvolvimento — decidir se o projeto em nuvem vira ambiente de dev, staging ou produção.
- **Requisitos da v1 que ainda não estão nos docs:** wishlist com menor preço histórico + preço-alvo; capturas apenas enviadas pelo usuário; "missão atual" / jogo principal em destaque.
