# Biblioteca dos Guardiões

Sistema pessoal para registrar, organizar e **analisar** a jornada em jogos, projetado desde o início para múltiplos usuários, segurança, escalabilidade e operação híbrida (manual + integrações).

> A experiência individual é o núcleo. A comunidade é uma extensão.

Identificador técnico: `biblioteca-dos-guardioes`.

## Estado atual

Em produção (https://biblioteca-dos-guardioes.vercel.app). Concluídas as fases 0 a 14 e a 15 (redesenho visual, retrospectiva e franquias): conta e privacidade, biblioteca com catálogo do IGDB, jornada (sessões, conclusões, replays, momentos, capturas), estatísticas, listas e wishlist, gamificação, amigos e feed, uso offline, importação (Steam, Playnite e planilha), preços e valor da biblioteca, e o Salão dos Heróis. O detalhe por fase está em `docs/13-ROADMAP.md`; o deploy, em `docs/19-DEPLOY.md`.

## Rodando localmente

Pré-requisitos: Node 24, pnpm (via corepack), Docker Desktop.

```bash
pnpm install
cp supabase/.env.example supabase/.env   # variáveis do Supabase CLI (sem segredos)
pnpm exec supabase start                  # Postgres, Auth, Storage, Mailpit…
cp .env.example .env.local                # preencha com `pnpm exec supabase status`
pnpm dev                                  # http://127.0.0.1:3000
```

- E-mails de confirmação e recuperação de senha chegam no Mailpit: http://127.0.0.1:54324.
- Login com Google: credenciais em `supabase/.env.local` (nunca versionado) e `VITE_AUTH_GOOGLE_ENABLED=true` no `.env.local`; ver `supabase/.env.example`.
- Dados de demonstração (só local): `pnpm seed:demo` cria `demo@guardioes.local` / `guardiao-demo-123` com uma biblioteca de exemplo (capas da Steam) e uma jornada (sessões, conclusões com datas parciais, replay, momentos, conquistas e capturas geradas localmente). Recusa qualquer Supabase que não seja o local; rodar de novo recria o demo. Depois, `pnpm link:demo-igdb` vincula os jogos do demo ao IGDB real (credenciais em `supabase/.env.local`; ver `supabase/.env.example`).
- Verificações: `pnpm lint`, `pnpm typecheck`, `pnpm test`, `pnpm db:test`.
- E2E: `pnpm test:e2e` (Playwright contra o build e o Supabase local; `E2E_SCREENSHOTS=1` grava os prints em `docs/relatorios/img/`).
- Edge Functions: `pnpm test:integration` (com o `supabase start` rodando e `PURGE_TRASH_SECRET` preenchido em `supabase/.env`).

## Stack (ADR-021)

- **Frontend:** React, TypeScript strict, Vite, Tailwind CSS v4, React Router, TanStack Query, Zod.
- **Backend:** Supabase — PostgreSQL com RLS, funções (RPC), Auth (e-mail/senha e Google), Storage, Edge Functions.
- **Offline:** IndexedDB com Dexie e service worker do app shell.
- **Testes:** Vitest, Testing Library, pgTAP e Playwright (E2E no CI).
- **Qualidade e entrega:** ESLint, Prettier, GitHub Actions, pnpm, Vercel.
- **Ambiente local:** Docker Desktop + Supabase CLI.

## Documentação

- `CLAUDE.md` — contexto operacional obrigatório para o agente de IA.
- `docs/00-VISAO-DO-PROJETO.md` — visão, foco e princípios.
- `docs/01-REQUISITOS.md` — requisitos funcionais e não funcionais.
- `docs/02-ARQUITETURA.md` — camadas, onde cada regra vive, ambientes.
- `docs/03-UX-E-NAVEGACAO.md` — áreas, Início × Estatísticas, página do jogo, onboarding.
- `docs/04-MODELO-DE-DADOS.md` — schema completo: tabelas, colunas, FKs com `ON DELETE`, enums, visibilidade, colunas de sync.
- `docs/05-AUTENTICACAO-E-SEGURANCA.md` — autenticação, papéis, RLS, matriz de riscos.
- `docs/06-REGRAS-DE-NEGOCIO.md` — regras normativas.
- `docs/07-BIBLIOTECA-E-JORNADA.md` — biblioteca, status, conclusões, replays, recorrentes.
- `docs/08-INTEGRACOES.md` — manual, IGDB, futuras fontes, sugestões.
- `docs/09-SINCRONIZACAO-E-OFFLINE.md` — offline seletivo e conflitos.
- `docs/10-SOCIAL.md` — amigos, feed e padrões de atividade.
- `docs/11-GAMIFICACAO.md` — XP, níveis, medalhas e recompensas.
- `docs/12-DESIGN-SYSTEM.md` — direção visual, dados e gráficos.
- `docs/13-ROADMAP.md` — fases e escopo por fase.
- `docs/14-DECISOES-ARQUITETURAIS.md` — índice de ADRs.
- `docs/adr/` — uma ADR por arquivo.
- `docs/15-CONTEXTO-HISTORICO.md` — histórico do projeto (contexto, não especificação).
- `docs/16-REFERENCIA-GAMERCLUBE.md` — referência externa (inspiração, não requisito).
- `docs/20-REFERENCIA-CHRONO.md` — referência externa: app Chrono (ideias e destino de cada uma).
- `docs/17-DIRETRIZES-DO-PRODUTO.md` — diretrizes do dono do produto.
- `docs/18-ANALISE-DE-DADOS.md` — estatísticas, regras de correção, RPCs e estratégia de custo.
- `docs/PROMPT-*.md` — prompts históricos das etapas de definição e aprovação.

## Regra de ouro

Não implemente uma funcionalidade importante apenas porque parece intuitiva. Primeiro confira a documentação, as ADRs e as regras existentes. Se uma decisão nova for necessária, registre-a antes de criar uma implementação que possa entrar em conflito com o sistema.
