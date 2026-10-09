# ADR-016 — Playtime por fonte e política de total

- **Status:** APROVADA
- **Data:** 2026-10-08
- **Decisão de origem:** D6 (+ R2)
- **Relacionadas:** ADR-017, ADR-031

## Contexto

O tempo de jogo pode vir de várias origens (manual, sessões, Steam, GOG, Epic, Playnite). Um campo único perde a origem e permite que integrações destruam dados manuais. O usuário deve ter tempo registrado sem nenhuma integração.

## Decisão

1. **Sessões** (`game_sessions`): intervalos datados e aditivos (`local_date`, `duration_seconds`, início opcional).
2. **Snapshots por fonte** (`playtime_snapshots`): "a fonte X reportou T em Y". Histórico mantido, no máximo um por dia por fonte. O total declarado à mão é um snapshot com `source = MANUAL`.
3. **Total exibido = soma por padrão**, com detalhamento abaixo do total:
   `total = Σ sessões + Σ (snapshot mais recente de cada fonte incluída)`.
   Exemplo: *Just Cause 3 — Total 30h · Steam 20h · Epic 10h*. Cópias em lojas diferentes são somadas.
4. **Fontes agregadoras** (Playnite) ficam excluídas automaticamente quando houver snapshot de uma fonte específica para o mesmo jogo, para evitar dupla contagem.
5. O usuário pode **desmarcar** qualquer fonte (e forçar a inclusão de uma agregadora): `user_games.excluded_playtime_sources[]` e `user_games.forced_playtime_sources[]`.
6. Quando uma fonte de integração aparece para um jogo que já tem total `MANUAL` ou sessões, a UI avisa sobre possível dupla contagem e sugere desmarcar; nada é desmarcado automaticamente.
7. Integrações escrevem **somente** snapshots da própria fonte. Nunca editam sessões, o total manual ou as preferências de inclusão.

## Alternativas consideradas

| Alternativa | Por que não |
|---|---|
| Campo único `playtime` | perde origem; sobrescrita |
| Só sessões | exige controle perfeito de horas |
| Máximo entre fontes | subestima quem tem o jogo em duas lojas |

## Consequências

- O total é calculado, nunca armazenado como verdade.
- Apenas sessões e deltas entre snapshots têm data; tempo sem data nunca é rateado por período (ADR-031).
- `duration_seconds` tem limite (1 s a 24 h) para conter abuso e erros.
