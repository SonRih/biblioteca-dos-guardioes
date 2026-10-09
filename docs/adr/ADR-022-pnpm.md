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
