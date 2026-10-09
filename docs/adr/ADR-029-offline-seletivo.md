# ADR-029 — Offline seletivo e schema pronto para sincronização

- **Status:** APROVADA
- **Data:** 2026-10-08
- **Decisão de origem:** D19 (+ R10)
- **Relacionadas:** ADR-019, ADR-020, ADR-031

## Contexto

O domínio deve suportar no futuro UI → estado local → IndexedDB → fila → Supabase, sem adicionar complexidade antes da hora e sem "última escrita vence" global.

## Decisão

1. **Offline-first** apenas para a jornada: `user_games`, eventos de status, sessões, conclusões, participantes por nome, momentos, metadados de capturas (arquivo em fila), wishlist, coleções.
2. **Online + cache:** catálogo (leitura), social, integrações, conta, XP/níveis/medalhas (somente leitura) e **estatísticas (sem estatísticas offline no MVP)**.
3. **Schema pronto desde a Fase 1** (colunas padrão do doc 04): UUID do cliente, `created_at`/`updated_at` do servidor, `row_version`, `server_seq`, `deleted_at`, `deleted_batch_id`, `origin`.
4. **Conflitos por entidade:**
   - eventos: inserção idempotente e união; tombstone vence edição;
   - mutáveis: mescla campo a campo com `row_version`; campos declarados pelo usuário (status, avaliação, modo) em conflito vão para o usuário decidir;
   - visibilidade: vence a mais restritiva.
5. Ordem de concorrência por `server_seq`, nunca pelo relógio do cliente.
6. A fila (Dexie) só é construída na fase Offline.

## Alternativas consideradas

| Alternativa | Por que não |
|---|---|
| Offline-first total | complexidade enorme em social, catálogo e XP |
| Só online com cache | sem escrita offline na jornada |

## Consequências

- Exclusões são sempre lógicas antes do expurgo, para propagar tombstones.
- Last-write-wins só com justificativa por campo.
