# ADR-012 — Status declarado, `ON_HOLD` com motivo e eventos de status

- **Status:** APROVADA
- **Data:** 2026-10-08
- **Decisão de origem:** D2 (+ R1)
- **Relacionadas:** ADR-005, ADR-013, ADR-015, ADR-031, doc 17 §3

## Contexto

É preciso separar o estado atual do usuário com o jogo do histórico da jornada. O dono do produto observou em ferramenta de terceiros status falsos inferidos por inatividade ou por % de conquistas, e precisa de uma pausa com contexto ("aguardando a squad") distinta de abandono.

## Decisão

1. `user_games.status` ∈ {`BACKLOG`, `PLAYING`, `ON_HOLD`, `DROPPED`, `COMPLETED`} — **sempre declarado pelo usuário**.
2. `ON_HOLD` tem `hold_reason` ∈ {`WAITING_GROUP` (aguardando grupo), `WAITING_CONTENT` (aguardando atualização/DLC), `TAKING_BREAK` (dando um tempo), `OTHER`} e nota curta opcional (`status_note`). Lista extensível por migration.
3. Toda mudança gera uma linha imutável em `user_game_status_events` (`from_status`, `to_status`, `hold_reason`, `occurred_at`, `local_date`, `origin`). A criação do `user_game` gera o evento inicial.
4. **Qualquer transição declarada é válida.** A máquina de estados define apenas invariantes:
   - o sistema nunca transiciona sozinho;
   - `COMPLETED` exige ao menos uma conclusão ativa (pode ter data `UNKNOWN`);
   - excluir a última conclusão de um jogo `COMPLETED` exige escolher um novo status na mesma operação;
   - replay = `COMPLETED → PLAYING`; "rejogando" é **derivado** (há conclusões e o status é `PLAYING`), sem flag;
   - `hold_reason` só existe com `ON_HOLD`.
5. Status muda apenas via RPC (`set_status`, `complete_game`), que grava coluna e evento na mesma transação.
6. Listas com nomes humanos ("No radar", "Dando uma pausa") são coleções do usuário (doc 07), nunca status.

## Alternativas consideradas

| Alternativa | Por que não |
|---|---|
| Status derivado só dos eventos | filtros e ordenação caros; RLS e índices mais complexos |
| Booleanos (`is_completed`, `is_dropped`) | estados inválidos, sem histórico |
| Sexto status `WAITING_GROUP` | mistura estado com motivo; cada motivo novo viraria status |

## Consequências

- Estatísticas de backlog, pausas e abandono por período vêm dos eventos (ADR-031).
- Conclusão é independente de % de conquistas.
- Integrações só sugerem mudança de status (ADR-017).
- UPDATE direto na coluna `status` é negado ao cliente por grant de coluna.
