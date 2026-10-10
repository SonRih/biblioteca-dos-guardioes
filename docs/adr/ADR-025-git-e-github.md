# ADR-025 — Git trunk-based, PR obrigatório, repositório privado

- **Status:** APROVADA
- **Data:** 2026-10-08
- **Decisão de origem:** D15

## Contexto

Projeto conduzido por uma pessoa com apoio de IA, com necessidade de histórico revisável e CI como gate.

## Decisão

1. Git desde o primeiro commit; repositório **privado** `biblioteca-dos-guardioes` no GitHub.
2. `main` protegida; branches curtas `feat/…`, `fix/…`, `docs/…`, `chore/…`.
3. Conventional Commits; PR obrigatório, mesmo sozinho; squash merge.
4. CI em todo PR: lint, typecheck, testes, pgTAP, build, secret scanning; push protection ativado.
5. `.env*` no `.gitignore`; `.env.example` versionado sem valores.
6. Migration aplicada é imutável; correções são novas migrations.

## Alternativas consideradas

| Alternativa | Por que não |
|---|---|
| Git Flow | pesado para uma pessoa |
| Commit direto na `main` | sem gate de CI |

## Consequências

- `main` sempre verde.
- Previews da Vercel por PR, sem segredos de produção.

## Notas

- **2026-10-09 — Secret scanning no CI.** Secret scanning e push protection do GitHub podem não estar disponíveis em repositório privado no plano gratuito. O item 4 passa a ser garantido pelo job `secrets` do CI: **gitleaks** (binário oficial fixado por versão e SHA-256) varre todo o histórico do Git, com `--redact`, em todo push na `main` e em todo PR. Se os recursos nativos estiverem disponíveis, eles se somam ao gitleaks; não o substituem.
