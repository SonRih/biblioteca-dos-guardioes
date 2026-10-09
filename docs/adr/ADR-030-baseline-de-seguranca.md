# ADR-030 — Baseline de segurança

- **Status:** APROVADA
- **Data:** 2026-10-08
- **Decisão de origem:** D20 (+ R14, ajuste 2.4)
- **Relacionadas:** ADR-008, ADR-018, ADR-019, ADR-024

## Contexto

Revisão de segurança da arquitetura completa: autenticação, autorização, RLS, IDOR/BOLA, Storage, uploads, segredos, Edge Functions, rate limiting, validação, XSS, CSRF, CSP, logs, exposição de dados, tokens de integração, service role, recuperação de senha, sessões e exclusão de conta.

## Decisão

A matriz de riscos do doc 05 é a baseline obrigatória. Pontos centrais:

1. RLS habilitada em toda tabela; pgTAP A×B por tabela; testes de inventário (tabela sem RLS, view sem `security_invoker`) falham o CI.
2. Escrita sensível só por RPC; grants por coluna impedem mass assignment.
3. Funções `SECURITY DEFINER` com `search_path` vazio, checagem de `auth.uid()` e `REVOKE` de `PUBLIC`.
4. Service role só em Edge Functions e CI; o frontend recebe apenas URL e publishable key.
5. Credenciais de integração no Supabase Vault, legíveis só por Edge Functions.
6. Uploads: JPEG/PNG/WebP, tamanho máximo, caminho `{user_id}/…`, nome gerado pelo servidor, sem SVG.
7. **Notas e textos em texto puro** (com quebras de linha) no MVP; Markdown sanitizado no futuro.
8. URLs externas (capas, banners) só `https`; CSP estrita.
9. Papéis administrativos em tabela própria (`user_roles`), nunca em `user_metadata`; curador não lê dados privados.
10. Rate limiting no Auth (nativo) e em RPCs e Edge Functions sensíveis; `statement_timeout` e intervalo máximo nas RPCs de estatística.
11. **Antes da Fase 1:** rotação manual da secret key do Supabase e do Client Secret do Google pelo dono do produto.

## Alternativas consideradas

| Alternativa | Por que não |
|---|---|
| Segurança no frontend | rejeitada pela ADR-008 |
| Backend próprio como proxy | mais superfície e custo |

## Consequências

- Nenhum PR com migration passa sem teste A×B correspondente.
- CSRF é baixo risco enquanto o app usar JWT em header (SPA); reavaliar se adotar cookies/SSR.
