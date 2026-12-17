# ADR-066 — XP por marcos de tamanho da biblioteca

- **Status:** APROVADA (emenda das ADR-028 e ADR-050)
- **Data:** 2026-12-17
- **Decisão de origem:** Fase 13, Etapa 13C (pedido do dono em 17/12/2026)
- **Relacionadas:** ADR-028, ADR-050, ADR-061, ADR-064, doc 11

## Problema

"Importação nunca gera XP" (ADR-028) impede o abuso de XP por item importado, mas deixa quem trouxe 137 jogos da Steam sem nenhum reconhecimento: o tamanho da biblioteca que ele montou não conta. O dono quer que **chegar a certos tamanhos** renda XP, venha o jogo de onde vier, sem reabrir a porta para XP por item.

## Decisão

1. **Marco, não item.** Chegar a N jogos na biblioteca rende XP **uma vez por marco**, pela regra `LIBRARY_MILESTONE` (`xp_rules`, fonte `library`). Quantos jogos entraram por importação ou à mão é irrelevante: conta o total de `user_games` fora da lixeira. Continua valendo: **nenhum XP por item importado**. A frase da regra passa a ser "integrações nunca geram XP por item importado; marcos de tamanho da biblioteca, de qualquer origem, podem gerar XP".
2. **Valores** (tabela global `library_milestones`, só leitura para o cliente):

   | Jogos | XP | | Jogos | XP |
   |---:|---:|---|---:|---:|
   | 10 | 10 | | 350 | 100 |
   | 25 | 20 | | 500 | 125 |
   | 50 | 30 | | 750 | 150 |
   | 100 | 50 | | 1000 | 200 |
   | 200 | 75 | | | |

3. **Servidor concede.** `private.grant_xp` continua a única porta de crédito; ganhou `p_amount`, aceito **somente** para `LIBRARY_MILESTONE` e sempre vindo de `library_milestones`. O cliente não tem grant nem execução. A fonte de cada marco é um uuid fixo derivado do limiar, então a unicidade por fonte garante um crédito por marco por usuário.
4. **Quando.** Triggers em `user_games` (INSERT e retorno da lixeira) chamam `private.xp_library_milestones`, uma consulta barata quando nada é novo. Marcos não são compensados: se a biblioteca encolher, o XP fica (o histórico é do que foi alcançado).
5. **Retroativo.** A migration credita, uma vez, os marcos já alcançados por todos os usuários (ex.: 137 jogos = marcos de 10, 25, 50 e 100 = 110 XP). `rebuild_xp` também refaz os marcos.
6. **XP por jogo não muda** (GAME_ADDED 10, teto diário 200 etc.).
7. **Histórico legível:** "Sua biblioteca chegou a 100 jogos".

## Simulação

| Biblioteca | Marcos | XP dos marcos | Nível só com os marcos (`10 × (L² − 1)`) |
|---:|---|---:|---|
| 150 jogos | 10, 25, 50, 100 | 110 | 3 (80 XP; o 4 pede 150) |
| 500 jogos | + 200, 350, 500 | 410 | 6 (350 XP; o 7 pede 480) |
| 1000 jogos | todos | 760 | 8 (630 XP; o 9 pede 800) |

Para comparar, 150 jogos adicionados à mão rendem 1500 XP (10 cada, respeitando o teto diário); os marcos são um reconhecimento, não um atalho: importar 1000 jogos rende 760 XP e nada mais.

## Consequências

- Migration `20261112090000_xp_marcos_biblioteca.sql`; pgTAP `315_xp_marcos_biblioteca`.
- `xp_events.source_type` ganha `library`.
- CLAUDE.md e doc 11 atualizados com a nova redação da regra.
