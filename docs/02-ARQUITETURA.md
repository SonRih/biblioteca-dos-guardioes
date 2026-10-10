# 02 — Arquitetura

> ADRs: 021 (stack), 026 (camadas), 029 (offline), 031 (análise), 024 (ambientes).

## Visão geral

```text
UI (React)
 ↓
Application / casos de uso
 ↓
Domain (regras, tipos, portas)
 ↓
Repositories / adaptadores (Infrastructure)
 ↓
TanStack Query (cache) · Dexie (fase Offline)
 ↓
Supabase: PostgREST + RPC · Auth · Storage · Edge Functions
 ↓
PostgreSQL (RLS, constraints, funções) · Storage
```

Integrações ficam atrás de portas e adaptadores:

```text
Domínio da Biblioteca dos Guardiões
 ├── Manual (sempre disponível)
 ├── IGDB Adapter
 ├── Steam Adapter (futuro)
 ├── GOG Adapter (futuro)
 ├── Epic Adapter (futuro)
 ├── Playnite Adapter (futuro)
 └── Price Source Adapter (futuro — ADR-034)
```

## Camadas (ADR-026)

| Camada | Pasta | Contém | Não pode |
|---|---|---|---|
| UI | `src/app`, `src/features/*/components` | apresentação, formulários, hooks de tela; `src/app/composition.ts` liga adaptadores às portas (ADR-036) | importar `infrastructure` (exceto a raiz de composição); conter regra crítica |
| Application | `src/application` | casos de uso que orquestram portas | conhecer SDKs |
| Domain | `src/domain` | tipos, enums, invariantes, cálculos puros, portas (`domain/ports`) | importar React, Supabase, `fetch` |
| Infrastructure | `src/infrastructure` | Supabase, Dexie, adaptadores externos | ser importada pela UI |
| Shared | `src/shared` | ids (UUID v7), datas, formatação | regra de negócio |

Banco e funções: `supabase/migrations`, `supabase/tests` (pgTAP), `supabase/functions` (Edge), `supabase/seed.sql`.

Um lint de fronteiras no CI proíbe `@supabase/supabase-js` fora de `infrastructure` e a UI importando `infrastructure`, exceto a raiz de composição `src/app/composition.ts` (ADR-036).

## Onde cada regra vive

| Tipo de regra | Onde | Exemplo |
|---|---|---|
| Autorização | RLS + grants no Postgres | dono lê/edita; amigos leem `FRIENDS` |
| Integridade transacional | funções Postgres (RPC) | `complete_game`, `set_status`, `merge_game`, `grant_xp`, `equip_reward` |
| Invariantes simples | constraints/CHECK | `hold_reason` só com `ON_HOLD` |
| Estatísticas | RPCs `SECURITY INVOKER` + views `security_invoker` | doc 18 |
| Chamadas externas e segredos | Edge Functions | IGDB, credenciais de integração, exportação, exclusão de conta |
| Validação para UX e cálculos puros | domínio TypeScript (Zod) | total de playtime exibido, ordinal de conclusão na tela |

O banco é a autoridade final; o TypeScript valida para dar boa experiência.

## Fluxo de exemplo — concluir jogo

```text
Botão "Concluir"
 → useCompleteGame (UI)
 → completeGame (Application; valida com Zod)
 → JourneyRepository.completeGame (porta)
 → rpc('complete_game') (Infrastructure)
 → transação Postgres: conclusão + participantes + evento de status + XP (fase 8) + atividade (fase 9)
```

## Sincronização (ADR-029)

Offline seletivo, implementado na fase Offline. O schema já nasce preparado (colunas padrão do doc 04 §2.2). Detalhes no doc 09.

## Ambientes (ADR-024)

| Ambiente | Onde |
|---|---|
| local | Docker + Supabase CLI |
| staging | projeto Supabase existente |
| production | projeto separado, criado depois |

Frontend na Vercel; previews por PR sem segredos de produção.

## Regras permanentes

- A UI não executa SQL nem contém regras críticas de autorização.
- O domínio não depende de SDK de API externa nem do Supabase.
- Lógica de integração fica só em adaptadores.
- Estatística não é calculada no cliente a partir de linhas brutas.
