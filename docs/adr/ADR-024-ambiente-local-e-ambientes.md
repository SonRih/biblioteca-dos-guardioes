# ADR-024 — Supabase local, pgTAP no CI e ambientes

- **Status:** APROVADA
- **Data:** 2026-10-08
- **Decisão de origem:** D14 (+ R9, ajuste 2.4)
- **Relacionadas:** ADR-025, ADR-030

## Contexto

Segurança é requisito fundamental e precisa ser testada de verdade: "usuário A não lê, altera nem exclui dados privados de B". Já existe um projeto Supabase em nuvem e um OAuth Client do Google, cujos segredos podem ter aparecido em prints ou chats.

## Decisão

1. **Desenvolvimento:** Docker Desktop (WSL2) + Supabase CLI com a stack local completa (Postgres, Auth, Storage, Edge Functions).
2. **Testes de banco:** pgTAP em `supabase/tests`, executados localmente e no CI (`supabase test db`).
3. **Ambientes:**
   - `local`: Docker, por desenvolvedor;
   - `staging`: o projeto Supabase já existente;
   - `production`: projeto separado, criado depois.
4. Identificadores técnicos: `biblioteca-dos-guardioes` (ADR-032).
5. Migrations só pela CLI e por PR; nunca editadas pelo painel.
6. **Antes da Fase 1:** o dono do produto rotaciona manualmente a secret key do Supabase e o Client Secret do Google.

## Alternativas consideradas

| Alternativa | Por que não |
|---|---|
| Só o projeto em nuvem | testes destrutivos em ambiente compartilhado; sem CI isolado |
| Postgres local puro | sem Auth, Storage e `auth.uid()` reais |

## Consequências

- Requer virtualização habilitada e WSL2 no Windows 11.
- Nenhuma migration chega a staging ou produção sem passar pelos testes de RLS no CI.
