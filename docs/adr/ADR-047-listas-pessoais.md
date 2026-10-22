# ADR-047 — Listas pessoais (coleções)

- **Status:** APROVADA
- **Data:** 2026-10-24
- **Decisão de origem:** Fase 7, Etapa 7A (decisão técnica dentro do escopo autorizado)
- **Relacionadas:** ADR-012, ADR-018, ADR-019, ADR-020, ADR-027, doc 04 §9 e §14, doc 16

## Contexto

O doc 04 §9 define `collections` e `collection_games`, mas deixa em aberto a visibilidade padrão, a capa, a ordem, a lixeira e o efeito da lixeira e da fusão de jogos sobre as listas.

## Decisão

1. **Só organização.** Listas não mudam status, conclusões nem nada da jornada (ADR-012). Nenhum trigger de lista toca `user_games`.
2. **Visibilidade.** Padrão = `default_game_visibility` do usuário (não há uma configuração própria para listas; uma lista mostra jogos da biblioteca). Efetiva = a mais restritiva entre a lista e a seção "biblioteca". Cada jogo da lista ainda passa por `can_view_user_game`: quem vê uma lista pública só vê nela os jogos que pode ver.
3. **Capa.** `cover_user_game_id` (acréscimo ao doc 04): nula = colagem automática das 4 primeiras capas; preenchida = capa do jogo escolhido, que precisa ser do próprio usuário.
4. **Ordem manual.** `position` contínua; `add_to_collection` põe no fim (com trava da lista) e é idempotente; `reorder_collection` recebe a lista completa dos jogos e recusa ordem incompleta (`22023`).
5. **Lixeira.** O cliente não apaga nem marca `deleted_at`: `trash_collection` manda a lista e os itens num lote; `remove_from_collection` tira um jogo (o lote permite desfazer pelo aviso na tela). Um `user_game` que vai para a lixeira (por `trash_item` ou pela fusão) leva junto as próprias entradas de lista no mesmo lote, e `restore_trash` as traz de volta. Uma entrada não volta se o mesmo jogo já foi readicionado à lista. `restore_trash`, `purge_expired_trash` e `list_trash` passam a conhecer as listas, e a lixeira mostra a lista pelo nome.
6. **Fusão de jogos.** Quando o usuário tem os dois registros e um é descartado, as entradas de lista do descartado vão para a lixeira com ele; "reverter fusão" as restaura. Elas não são copiadas para o mantido: é um caso raro e o usuário readiciona com um clique.
7. **LGPD.** As duas tabelas entram no registro de dados pessoais (exportação e exclusão por CASCADE).

## Alternativas consideradas

| Alternativa | Por que não |
|---|---|
| Configuração própria `default_collection_visibility` | mais uma opção nas configurações sem pedido do produto; o padrão dos jogos é o que o usuário já escolheu para a biblioteca |
| `DELETE` direto pelo cliente | contraria a lixeira de 30 dias (ADR-019) |
| Mover as entradas de lista para o jogo mantido na fusão | exigiria regravar `merge_game`/`revert_merge` para um caso raro |

## Consequências

- Uma lista "Público" com a biblioteca "Só eu" continua invisível: a interface avisa ao escolher a visibilidade.
- Novas tabelas filhas de `user_games` com lixeira precisam entrar no trigger e em `restore_trash`.
