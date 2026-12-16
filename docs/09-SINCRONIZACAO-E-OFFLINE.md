# 09 — Sincronização e Offline

> ADRs: 020, 029. Implementação na fase Offline (doc 13); o schema já nasce preparado na Fase 1.

## Fluxo

```text
UI
 ↓
Estado local (TanStack Query / Zustand)
 ↓
IndexedDB (Dexie)
 ↓
Fila de mutações (cliente)
 ↓
RPC / upsert idempotente (Supabase)
 ↓
PostgreSQL (RLS + regras)
 ↑
Pull incremental por server_seq
```

A fila é estrutura **do cliente**; não existe tabela `sync_queue` no banco.

## Estados de uma mutação

`PENDING` → `SYNCING` → `SYNCED` | `FAILED` / `RETRYING`.

Retry com backoff exponencial e teto; `FAILED` fica visível com "tentar de novo" ou "descartar". Nunca loop infinito.

## O que é offline-first

| Entidade | Modo | Fonte da verdade | Mutável/evento | Conflito |
|---|---|---|---|---|
| `user_games` | offline-first | servidor após merge | mutável | campo a campo com `row_version`; campos declarados (status, avaliação, modo) em conflito vão para o usuário |
| `user_game_status_events` | offline-first | servidor | evento | inserção idempotente; ordem por `server_seq` |
| `game_sessions`, `game_completions`, `game_moments` | offline-first | servidor | evento editável | união; edição campo a campo; tombstone vence edição |
| `completion_participants` (por nome) | offline-first | servidor | evento | união |
| `captures` | metadados offline; arquivo em fila | servidor | evento | upload retomável; a linha confirma após o upload |
| `user_game_private_notes`, `user_game_platforms` | offline-first | servidor | mutável | campo a campo |
| `collections`, `collection_games`, `wishlist_items` | offline-first | servidor | mutável | campo a campo |
| visibilidade (qualquer entidade) | offline-first | servidor | mutável | **a mais restritiva vence** |
| catálogo | cache de leitura | servidor | — | servidor manda |
| XP, níveis, medalhas, recompensas | somente leitura | servidor | — | calculados no servidor; offline mostra "pendente" |
| social, integrações, conta | online | servidor | — | — |
| **estatísticas** | **online + cache** (sem offline no MVP) | servidor | — | — |

## Requisitos de schema (desde a Fase 1)

Colunas padrão do doc 04 §2.2:
- UUID v7 gerado no cliente (chave de idempotência);
- `created_at`/`updated_at` do servidor; `client_created_at` informativo;
- `row_version` para concorrência otimista;
- `server_seq` para pull incremental;
- `deleted_at` + `deleted_batch_id` (tombstones e lixeira);
- `origin`.

RPCs de domínio devem ser **idempotentes** (reenviar a mesma mutação não duplica efeitos, inclusive XP).

## Push e pull

- **Push:** cada mutação leva o ID da entidade e o `row_version` base. Eventos são inseridos; mutáveis são comparados por versão.
- **Pull:** por `server_seq > cursor`, filtrado pela RLS; traz também XP, medalhas e atividades calculados no servidor.
- **Exclusões:** sempre lógicas (tombstone) antes do expurgo de 30 dias; o cliente remove localmente ao receber o tombstone.
- **Relógio do cliente** nunca define ordem de concorrência.

## Cache

- IndexedDB para dados do próprio usuário; nunca segredos ou tokens.
- Logout limpa Dexie e o cache do TanStack Query.
- Estatísticas: último resultado persistido para visualização offline; não são recalculadas offline.

## Regra permanente

Não adotar "última escrita vence" genericamente. Cada entidade nova declara fonte da verdade, se é mutável ou evento, política de conflito e se o merge é possível.

## Como ficou (Fase 10, ADR-058 e ADR-059)

- **Motor:** Dexie por usuário (`bdg-offline-<user_id>`), com fila (`outbox`), espelho de versões (`mirror`), leituras em cache (`reads`) e metadados. As portas da jornada são *decoradas* na composição: online, a escrita vai direto; vai para a fila se estiver offline, a chamada falhar por rede ou já houver pendência na mesma entidade (a ordem se preserva por chaves de entidade).
- **Estados:** `PENDING → SYNCING → (apagada) | RETRYING | FAILED | CONFLICT`. Backoff exponencial de 2 s a 5 min com jitter, 8 tentativas; `FAILED` e `CONFLICT` seguram só as entradas da mesma entidade.
- **Pull:** `sync_pull(cursor, limite)` agregado por `server_seq`, só do próprio usuário, com tombstones. Alimenta o espelho (base de conflito) e a UI relê as telas.
- **Escritas com base:** `sync_set_status` (status) e `sync_update_user_game` (modo, avaliação, progresso, resenha, visibilidade…). Mudança em só um lado é mesclada campo a campo; o mesmo campo mudado nos dois lados com valores diferentes é conflito e o usuário escolhe; na visibilidade, a mais restritiva vence.
- **Offline:** biblioteca, status, favorito/destaque, plataformas, notas privadas, sessões manuais, conclusões (participantes por nome), momentos, conquistas, capturas (arquivo no IndexedDB até o envio, retomável), coleções, wishlist e compras ("Comprei" é uma operação só). **Só online:** cronômetro, busca no catálogo/IGDB, marcar amigo cadastrado, feed e social, exportação e exclusão de conta.
- **Somente leitura em cache:** conta, XP/medalhas e estatísticas próprias, com "dados de 15/12, 21h" e aviso de pendências. Dados de terceiros nunca vão ao IndexedDB.
- **Segurança:** o service worker só guarda o app shell (nunca API); logout limpa o IndexedDB, avisa das pendências e troca de conta não vê nada anterior.
- **Tela:** Configurações → Sincronização (fila, falhas, conflitos, espaço, "Sincronizar agora").
