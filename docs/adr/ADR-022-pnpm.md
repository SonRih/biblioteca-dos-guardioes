# ADR-022 — pnpm como gerenciador de pacotes

- **Status:** APROVADA
- **Data:** 2026-10-08
- **Decisão de origem:** D12

## Contexto

Projeto de longo prazo, equipe pequena, Windows + VS Code, CI no GitHub Actions. A máquina tem npm 11 e corepack 0.35, sem pnpm instalado.

## Decisão

pnpm, ativado via corepack, com o campo `packageManager` fixado no `package.json` e lockfile versionado. Scripts de instalação de dependências restritos (`onlyBuiltDependencies`).

## Alternativas consideradas

| Alternativa | Por que não |
|---|---|
| npm | permite dependências fantasmas; menos rigor |

## Consequências

- Um único gerenciador; nunca misturar `npm install`.
- CI usa o mesmo pnpm fixado.
- Raros problemas com ferramentas que esperam o layout do npm, contornáveis.

## Notas

- **2026-10-09 — `allowBuilds` no pnpm 12.** A decisão (scripts de instalação restritos) não muda; muda o mecanismo. No pnpm 12, `onlyBuiltDependencies` é ignorado e a restrição é feita por `allowBuilds` em `pnpm-workspace.yaml`: todo pacote com script de instalação precisa constar como `true` (permitido) ou `false` (negado), senão a instalação falha. Cada entrada leva um comentário com o motivo.
