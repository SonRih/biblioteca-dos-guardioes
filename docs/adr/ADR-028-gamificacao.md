# ADR-028 — Gamificação: ledger de XP, medalhas em tiers e recompensas

- **Status:** APROVADA
- **Data:** 2026-10-08
- **Decisão de origem:** D18 (+ R12)
- **Relacionadas:** ADR-017, ADR-027, ADR-031, doc 17 §4

## Contexto

O produto quer XP, níveis, medalhas da plataforma em tiers e recompensas desbloqueáveis (títulos, bordas de avatar, medalhas em vitrine), sem XP infinito, sem o cliente escolher valores, com auditoria e idempotência, sem grind e sem moeda, loja ou ligas.

## Decisão

1. **XP por ledger:** `xp_events` só recebe inserções. Valores vêm de `xp_rules` (servidor, versionada, com teto diário e regra de unicidade).
2. XP só é concedido pela função `grant_xp(rule_key, source_type, source_id)`, chamada pelas RPCs de domínio. `UNIQUE(user_id, rule_key, source_id)` garante idempotência.
3. **Tetos contam pela data de registro**, não pela data do fato. Editar nunca gera XP. Excluir a fonte gera evento compensatório, não DELETE.
4. **Importação nunca gera XP por item.** (Emenda ADR-066: marcos de tamanho da biblioteca, de qualquer origem, podem gerar XP.)
5. **Níveis:** tabela `levels`; `user_levels` é cache transacional reconstruível. Curva definida na fase de gamificação.
6. **Medalhas da plataforma:** `platform_achievements` + `achievement_tiers` (`BRONZE`, `SILVER`, `GOLD`, extensível) + `user_platform_achievements`. São avaliadas no servidor, de forma idempotente, usando as mesmas agregações da análise de dados (ADR-031). Critérios cumulativos, sem sequência diária obrigatória nem prazo. **Podem considerar dados importados**, registrando a origem em `evidence`. Limiares definidos na fase de gamificação.
7. **Recompensas:** `rewards` (`TITLE`, `AVATAR_BORDER`, `BADGE`) desbloqueadas por nível ou tier; `user_rewards`; equipar (título, borda, vitrine) somente via `equip_reward`, que valida o desbloqueio.
8. **Fora de escopo:** moeda virtual, loja, Premium, ligas e rankings competitivos.

## Alternativas consideradas

| Alternativa | Por que não |
|---|---|
| `profiles.xp += n` | sem auditoria nem idempotência |
| XP calculado no cliente | fraude trivial |
| DSL genérica de regras em JSON | motor complexo e difícil de testar; avaliadores SQL por `criteria_key` bastam |

## Consequências

- O cliente não tem permissão de escrita em nenhuma tabela de gamificação.
- pgTAP prova que inserção direta falha e que repetir a mesma fonte não duplica XP.
- Desbloqueios podem gerar atividade (ADR-035).
