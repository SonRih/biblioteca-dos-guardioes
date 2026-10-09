# ADR-013 — Conclusões como eventos, datas parciais e ordinal derivado

- **Status:** APROVADA
- **Data:** 2026-10-08
- **Decisão de origem:** D3 (+ R1, R3)
- **Relacionadas:** ADR-006, ADR-012, ADR-014, ADR-031

## Contexto

Cada conclusão precisa preservar data, duração, tipo, modo, nota, observações, participantes, plataforma, origem e capturas. Usuários frequentemente não lembram a data exata de conclusões antigas.

## Decisão

1. Tabela `game_completions`: uma linha por conclusão, ligada a `user_game_id`.
2. **Datas parciais:** `completed_on date NULL` + `date_precision` ∈ {`DAY`, `MONTH`, `YEAR`, `UNKNOWN`}; `UNKNOWN` ⇔ `completed_on IS NULL`. `started_on` opcional com precisão própria.
3. `kind` ∈ {`MAIN`, `MAIN_PLUS_EXTRAS`, `FULL` (100% segundo o usuário), `CHALLENGE`, `OTHER`}; `mode` ∈ {`SOLO`, `COOP_LOCAL`, `COOP_ONLINE`}. Listas extensíveis por migration.
4. **O ordinal não é armazenado.** "1ª, 2ª conclusão" e "primeira × replay" são calculados com `row_number()` por data, para que cadastros retroativos reordenem corretamente.
5. **Sem entidade `playthroughs`** por enquanto. "Tempo até zerar" usa a duração declarada ou, como sugestão, as sessões entre `started_on` e `completed_on`.
6. Integrações nunca criam conclusões; podem sugerir (`origin = SUGGESTION_ACCEPTED` após aceite).

## Alternativas consideradas

| Alternativa | Por que não |
|---|---|
| `completion_count` + `last_completed_at` | perde histórico |
| Entidade `playthroughs` agora | mais complexa; "run abandonada" abre espaço para inferência; reavaliar se houver necessidade real |
| Array JSON em `user_games` | sem constraints, índices ou RLS granular |

## Consequências

- Contar conclusões é contar eventos; "jogos concluídos" é contagem distinta.
- Conclusões sem data aparecem nos totais da vida e em um bucket "sem data" nas estatísticas por período.
- A conclusão é a fonte para XP de conclusão e para a atividade "concluiu" (ADR-028, ADR-035).
