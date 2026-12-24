# ADR-021 — Stack confirmada; regras transacionais em Postgres

- **Status:** APROVADA
- **Data:** 2026-10-08
- **Decisão de origem:** D11
- **Relacionadas:** ADR-008, ADR-022, ADR-023, ADR-026, ADR-031

## Contexto

A stack proposta precisava ser avaliada criticamente, sem ser aceita apenas por estar documentada.

## Decisão

| Área | Escolha |
|---|---|
| Frontend | React + TypeScript strict + Vite (SPA) + Tailwind CSS v4 |
| Roteamento | React Router (ADR-023) |
| Dados no cliente | TanStack Query; Zustand apenas para estado de UI (24/12/2026: nunca foi necessário e não está instalado) |
| Validação | Zod, com schemas compartilhados entre cliente e Edge Functions |
| Backend | Supabase: PostgreSQL, Auth, Storage, RLS, Edge Functions |
| Tipos do banco | gerados por `supabase gen types`, nunca escritos à mão |
| Testes | Vitest, Testing Library, pgTAP; Playwright após a primeira tela |
| Qualidade | ESLint (com lint de fronteiras), Prettier, GitHub Actions |
| Offline (fase própria) | IndexedDB com Dexie |
| Deploy | Vercel |
| Pacotes | pnpm (ADR-022) |
| Gráficos | **não escolhida**; avaliada na fase de estatísticas (ADR-031) |

**Onde vive a lógica de servidor:**

- **Funções Postgres (RPC)** para regras transacionais e de integridade: `complete_game`, `set_status`, `merge_game`, `grant_xp`, `equip_reward`, RPCs de estatística. São atômicas, ficam perto dos dados e são testáveis por pgTAP.
- **Edge Functions** apenas para o que sai do banco: IGDB e outras APIs, credenciais de integração, importações, exportação e exclusão de conta.

## Alternativas consideradas

| Alternativa | Por que não |
|---|---|
| Next.js (SSR) | desnecessário para o app autenticado; SEO e imagens OG de perfis públicos podem vir depois com uma função na Vercel |
| Firebase | sem SQL, FKs e constraints, que o domínio exige |
| Regra de negócio em Edge Functions | não transacional com o banco; mais difícil de testar |
| RxDB para offline | pesado demais |

## Consequências

- Toda biblioteca nova exige justificativa escrita.
- Validação existe no cliente (UX) e no banco (autoridade); schemas Zod derivam dos enums gerados.
