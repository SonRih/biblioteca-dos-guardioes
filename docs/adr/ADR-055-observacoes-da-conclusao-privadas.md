# ADR-055 — Observações da conclusão em tabela própria, só do dono

- **Status:** APROVADA
- **Data:** 2026-10-24
- **Decisão de origem:** Fase 9, decisão 1 do dono (`docs/PROMPT-FASE-9.md`); detalhes técnicos dentro do escopo autorizado
- **Relacionadas:** ADR-013, ADR-018 (item 5), ADR-019, ADR-035 (item 5), doc 04 §6 (emenda), doc 06

## Contexto

O doc 04 definia `game_completions.notes` como "visível junto com a conclusão". Até a Fase 8.5 ninguém era amigo de ninguém e quase toda conclusão era privada, então isso não pesava. Com amizades (Fase 9A), uma conclusão `FRIENDS` passa a ser lida por amigos, e as observações costumam ser texto pessoal ("chorei no final", "joguei com o Leo antes da mudança"). A ADR-018 (item 5) diz que tabelas legíveis por terceiros não têm colunas privadas, e a ADR-035 (item 5), que notas privadas nunca entram no feed.

## Decisão

1. **Tabela `completion_notes` [S]**, 1:1 com a conclusão:
   - `completion_id` → `game_completions` **CASCADE**, `UNIQUE`;
   - `user_id` → `profiles` **CASCADE**, sempre o dono da conclusão (trigger);
   - `body` texto puro, 1–5000;
   - colunas de sincronização (`id` UUID v7, `created_at`, `updated_at`, `row_version`, `server_seq`, `origin`).
2. **Só o dono lê.** A política é `user_id = auth.uid()`. Não há grant para anônimos nem escrita direta do cliente.
3. **Escrita só por RPC:** `save_completion` e `complete_game` mantêm o parâmetro `p_notes` e gravam na tabela nova (`private.set_completion_note`). Texto vazio ou só de espaços **apaga** a linha: não sobra observação vazia.
4. **Lixeira:** a observação não tem lixeira própria. Ela acompanha a conclusão: fica guardada enquanto a conclusão está na lixeira, volta com ela e sai no expurgo pelo `CASCADE`. Não aparece na listagem da lixeira, que mostra a conclusão.
5. **Migração:** as observações existentes foram copiadas (sem espaços nas pontas; vazias ignoradas) e a coluna `game_completions.notes` foi removida na mesma migration (`20261029090000_amizades.sql`).
6. **Cobertura:** `personal_data_registry` (export e exclusão de conta), inventário de grants (`002`), detalhe da conclusão, Hall e o aviso do formulário, que passa a dizer "Só você vê as observações". Nota e duração continuam com a conclusão e seguem visíveis para quem pode vê-la.

## Alternativas consideradas

| Alternativa | Por que não |
|---|---|
| Manter `notes` e esconder por coluna (grant) | a RLS é por linha; um grant por coluna não distingue o dono do amigo |
| Reaproveitar `user_game_private_notes` | é nota do jogo, não da conclusão; replays perderiam a separação |
| Lixeira própria para a observação | não há ação de apagar só a observação; o vazio já a remove |

## Consequências

- Emenda o doc 04 (§6, `game_completions.notes`): a coluna deixa de existir.
- Sincronização offline (Fase 10): a remoção de uma observação é física; a fase define como representar essa exclusão no pull incremental.
- O feed (Fase 9C) nunca lê observações: o payload só tem ids e contagens.
