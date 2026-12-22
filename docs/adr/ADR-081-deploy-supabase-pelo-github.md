# ADR-081 — Deploy do Supabase pelo GitHub Actions (manual e com aprovação)

- **Status:** APROVADA
- **Data:** 2026-12-22
- **Decisão de origem:** pedido do dono (precisa aplicar migrations fora de casa)
- **Relacionadas:** ADR-024 (ambiente e deploy), ADR-025 (segredos), ADR-038 (grants)

## Contexto

Até aqui o `db push` e o `functions deploy` só rodavam no PC do dono. Quando ele está fora, o código já mergeado vai ao ar pela Vercel e o banco fica para trás (telas com erro até ele voltar). Em 22/12 isso aconteceu, e um `db push` com a pasta local desatualizada aplicou uma versão não revisada de uma migration.

## Decisão

1. Workflow `Deploy Supabase (manual)` (`.github/workflows/deploy-supabase.yml`), só por **workflow_dispatch**: o dono aperta "Run workflow" no GitHub (dá pelo celular).
2. O job usa o **ambiente `producao`** com **revisor obrigatório** (o dono): nada roda sem a aprovação dele, e os segredos só existem nesse ambiente.
3. Segredos do ambiente: `SUPABASE_ACCESS_TOKEN` (token de acesso **com escopo só do projeto**, criado no painel do Supabase) e `SUPABASE_DB_PASSWORD`; variável `SUPABASE_PROJECT_REF`. Nunca no repositório, nunca no chat.
4. Passos: `link`, `db push --dry-run` (mostra o que vai entrar), `db push --include-all --yes`, `functions deploy` (opcional) e `migration list`. Sempre a partir do `main` do GitHub, nunca de uma pasta local.
5. `secrets set` e configuração de Auth continuam manuais (fora deste fluxo).

## Consequências

- O dono aplica tudo pelo celular; o PC deixa de ser requisito para o deploy do banco.
- Risco: um token com acesso ao projeto fica no GitHub. Mitigações: escopo só do projeto, ambiente com revisor obrigatório, gatilho só manual, e o repositório só aceita workflows de quem tem acesso de escrita (forks não recebem segredos).
