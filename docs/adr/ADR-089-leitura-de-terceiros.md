# ADR-089 — O que terceiros leem: só colunas públicas

- **Status:** APROVADA (dono, 24/12/2026: aprovou a análise de segurança e as correções dela)
- **Relacionadas:** ADR-018 (visibilidade), ADR-030 (segurança), ADR-053 (compras privadas), ADR-055 (observações privadas)

## Contexto

Uma auditoria aplicou as migrations num Postgres limpo e consultou o banco como visitante anônimo,
com tudo público. As linhas certas saíam, mas inteiras:

- **`wishlist_items`:** com a wishlist pública, qualquer pessoa lia `paid_amount`, a faixa de preço
  aceita e a anotação. A tela nunca pedia esses campos, mas a API os entregava. Contraria a ADR-053
  ("valores pagos são assunto privado") e a regra "tabelas legíveis por terceiros não têm colunas
  privadas".
- **`game_sessions`:** com o jogo público, saía a anotação da sessão, sem nenhum aviso no formulário.

A RLS decide **linhas**; coluna privada em tabela legível por terceiros sempre vaza.

## Decisão

1. **Wishlist:** `wishlist_items` passa a ser legível só pelo dono. O perfil público usa
   `public_wishlist(user_id)`, que devolve título, capa e data do que a visibilidade libera. Jogo
   manual do dono não sai por ela.
2. **Anotação da sessão:** vai para `game_session_notes`, só do dono. A escrita continua por
   `game_sessions.note` (formulário, cronômetro e fila offline não mudam): um gatilho guarda o texto
   na tabela nova e esvazia a coluna.
3. **Teste de regressão:** `339_leitura_de_terceiros` repete o ataque com anônimo e com outra conta.
4. **Transição:** o site funciona antes e depois da migration. Antes dela, a wishlist do perfil
   público aparece vazia (melhor do que vazar).

## O que continua visível, de propósito

Com o jogo e a biblioteca públicos, terceiros veem as sessões (data, duração e horário de início). As
estatísticas públicas dependem delas. Quem não quer mostrar isso usa a visibilidade do jogo ou da
biblioteca. Revisar se um dia o app abrir para mais gente.

## Consequências

- Coluna privada nova nunca entra em tabela que terceiros leem: vai para tabela só do dono ou sai por
  função que escolhe as colunas.
- Mais três índices de chave estrangeira.
