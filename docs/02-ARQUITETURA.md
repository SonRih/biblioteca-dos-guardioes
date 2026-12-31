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

### Convenções do frontend (Fase 2)

- **Portas e adaptadores:** `domain/ports/*` define as portas (ex.: `AuthPort`). `infrastructure/supabase/*` as implementa e traduz erros do SDK para códigos do domínio (`AuthFailure`); mensagens do provedor nunca chegam à tela.
- **Composição:** `app/composition.ts` valida o ambiente com Zod e recusa chave secreta ou service role no frontend. Ela monta `AppDependencies` (`features/core/dependencies-context.ts`), que a UI recebe por provider. Testes injetam fakes pelo mesmo provider (`features/testing/`).
- **Casos de uso:** `application/*` valida com Zod e chama as portas. As telas os chamam via `useMutation`/`useQuery` (TanStack Query).
- **Sessão:** `features/auth/AuthSessionProvider` ouve a porta e limpa o cache do TanStack Query quando o usuário muda (dados de uma conta nunca aparecem para outra).
- **Rotas:** React Router v7, data router (ADR-023), em `app/routes.tsx`. Os guards (`RequireAuth`, `RedirectIfAuthenticated`) são só UX. O destino pós-login passa por `shared/navigation.safeRedirectPath` (sem redirecionamento aberto).
- **Design system:** componentes base em `shared/ui` (sem regra de negócio); tokens em `app/styles.css` (doc 12).
- **Personagem** (ADR-122): `features/characters/alto` é o motor (three), e `alto/pecas` tem um arquivo por peça. O visual (`CharacterLook`) vira uma lista de peças e cores em `traje.ts`. O motor só é baixado por `import()`, quando alguém gira o personagem ou quando um visual montado ainda não tem foto; as fotos prontas vão com o app (`fotos/`) e as outras ficam guardadas no aparelho (`pictures.ts`). Os **mascotes** (ADR-123) têm um arquivo cada em `alto/criaturas`: `criatura.ts` monta e faz crescer, `pelo.ts` desenha o pelo, `andar.ts` move e `mascote.ts` decide onde ele fica e o que faz.
- **Efeitos** (ADR-124): `features/characters/aura` é um motor WebGL 2 próprio, sem biblioteca, que só desce por `import()` quando alguém na tela tem efeito. `estilos.ts` é a receita de cada um; `campo`, `soltos`, `fitas`, `discos`, `objetos` e `temas` são as camadas. `auras.ts` (leve, vai com as telas) diz quem tem efeito e como cada raridade chega. A silhueta vem da foto ou do palco por `AuraPlace`.
- **Supabase client:** fluxo PKCE com `detectSessionInUrl`. Links de e-mail e retorno do OAuth trazem um `code` trocado pela sessão no próprio navegador.
- **Ambiente local:** o Vite serve em `http://127.0.0.1:3000`, a mesma origem de `auth.site_url`.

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
