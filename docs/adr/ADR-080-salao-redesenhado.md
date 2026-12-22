# ADR-080 — Salão dos Heróis redesenhado e nível de parceria

- **Status:** APROVADA
- **Data:** 2026-12-22
- **Decisão de origem:** Fase 14.4 (`docs/PROMPT-FASE-14.4.md`), Etapa 14.4C; decisões do dono em 19/12/2026
- **Relacionadas:** ADR-028 (sem moeda nem recompensas fora do ledger), ADR-071 (companheiros), ADR-079 (foto do herói), doc 18 regra 35

## Contexto

O dono trouxe uma referência visual feita com IA (amigo em destaque, cards, "nível de amizade 98%", online/offline, atividade de amigos). Aqui o Salão é **de quem joga com o dono**, quase sempre sem conta no app, e privado.

## Decisão

1. **Herói em destaque:** o que o dono fixar (no máximo um; `companions.pinned_at` com índice único parcial); sem fixado, o de mais jogos diferentes zerados juntos nos últimos 12 meses.
2. **Nível de parceria** por **jogos diferentes zerados juntos** (decisão do dono): Conhecido (1) · Companheiro (3) · Parceiro de batalha (8) · Aliado lendário (15) · Irmão de jornada (30), com a barra até a próxima faixa. Constante do domínio (`partnership.ts`), derivada e recalculável; **sem XP, medalha nem notificação**.
3. **Números da parceria:** heróis, jogos zerados com alguém, tempo para zerar junto (só o informado, com a contagem) e taxa de co-op (conclusões juntos com data ÷ conclusões com data, com o denominador à vista).
4. **Últimos zeramentos juntos:** os 5 mais recentes, só com dados do dono.
5. **Fora:** presença online (seria coletar dado novo, e a maioria nem usa o app), nível de jogador de terceiros (nível só no perfil do próprio dono), porcentagem de amizade e artes de terceiros.
6. RPCs: `set_companion_pinned`, `list_companions` (recriada com destaque, primeiro zeramento, jogos em 12 meses e tempo junto) e `companion_overview`. A regra de "junto" fica numa função privada única (`private.companion_completion_pairs`).

## Consequências

- Migration `20261130090000_salao_redesenho.sql`. pgTAP `332_salao_redesenho`.
- Os números do Salão ainda não abrem a lista de jogos (regra 31): pendência para uma fase curta, junto com a dificuldade na página do herói.
