# ADR-056 — Amizades, bloqueio silencioso e limites

- **Status:** APROVADA
- **Data:** 2026-10-24
- **Decisão de origem:** Fase 9, Etapa 9A (escopo e decisões do dono em `docs/PROMPT-FASE-9.md`; detalhes técnicos dentro do escopo autorizado)
- **Relacionadas:** ADR-001, ADR-014, ADR-018, ADR-028, ADR-030, ADR-035, ADR-051 (emenda), doc 04 §11, doc 10

## Contexto

A visibilidade `FRIENDS` existe desde a Fase 1, mas `private.are_friends` devolvia sempre `false`. A Fase 9 cria as amizades. Requisitos do dono: recusar não avisa quem pediu; bloquear vale nos dois sentidos, desfaz a amizade e não é revelado ao bloqueado; pedidos têm limite diário; social não gera XP.

## Decisão

### 1. Modelo

`friendships`, um registro por par **não ordenado** (índice único em `least/greatest`):

| Coluna | Regra |
|---|---|
| `requester_id`, `addressee_id` | → `profiles` **CASCADE**; CHECK diferentes. Quem pediu conta para o Anfitrião |
| `status` | `PENDING`, `ACCEPTED`, `DECLINED`, `BLOCKED` |
| `blocked_by` | quem bloqueou; preenchido ⇔ `BLOCKED` |
| `mutual_block` | o outro também bloqueou |
| `silenced_request_at` | pedido feito por quem foi bloqueado (só com `BLOCKED`, sem bloqueio mútuo) |
| `requested_at` | instante do pedido em vigor; o prazo conta daqui |
| `created_at`, `responded_at`, `updated_at` | |

### 2. Acesso só por RPC

O cliente **não lê nem escreve** `friendships` (sem grants; RLS habilitada e sem políticas). Assim, quem pediu nunca vê `DECLINED`, e o bloqueado nunca vê `BLOCKED`.

- Escrita: `request_friendship(username)`, `respond_friendship(id, accept)`, `cancel_request(id)`, `remove_friend(user_id)`, `block_user(user_id)`, `unblock_user(user_id)`.
- Leitura: `my_friends()`, `my_friend_requests()`, `my_blocked_users()`, `relationship_with(user_id)` e `social_counters()`.
- Todas são `SECURITY DEFINER`, só para `authenticated`, e travam o par (`pg_advisory_xact_lock`) antes de decidir.

### 3. Estado como cada um vê

`private.friendship_state(row, viewer)` devolve `NONE`, `OUTGOING`, `INCOMING`, `FRIENDS` ou `BLOCKED`:

| Linha | Quem pediu vê | O outro vê |
|---|---|---|
| `PENDING` no prazo | `OUTGOING` | `INCOMING` |
| `DECLINED` no prazo | `OUTGOING` (recusa silenciosa) | `NONE` |
| `PENDING`/`DECLINED` vencido | `NONE` | `NONE` |
| `ACCEPTED` | `FRIENDS` | `FRIENDS` |
| `BLOCKED` | quem bloqueou (ou ambos, no mútuo): `BLOCKED`; o bloqueado: `OUTGOING` se tem pedido silenciado no prazo, senão `NONE` | |

### 4. Regras

- **Prazo:** 30 dias a partir de `requested_at`. Depois disso, o pedido (pendente ou recusado) some para os dois e pode ser refeito.
- **Pedido cruzado:** se o outro já tinha pedido, pedir de volta aceita.
- **Pedido duplicado** é idempotente; **autoamizade** é recusada (CHECK + RPC).
- **Recusa** não avisa ninguém: para quem pediu, segue "enviado" até vencer ou ser cancelado. Quem recusou pode pedir depois; o registro recomeça do zero.
- **Bloqueio:**
  - vale nos dois sentidos: `are_friends` é falso e nenhum dos dois vê o conteúdo `FRIENDS` do outro; o conteúdo `PUBLIC` continua visível, como para qualquer não amigo;
  - desfaz a amizade e o pedido de quem bloqueou;
  - um pedido pendente do bloqueado continua "enviado" para ele (`silenced_request_at`);
  - um pedido novo do bloqueado é aceito em silêncio, nunca chega a quem bloqueou e conta no limite;
  - desbloquear com um pedido silenciado no prazo transforma-o num pedido recebido de verdade;
  - no bloqueio mútuo, desbloquear desfaz só o próprio bloqueio;
  - quem bloqueou precisa desbloquear para pedir amizade.
  - A partir da 9B e 9C, o bloqueio também impede marcações em conclusões, reações e comentários.
- **Desfazer amizade** apaga o registro; os dois voltam a `NONE`.

### 5. Limite diário

- 20 pedidos novos por usuário em 24 h, em janela deslizante.
- Pedido idempotente, aceite e pedido cruzado não contam.
- A técnica é a dos eventos de cota do catálogo: `private.social_rate_events` (usuário, ação, instante), com retenção de 1 dia e `CASCADE` com a conta. É log operacional: não entra na exportação.
- `private.consume_social_quota` também serve às ações das etapas 9B e 9C. Acima do limite, falha com `P0001` e `hint = rate_limited`.

### 6. LGPD

- `friendships` entra no `personal_data_registry`.
- A exportação leva os dois lados do par, **como o titular vê** (`private.export_friendships`): estado, quem pediu e as datas, sem recusa nem bloqueio feitos por outra pessoa.
- Exclusão de conta: `CASCADE` dos dois lados.

### 7. Anfitrião (emenda à ADR-051)

- Critério `FRIENDS_BROUGHT` = amizades **aceitas que o usuário iniciou** (`requester_id`).
- Limiares baixos: Bronze 1, Prata 3, Ouro 5.
- A medalha passa a `active = true` e é avaliada por trigger quando uma amizade vira `ACCEPTED`.
- Como toda medalha, nunca é revogada (ADR-051 §4).

### 8. Sem XP

Pedidos, aceites, bloqueios e o Anfitrião não geram XP (ADR-028, antifarm). Nenhuma regra nova em `xp_rules`.

### 9. Busca

A busca por nome de usuário usa o cartão mínimo (`profiles`), já legível por autenticados (ADR-018, item 6). Não há RPC nova de busca.

## Alternativas consideradas

| Alternativa | Por que não |
|---|---|
| Ler `friendships` pela RLS | quem pediu veria `DECLINED`; o bloqueado veria `BLOCKED` |
| Tabela separada de bloqueios | o doc 04 já previa `BLOCKED` no par; `mutual_block` cobre o bloqueio mútuo |
| Recusar ou bloquear com erro para quem pede | revela a decisão do outro |
| Pedido sem prazo | caixa de entrada eterna; a recusa silenciosa precisa de um fim |

## Consequências

- `private.are_friends` responde pela amizade aceita: `FRIENDS` passa a valer em perfil, biblioteca, jornada, listas, wishlist, estatísticas, medalhas, vitrine e Hall, sem mudar nenhuma política. Isso é provado pela matriz pgTAP `252_visibilidade_matriz`.
- `private.is_blocked(a, b)` fica disponível para as políticas e RPCs da 9B e da 9C.
