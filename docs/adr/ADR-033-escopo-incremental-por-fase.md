# ADR-033 — Escopo incremental por fase

- **Status:** APROVADA
- **Data:** 2026-10-08
- **Decisão de origem:** ajuste 2.3
- **Relacionadas:** doc 04, doc 13

## Contexto

D1–D21 descrevem o mapa completo da arquitetura. Construir tudo de uma vez aumenta o risco e atrasa a primeira entrega útil.

## Decisão

1. A arquitetura D1–D21 é o mapa; **cada fase constrói só o necessário**.
2. A migration da Fase 1 cria as tabelas do **núcleo e da jornada**: catálogo (plataformas, gêneros, jogos, refs, relações), conta (perfis, configurações, papéis), `user_games`, plataformas do jogo, notas privadas, eventos de status, sessões, snapshots de tempo, conclusões, participantes por nome, momentos, capturas, conquistas do jogo (manuais) e fusões — com **todas as colunas exigidas pelas ADR-029 e ADR-031**.
3. Tabelas de gamificação, social, integrações, wishlist, coleções e rollups entram por migrations nas próprias fases.
4. Cada fase entrega uma fatia funcional ponta a ponta e testada antes da próxima.

## Alternativas consideradas

| Alternativa | Por que não |
|---|---|
| Criar o schema completo na Fase 1 | tabelas sem uso, RLS não exercitada, mais superfície de erro |
| Criar colunas só quando a tela precisar | obrigaria migrations destrutivas em dados históricos (ex.: `local_date`, `date_precision`) |

## Consequências

- O doc 04 marca a fase de cada tabela.
- Colunas que dependem de tabelas futuras (ex.: `game_achievement_id`, `integration_account_id`) entram junto com essas tabelas.
