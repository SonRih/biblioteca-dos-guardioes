# ADR-011 — Catálogo único com escopo, referências externas e fusão auditada

- **Status:** APROVADA
- **Data:** 2026-10-08
- **Decisão de origem:** D1 (+ R8)
- **Relacionadas:** ADR-003, ADR-004, ADR-017, ADR-027

## Contexto

O sistema precisa de um catálogo global de jogos que usuários comuns não consigam poluir, mas o cadastro manual deve funcionar sempre: sem API, sem conta externa e sem o jogo existir no catálogo. Também é preciso evitar duplicatas ("Resident Evil 4", "Resident Evil 4 Remake", "Resident Evil 4 (2005)") sem depender apenas do título.

## Decisão

1. **Uma única tabela `games`** representa o catálogo e os jogos manuais:
   - `owner_user_id IS NULL` → item do catálogo global, escrito apenas pelo servidor (Edge Function/service role) ou por curador via RPC;
   - `owner_user_id = <usuário>` → jogo manual com escopo daquele usuário.
2. **Referências externas não são identidade.** `game_external_refs(game_id, source, external_id)` com `UNIQUE(source, external_id)`; só itens de catálogo têm refs.
3. **Edições e versões são jogos relacionados**, não duplicatas: `game_relations` com `REMAKE_OF`, `REMASTER_OF`, `PORT_OF`, `EDITION_OF`, `SEQUEL_OF` (lista extensível por migration). "RE4 (2005)" é apenas o título de exibição do original.
4. **Matching em três níveis:**
   1. ref externa idêntica → vínculo automático;
   2. título normalizado + similaridade (trigram) + ano + plataforma → **sugestão**;
   3. decisão final sempre do usuário.
5. **Fusão manual → catálogo** por função atômica `merge_game`, registrada em `game_merges` e reversível. Ela reaponta `user_games.game_id`; os eventos da jornada apontam para `user_game_id` e não se movem. Se o usuário já tiver um `user_game` do jogo de destino, a função exige escolher qual manter e reatribui os eventos do descartado ao mantido na mesma transação (exceção explícita e auditada).
6. **Curadoria:** no início, o dono do produto é o único curador (papel `CURATOR`). Usuários comuns não editam o catálogo; propostas de correção ficam para fase futura.
7. Itens de catálogo são criados **sob demanda** (quando alguém adiciona o jogo a partir do IGDB), nunca por importação em massa do IGDB.

## Alternativas consideradas

| Alternativa | Por que não |
|---|---|
| Tabelas separadas `games` e `user_custom_games` | FK polimórfica em `user_games`, UNION em toda consulta e estatística, tabela duplicada |
| Catálogo aberto (wiki) | vandalismo, duplicatas, custo de moderação |
| ID do IGDB como PK | viola ADR-003/004; manual impossível sem API |

## Consequências

- RLS de `games` com dois casos: catálogo legível por todos (inclusive anônimos, pois perfis públicos exibem jogos); jogo manual legível pelo dono e por quem puder ver um `user_game` que o referencia.
- Fusão errada é mitigada por `game_merges` (reversão).
- Vários usuários podem ter manuais do mesmo jogo antes de ele existir no catálogo; cada um funde quando quiser.
- Histórico e estatísticas não são afetados por fusões (ADR-027, ADR-031).
