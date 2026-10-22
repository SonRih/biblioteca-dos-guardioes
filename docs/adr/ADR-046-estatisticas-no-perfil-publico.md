# ADR-046 — Estatísticas no perfil público e leitura anônima

- **Status:** APROVADA
- **Data:** 2026-10-23
- **Decisão de origem:** Fase 6, Etapa 6C (ajuste da revisão da 6A: o perfil público deve seguir a escolha do dono)
- **Relacionadas:** ADR-018, ADR-030, ADR-037, ADR-038, ADR-043 (item 1, ajustado aqui), doc 05, doc 18 §10

## Contexto

A ADR-043 deixou as RPCs de estatística só para `authenticated`. Com isso, um dono que marca "Estatísticas: Público" teria as estatísticas escondidas de quem visita o perfil sem conta, o que contraria a escolha dele. O perfil público (`/u/:username`) e a pré-visualização "como visitante" usam o papel `anon`.

## Decisão

1. **`anon` executa só `stats_overview` e `activity_heatmap`**, que são o que o perfil público mostra (números do ano e mapa de atividade). Resumo do ano, rankings, marcos, distribuições, backlog, séries e conclusões detalhadas continuam só para `authenticated`.
2. **Quem decide continua sendo o banco.** `private.stats_owner` exige `p_user_id` (sem sessão não há "minhas" estatísticas) e `can_view(dono, stats_visibility, null)`, que para anônimo só aceita `PUBLIC`. `FRIENDS` e `PRIVATE` devolvem `42501`.
3. **Só o que é público entra no cálculo.** As RPCs são `SECURITY INVOKER`: a RLS de `user_games`, sessões, snapshots, conclusões e eventos (que já tinham `SELECT` para `anon` sob `can_view`) limita o cálculo aos itens visíveis. A cadeia é a mesma da biblioteca (item → jogo → seção). Para isso, `anon` recebe `EXECUTE` nos auxiliares `private.stats_*` e em `public.playtime_breakdown` (invoker, sob a RLS), e `SELECT` em `v_journey_events` (`security_invoker`).
4. **Inventário:** a allowlist de funções para `anon` (pgTAP 001) e o retrato de grants (pgTAP 002) passam a listar essas exceções. O teste 182 cobre anônimo com `PRIVATE`, `FRIENDS` e `PUBLIC` e as RPCs que continuam negadas.
5. **Na tela:** a seção "Estatísticas" do perfil público mostra os números do ano e o mapa de atividade quando a RPC responde. Com `42501`, mostra o mesmo espaço discreto das outras seções, sem dizer qual é a configuração do dono.

## Alternativas consideradas

| Alternativa | Por que não |
|---|---|
| Manter só `authenticated` (documentar) | contraria a escolha explícita do dono e a pré-visualização "como visitante" mentiria |
| Liberar todas as RPCs para `anon` | aumenta a superfície (consultas mais pesadas, `anon` tem `statement_timeout` de 3 s) sem uso na tela |
| RPC `SECURITY DEFINER` dedicada ao perfil público | duplicaria a RLS (mesmo motivo da ADR-043) |

## Consequências

- Visitantes anônimos podem chamar duas RPCs agregadas, limitadas pelo timeout do papel `anon` e pelo rate limit do gateway. Se houver abuso, cachear o agregado público.
- Nomes de quem jogou junto continuam fora (a RLS de `completion_participants` não libera para terceiros).
