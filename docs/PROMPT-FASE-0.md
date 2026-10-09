# Fase 0 — Fundação técnica

A documentação (D1–D21, ADR-001 a ADR-035) está **aprovada**. Revisei seu relatório e aprovo também as decisões técnicas que você tomou ao detalhar o modelo (notas privadas em tabela própria, cartão mínimo de perfil, comentários apagados na exclusão de conta, `game_achievements` só na Fase 11).

Você está autorizado a executar a **Fase 0** do `docs/13-ROADMAP.md`, e somente ela.

## Ambiente já confirmado na máquina

- Windows, Node 24, npm 11, corepack, Git.
- Docker Desktop com WSL2 funcionando (`docker run hello-world` OK).
- Ainda não instalados: pnpm, Supabase CLI.

## Escopo permitido

1. **Git**
   - `git init` com branch `main`.
   - `.gitignore` cobrindo no mínimo: `node_modules`, `dist`, `.env`, `.env.*` (exceto `.env.example`), arquivos temporários do Supabase CLI, logs, arquivos de editor/SO.
   - `.gitattributes` com `* text=auto eol=lf` (projeto em Windows; evita problema de fim de linha em SQL, shell e CI).
   - `.editorconfig` e `.nvmrc` (Node 24).
   - **Primeiro commit só com a documentação atual**, antes de qualquer scaffold: `docs: documentação e ADRs aprovadas (D1–D21)`.
   - Commits seguintes em Conventional Commits, um por etapa lógica, direto na `main` local. **Não crie repositório remoto e não faça push**: o GitHub será configurado depois.

2. **pnpm** via corepack, com `packageManager` fixado no `package.json` e `pnpm-lock.yaml` versionado. Use `onlyBuiltDependencies` para liberar scripts de instalação apenas do que precisar (ex.: esbuild, supabase).

3. **App** Vite + React + TypeScript na **raiz do projeto** (não em subpasta), sem sobrescrever README.md, CLAUDE.md ou docs/.
   - `tsconfig` strict, incluindo `noUncheckedIndexedAccess`.
   - Tailwind CSS v4.
   - Estrutura de pastas da ADR-026: `src/{app,domain,application,features,infrastructure,shared}`.
   - Uma única página placeholder com o nome "Biblioteca dos Guardiões" usando as cores base do doc 12 (preto/grafite/âmbar). Nenhuma tela de produto.

4. **Qualidade**
   - ESLint (flat config + typescript-eslint) com **lint de fronteiras entre camadas** (ADR-026): UI não importa infrastructure; domain não importa React, Supabase ou fetch.
   - Prettier.
   - Scripts: `dev`, `build`, `typecheck`, `lint`, `format`, `test`, `db:start`, `db:stop`, `db:reset`, `db:test`.

5. **Testes**
   - Vitest + Testing Library, com um teste simples que passe (ex.: a página placeholder renderiza o nome).
   - Prove que o lint de fronteiras funciona: mostre que uma importação proibida falha (pode ser um teste ou uma verificação temporária que você desfaz).

6. **Supabase local**
   - Supabase CLI como devDependency do projeto (não instalação global).
   - `supabase init` com `project_id = "biblioteca-dos-guardioes"`.
   - `supabase start` funcionando no Docker.
   - **Informe a versão do Postgres local** e se `uuidv7()` nativo existe (pendência R6/Fase 1).
   - Uma migration base **sem tabelas de domínio**: apenas o que for necessário para os testes de inventário (ex.: extensão pgTAP, se aplicável).
   - Testes pgTAP de **inventário** (ADR-030): falham se existir tabela em `public` sem RLS ou view sem `security_invoker`. Hoje passam trivialmente; o objetivo é já existirem.
   - `supabase test db` passando.

7. **Variáveis de ambiente**
   - `.env.example` versionado, sem valores: `VITE_SUPABASE_URL`, `VITE_SUPABASE_PUBLISHABLE_KEY`.
   - `.env.local` (não versionado) apontando para o Supabase **local**. Nada do projeto em nuvem nesta fase.
   - Cliente Supabase **não** precisa ser criado ainda.

8. **CI** em `.github/workflows/ci.yml`: install com pnpm (cache), lint, typecheck, test, build e testes do banco (Supabase CLI no runner). O arquivo fica pronto; só vai rodar quando houver remoto.

## Fora de escopo (não faça)

- Tabelas de domínio, RLS de domínio, seeds de gêneros/plataformas (Fase 1).
- Autenticação, cliente Supabase, telas de produto, roteamento além do mínimo.
- TanStack Query, Zustand, Dexie, Zod (entram quando forem usados).
- Repositório remoto, push, Vercel, projeto Supabase em nuvem.
- Qualquer alteração em docs/ além de registrar resultados da Fase 0 (ex.: versão do Postgres) e marcar a Fase 0 como concluída no roadmap.

## Regras

- Antes de cada etapa, diga em uma linha o que vai fazer.
- Se algo falhar (Docker, WSL, permissões, Windows), **pare e explique**; não contorne desabilitando checagens.
- Não desative regras de lint, strict ou testes para fazer algo passar.

## Ao terminar

Responda com:
- commits criados (`git log --oneline`);
- árvore de arquivos do projeto (sem `node_modules`);
- resultado de `pnpm lint`, `pnpm typecheck`, `pnpm test`, `pnpm build` e `pnpm db:test`;
- versão do Postgres local e disponibilidade de `uuidv7()`;
- prova de que o lint de fronteiras bloqueia importação proibida;
- qualquer problema encontrado e como foi resolvido;
- o que falta para começar a Fase 1.

Depois disso **pare**. A Fase 1 só começa com nova autorização.
