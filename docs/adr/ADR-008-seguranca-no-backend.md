# ADR-008 — Segurança no backend

- **Status:** APROVADA
- **Data:** anterior a 2026-10-08 (migrada para este formato em 2026-10-08)
- **Relacionadas:** ADR-018, ADR-021, ADR-030

## Contexto

Com Supabase, o cliente acessa o banco diretamente pela API. Qualquer regra aplicada apenas no frontend pode ser contornada com requisições manuais.

## Decisão

Autorização não depende do frontend. RLS, grants, constraints e funções no banco são obrigatórios. Guards de rota no frontend são apenas UX.

## Alternativas consideradas

- **Autorização no frontend**: rejeitada.
- **Backend próprio como proxy de tudo**: rejeitada por custo e superfície; Supabase com RLS atende.

## Consequências

- A baseline de segurança está na ADR-030.
- Regras de integridade transacionais vivem em funções Postgres (ADR-021).
