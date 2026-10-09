# ADR-003 — Entrada manual obrigatória

- **Status:** APROVADA
- **Data:** anterior a 2026-10-08 (migrada para este formato em 2026-10-08)
- **Relacionadas:** ADR-004, ADR-011, ADR-017

## Contexto

Integrações (IGDB, Steam, GOG, Epic, Playnite) podem estar indisponíveis, não existir para a plataforma do usuário ou não serem desejadas. Na versão 1 (doc 15), o IGDB nunca funcionou e o produto dependia de entrada manual de URLs.

## Decisão

O sistema é utilizável integralmente sem nenhuma integração. O modo manual é uma funcionalidade completa, não um fallback limitado.

## Alternativas consideradas

- **Integração obrigatória para cadastrar jogos**: rejeitada.
- **Manual como modo reduzido**: rejeitada; o manual tem as mesmas capacidades.

## Consequências

- Jogos manuais com escopo do usuário (ADR-011).
- Playtime manual e por sessões sem integração (ADR-016).
- Estatísticas funcionam apenas com dados manuais (ADR-031).
