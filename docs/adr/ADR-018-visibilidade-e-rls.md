# ADR-018 — Visibilidade PRIVATE/FRIENDS/PUBLIC e RLS

- **Status:** APROVADA
- **Data:** 2026-10-08
- **Decisão de origem:** D8 (+ R13 quanto ao onboarding)
- **Relacionadas:** ADR-008, ADR-030, ADR-031, ADR-035

## Contexto

Dados privados não podem aparecer por acidente no feed, no perfil ou em consultas públicas. A RLS deve ser a barreira real.

## Decisão

1. Enum `visibility` ∈ {`PRIVATE`, `FRIENDS`, `PUBLIC`}. **Padrão do sistema: `PRIVATE`.**
2. Entidades com visibilidade própria: seções do perfil, biblioteca, `user_games`, conclusões, capturas, momentos, coleções, wishlist, atividades. Entidades sem coluna própria (sessões, snapshots, eventos de status, participantes, conquistas do jogo) **herdam** a do `user_game`.
3. **Visibilidade efetiva = a mais restritiva** entre item, `user_game` e a seção correspondente do perfil (ex.: biblioteca).
4. **Notas privadas** ficam em tabela própria (`user_game_private_notes`), legível só pelo dono, e nunca entram em feed ou perfil.
5. **Tabelas legíveis por terceiros não têm colunas privadas.** A RLS é por linha; dado privado vai para tabela separada, só do dono.
6. **Cartão mínimo do perfil** (nome de usuário, nome de exibição, avatar) é visível a usuários autenticados, para permitir encontrar amigos. Bio e seções seguem a visibilidade configurada; anônimos só veem perfis `PUBLIC`.
7. Funções `can_view(owner_id, visibility, viewer_id)` e `are_friends(a, b)` em `SECURITY DEFINER`, com `search_path` vazio, usadas nas políticas.
8. Toda view usa `security_invoker = true`. Materialized views nunca são expostas pela API.
9. Rebaixar a visibilidade de uma fonte reclassifica as atividades derivadas na mesma transação.
10. Conflito de sincronização em visibilidade resolve para a **mais restritiva**.
11. **Onboarding:** o usuário escolhe explicitamente os padrões, com `FRIENDS` pré-selecionado para biblioteca, conclusões e medalhas. Se não houver escolha, o padrão continua `PRIVATE`.

## Alternativas consideradas

| Alternativa | Por que não |
|---|---|
| Visibilidade só no perfil | grossa demais |
| Listas de acesso por item | complexidade desnecessária agora |
| Público por padrão | viola docs 05 e 17 |

## Consequências

- Testes pgTAP de inventário falham o CI se houver tabela sem RLS ou view sem `security_invoker`.
- Estatísticas de terceiros são calculadas só sobre itens visíveis (ADR-031).
