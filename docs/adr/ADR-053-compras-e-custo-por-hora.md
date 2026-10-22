# ADR-053 — Compras por cópia e custo por hora

- **Status:** APROVADA
- **Data:** 2026-10-22
- **Decisão de origem:** Fase 8.5, Etapa 8.5C (ideia aprovada pelo dono a partir do doc 20; detalhes técnicos dentro do escopo autorizado)
- **Relacionadas:** ADR-016 (tempo por fonte), ADR-018, ADR-019, ADR-031, ADR-034, ADR-048, doc 04 (R2), doc 18, doc 20

## Contexto

Hoje o preço pago só existe no `paid_amount` do "Comprei" da wishlist. O dono quer saber quanto pagou em cada jogo e quanto cada hora custou, como no SteamDB. O preço pago é da **cópia**, e um jogo pode ter várias (Steam e Epic, por exemplo; doc 04, R2). Valores pagos são assunto privado.

## Decisão

1. **`game_purchases` [S]**:
   - `user_game_id` → `user_games` **CASCADE**;
   - `platform_id` → `platforms` **SET NULL** (a loja ou plataforma da cópia) e `store` (texto livre ≤ 80, para lojas fora do catálogo de plataformas);
   - `amount numeric(10,2) ≥ 0` (0 = grátis ou brinde) e `currency` (ISO de 3 letras, `BRL` por padrão);
   - `purchased_on` + `purchased_precision` (data parcial, doc 04 §2.4);
   - `note` (≤ 280), `origin` e as colunas de sincronização e lixeira;
   - `wishlist_item_id` → `wishlist_items` **SET NULL**, único quando preenchido: a compra que nasceu do "Comprei".
2. **Privado do dono.**
   - A política de leitura é só `user_id = auth.uid()`: nenhum terceiro, nem o anônimo, lê, qualquer que seja a visibilidade do jogo;
   - nada de preço no perfil público;
   - entra no `personal_data_registry`.
3. **Escrita:**
   - INSERT e UPDATE por colunas pelo dono, com coerência de dono e pai (trigger) e sem filho sob jogo na lixeira;
   - a lixeira usa `trash_item('purchase')`, e o jogo na lixeira leva as compras dele no mesmo lote (trigger, como as entradas de lista);
   - `restore_trash`, `purge_expired_trash` e `list_trash` conhecem a compra.
4. **"Comprei":**
   - `convert_wishlist_item` passa a criar a compra quando há `paid_amount`, com a plataforma escolhida, a moeda do item e a data de hoje (`DAY`);
   - a migration copia os `paid_amount` já existentes para compras, de forma **idempotente** (`ON CONFLICT` no `wishlist_item_id`), datadas pelo `converted_at`;
   - o `paid_amount` do item continua como registro do "Comprei".
5. **XP:** compras não geram XP (não há trigger de crédito).
6. **Estatística: `stats_cost_per_hour(p_from, p_to)`** (invoker, só do próprio usuário). Regras numeradas no doc 18 (§4, regras 14 a 18):
   - as **horas** do jogo são o tempo total pela política da ADR-016 (soma das fontes incluídas, `playtime_breakdown`). O custo do jogo é a soma das compras ativas na moeda do usuário;
   - **custo por hora = custo ÷ horas**, só quando há os dois. Custo 0 aparece como **grátis** e fica fora da média e dos rankings. Abaixo de 1 h, aparece como **pouco tempo jogado**, nunca um R$/h absurdo, e também fica fora;
   - **custo médio por hora** = Σ custo ÷ Σ horas dos jogos que entram;
   - **gasto por ano** pela data da compra com precisão: `UNKNOWN` só entra no total da vida (regra 2). O período `p_from`/`p_to` filtra o gasto pelas mesmas regras de período (`fits_period`);
   - os rankings **"valeram cada centavo"** (menor R$/h) e **"ainda não se pagaram"** (maior R$/h) mostram até 5 jogos cada;
   - compras em outra moeda não são convertidas: ficam fora das somas e aparecem contadas à parte.
7. **Tela:**
   - seção "Compras" na página do jogo (adicionar, editar e remover com desfazer) e o cartão "Você pagou R$ 49,90 · 37 h · R$ 1,35/h";
   - na biblioteca, o filtro "Sem preço informado";
   - nas Estatísticas, a visão "Custo por hora".

## Alternativas consideradas

| Alternativa | Por que não |
|---|---|
| Preço em `user_games` | uma cópia só; e `user_games` é legível por terceiros (ADR-018: tabela legível por terceiros não tem coluna privada) |
| Converter moedas | exige fonte de câmbio datada; fora do escopo |
| R$/h com menos de 1 h | números absurdos (R$ 200/h por 15 min) |

## Consequências

- O doc 04 ganha `game_purchases` e o doc 18 ganha as regras 14 a 18 e a RPC.
- Integrações de preço (Fase 11) gravam em `price_observations`, nunca em compras: o que o usuário pagou é declarado.
