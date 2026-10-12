# ADR-023 — React Router

- **Status:** APROVADA
- **Data:** 2026-10-08
- **Decisão de origem:** D13

## Contexto

O app tem cerca de dez áreas (doc 03), rotas públicas e autenticadas, e filtros de estatística na URL.

## Decisão

React Router (v7, modo data router). Rotas autenticadas sob um layout com guard; search params (período, plataforma, gênero, status) validados com Zod.

## Alternativas consideradas

| Alternativa | Por que não |
|---|---|
| TanStack Router | tipagem superior, mas complexidade extra não se paga no tamanho do projeto |

## Consequências

- Guard de rota é apenas UX; a autorização real é a RLS (ADR-008).
- Migrar para outro roteador no futuro é possível, porém custoso.

## Notas

- **2026-10-12 — versão.** Na Fase 2 o React Router mais recente era a v8. Mantivemos a **v7 (7.18)**, a versão aprovada por esta ADR, em modo data router (`createBrowserRouter`). Migrar para a v8 exige avaliação própria e atualização desta ADR.
