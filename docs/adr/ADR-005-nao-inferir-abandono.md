# ADR-005 — Não inferir abandono

- **Status:** APROVADA
- **Data:** anterior a 2026-10-08 (migrada para este formato em 2026-10-08)
- **Relacionadas:** ADR-012, doc 17 §3

## Contexto

Ferramentas de terceiros marcam jogos como abandonados por inatividade ou pouco tempo jogado. Isso produz informação falsa (ex.: Borderlands 2 marcado como "Dropado" quando estava pausado aguardando o grupo).

## Decisão

Inatividade não muda automaticamente o status para `DROPPED`. Nenhum status é alterado pelo sistema: todo status é declarado pelo usuário (ADR-012).

## Alternativas consideradas

- **Inferência por inatividade com possibilidade de correção**: rejeitada; o erro é o padrão, não a exceção.

## Consequências

- Não existem jobs que alterem status.
- Integrações podem no máximo sugerir (ADR-017).
