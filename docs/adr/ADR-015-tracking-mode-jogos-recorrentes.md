# ADR-015 — `tracking_mode` para jogos recorrentes

- **Status:** APROVADA
- **Data:** 2026-10-08
- **Decisão de origem:** D5 (+ R1 para `moment.type`)
- **Relacionadas:** ADR-007, ADR-012

## Contexto

O mesmo jogo pode ser vivido de formas diferentes (GTA V história × GTA Online; Minecraft com ou sem "zerar"). Uma flag global no catálogo decidiria pelo usuário.

## Decisão

1. `user_games.tracking_mode` ∈ {`STORY`, `OPEN_ENDED`}, declarado pelo usuário e mutável. O catálogo oferece apenas uma sugestão (`games.tracking_hint`).
2. `OPEN_ENDED` esconde o fluxo de conclusão na UI, mas não o proíbe.
3. Marcos de jogos abertos são `game_moments` com `type = MILESTONE`. Tipos de momento: `MOMENT`, `MILESTONE`, `FUNNY`, `OTHER` (extensível).
4. Todos os status continuam válidos; `COMPLETED` continua exigindo conclusão.

## Alternativas consideradas

| Alternativa | Por que não |
|---|---|
| `games.is_recurring` global | erra em jogos híbridos |
| Tabelas separadas para recorrentes | duplica sessões, momentos e estatísticas |
| Status `ONLINE`/`RECURRING` | mistura modo com estado |

## Consequências

- Nenhuma coluna de conclusão é obrigatória.
- Estatísticas de jogos abertos focam tempo, atividade e marcos (ADR-031).
