# ADR-026 — Camadas, portas e adaptadores, lint de fronteiras

- **Status:** APROVADA
- **Data:** 2026-10-08
- **Decisão de origem:** D16
- **Relacionadas:** ADR-021, ADR-036 (raiz de composição: única exceção ao item 1)

## Contexto

A UI não deve conter regras críticas nem executar SQL; o domínio não deve depender do SDK do Supabase; integrações devem usar adaptadores.

## Decisão

1. Hexagonal leve:

| Camada | Pasta | Contém | Não pode |
|---|---|---|---|
| UI | `src/features/*/components`, `src/app` | apresentação, formulários, hooks de tela | importar `infrastructure` |
| Application | `src/application` | casos de uso (`completeGame`, `logSession`) | conhecer SDKs |
| Domain | `src/domain` | tipos, enums, invariantes, cálculos puros, portas (`domain/ports`) | importar React, Supabase, `fetch` |
| Infrastructure | `src/infrastructure` | Supabase, Dexie, adaptadores IGDB/Steam/… | ser importada pela UI |
| Shared | `src/shared` | utilitários sem regra de negócio (ids, datas, formatação) | — |

2. **Regra de integridade e segurança é aplicada no banco** (RPC, constraints, RLS). O domínio TypeScript valida para UX e faz cálculos puros, mas não é a barreira.
3. Lint de fronteiras (dependency-cruiser ou eslint-plugin-boundaries) no CI proíbe import de `@supabase/supabase-js` fora de `infrastructure`.
4. Integrações implementam portas (`GameMetadataSource`, `LibrarySource`, `PlaytimeSource`, `PriceSource`).

Exemplo: botão "Concluir" → `useCompleteGame` → caso de uso `completeGame` (valida com Zod) → porta `JourneyRepository.completeGame` → infraestrutura `rpc('complete_game')` → transação no Postgres revalida tudo.

## Alternativas consideradas

| Alternativa | Por que não |
|---|---|
| Componentes chamando o SDK direto | regras espalhadas, difícil testar |
| Clean Architecture completa | cerimônia excessiva |

## Consequências

- Na fase offline, o repositório ganha implementação "local + fila" sem mudar casos de uso nem UI.
- Testes de contrato evitam divergência entre schemas Zod e o banco.
