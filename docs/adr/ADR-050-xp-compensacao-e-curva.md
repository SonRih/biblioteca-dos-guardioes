# ADR-050 — XP: regras, tetos, compensação, reconstrução e curva de níveis

- **Status:** APROVADA
- **Data:** 2026-10-22
- **Decisão de origem:** Fase 8, Etapa 8A (decisão técnica dentro do escopo autorizado)
- **Relacionadas:** ADR-028 (decisão de produto), ADR-012, ADR-013, ADR-017, ADR-019, ADR-031, ADR-035, ADR-038, doc 04 §10, doc 11

## Contexto

A ADR-028 define o XP por ledger, concedido só pelo servidor, idempotente, com tetos pela data de registro, sem XP de importação e com compensação na exclusão. Ficaram para a fase de Gamificação: os valores, os tetos, o que acontece ao restaurar da lixeira, como reprocessar o histórico que já existe e a curva de níveis.

## Decisão

### 1. Regras iniciais (`xp_rules`)

| `rule_key` | Quando | XP | Teto diário (XP) | ≈ por dia |
|---|---|---|---|---|
| `GAME_ADDED` | jogo entra na biblioteca | 10 | 200 | 20 jogos |
| `GAME_STARTED` | primeira vez em `PLAYING` (inclusive como status inicial) | 20 | 100 | 5 jogos |
| `SESSION_LOGGED` | sessão de **15 min ou mais** | 15 | 60 | 4 sessões |
| `COMPLETION` | primeira conclusão registrada do jogo | 150 | 450 | 3 |
| `REPLAY_COMPLETED` | conclusão registrada quando o jogo já tinha outra | 100 | 300 | 3 |
| `MOMENT` | momento ou marco | 15 | 75 | 5 |
| `CAPTURE` | captura enviada | 10 | 50 | 5 |
| `COLLECTION_CREATED` | lista criada | 20 | 40 | 2 |

- Todas são `PER_SOURCE`: no máximo um crédito por fonte.
- A conclusão vale mais porque é o centro do produto (doc 17).
- Os tetos cabem num dia normal e num primeiro dia de cadastro (até 20 jogos e 3 conclusões). Eles só cortam o lançamento em massa. Nada exige voltar no dia seguinte: não há sequência nem bônus diário.
- "Replay" é decidido pela ordem de **registro**: existe outra conclusão do mesmo `user_game` registrada antes (na lixeira ou não). A ordem é a mesma ao vivo e no `rebuild_xp`. O ordinal exibido continua derivado pela data do fato (ADR-013) e não muda nada aqui.
- Regras nunca são apagadas, só desativadas (`active = false`). Mudar um valor é migration nova com `version + 1`. O ledger guarda o valor creditado, e a mudança não altera o passado.

### 2. Quem concede

- `private.grant_xp(user_id, rule_key, source_type, source_id, at)` é a **única** porta de crédito. O valor vem sempre de `xp_rules`, e o cliente não tem grant em nenhuma tabela de gamificação nem execução nas funções.
- A ADR-028 diz "chamada pelas RPCs de domínio". Sessões, momentos, capturas e listas, porém, entram por INSERT com grants por coluna, e não por RPC. Por isso a chamada fica em **triggers `AFTER INSERT`** nas tabelas de fonte. Eles rodam na mesma transação da escrita, por qualquer caminho, inclusive o das RPCs (`add_to_library`, `save_completion`, `set_status`, `convert_wishlist_item`), e o cliente não tem como contorná-los.
- **Nunca geram XP:** (emenda ADR-066: os marcos de tamanho da biblioteca são a única exceção, concedidos por `private.xp_library_milestones`, não por item)
  - `origin` diferente de `MANUAL` e sessão com `source = IMPORT`;
  - UPDATE de qualquer tipo (edição), porque não há trigger de UPDATE que credite;
  - mudança de status que não seja a primeira em `PLAYING` (a unicidade por fonte barra as demais);
  - fusão, que move linhas por UPDATE e não insere fonte nova. O `user_game` descartado vai para a lixeira e perde o XP dele;
  - "Comprei": o crédito vem do jogo adicionado pelo `add_to_library`, uma vez só;
  - conquistas do jogo (doc 07), que não estão entre as regras iniciais.

### 3. Teto diário pela data de registro

O teto soma os **créditos originais** da regra (`amount > 0` sem `voids_event_id`) na **data local de registro** (`xp_events.local_date`, no fuso do usuário no momento do crédito), e não na data do fato. Cadastrar 100 conclusões retroativas hoje rende no máximo 3 créditos de conclusão hoje. O crédito que não cabe no teto **não acontece**. Ele não fica pendente nem acontece depois, e o `rebuild_xp` toma a mesma decisão. Uma compensação não libera teto: apagar e criar de novo no mesmo dia não rende mais.

### 4. Lixeira: compensação e restauração

Três formas de evento no ledger:

| Forma | `amount` | `voids_event_id` |
|---|---|---|
| crédito | `+valor da regra` | NULL |
| compensação | `−valor` | o crédito (ou a restauração) anulado |
| restauração | `+valor` | a compensação anulada |

- Fonte para a lixeira (por `trash_item`, `trash_collection`, lixeira do jogo inteiro ou fusão) → trigger `AFTER UPDATE OF deleted_at` grava uma **compensação** para cada evento vivo da fonte. O `user_game` leva o XP de `GAME_ADDED` e `GAME_STARTED`, e cada filho na lixeira leva o seu.
- Restaurar (`restore_trash`) → **restauração**, que anula a compensação.
- **Unicidade:**
  - `UNIQUE(user_id, rule_key, source_id) WHERE amount > 0 AND voids_event_id IS NULL`: um crédito original por fonte. O doc 04 dizia só `WHERE amount > 0`; a restauração precisa ficar de fora, então o índice foi ajustado;
  - `UNIQUE(voids_event_id)`: cada evento é anulado no máximo uma vez.

  Com as duas, a cadeia de uma fonte alterna crédito → compensação → restauração → compensação…, e o **líquido de uma fonte é sempre 0 ou o valor creditado**, por mais que se repita lixeira → restaurar.
- O **expurgo físico não mexe no ledger**: `xp_events` não tem FK para as fontes. A compensação já foi gravada quando o item foi para a lixeira.
- `voids_event_id` usa `NO ACTION`, e não `RESTRICT`: ninguém apaga um evento anulado sozinho, mas a exclusão de conta apaga o ledger inteiro num só comando, e o `RESTRICT` falharia no meio dele.

### 5. Níveis e o cache

- `levels(level, xp_required)` com a curva abaixo, de 1 a 100.
- `user_levels(user_id, total_xp, level, updated_at)` é **cache**: soma do ledger e o nível correspondente, atualizados na mesma transação de cada evento.
- Uma compensação pode baixar o nível. O nível é o retrato honesto do XP líquido.
- `user_level_ups` [E] guarda **a primeira vez** que cada nível foi alcançado (`UNIQUE(user_id, level)`, com o evento que cruzou o limiar e a data). Cair e voltar não grava de novo. É a fonte com data para a atividade `LEVEL_UP` da Fase 9 (ADR-035) e para as recompensas por nível da 8C, que não são revogadas.

### 6. Histórico existente: `private.rebuild_xp(user_id)`

- Só `service_role` ou migration. Apaga o ledger, os `user_level_ups` e o cache do usuário, sob a flag local `app.xp_rebuild`: é a única exceção à imutabilidade, no mesmo molde da fusão. Depois reprocessa as fontes `MANUAL` existentes **pela ordem de `created_at`**, aplicando as mesmas regras e os mesmos tetos pela data de registro. As fontes que estão na lixeira recebem crédito e compensação, na data de `deleted_at`.
- Os eventos reconstruídos levam o `created_at` da fonte, e o histórico mostra quando a coisa aconteceu de fato.
- Roda uma vez na migration, para todos os usuários. O pgTAP prova que, depois de uma sequência de créditos, lixeira e restauração, `rebuild_xp` reproduz exatamente o `user_levels`.
- **Limite conhecido:**
  - uma sessão criada com menos de 15 min e editada depois para mais não rende XP ao vivo (edição não credita), mas rende no `rebuild`, que só vê o valor atual;
  - depois de uma fusão, o `rebuild` olha os eventos de status já movidos para o `user_game` mantido;
  - um teto contado num fuso diferente do atual também pode cair em outro dia.

  São casos raros, o `rebuild` não é rodado em produção sem motivo, e o resultado dele é o valor que vale.

### 7. Curva

`xp_required(L) = 10 × (L² − 1)`: o nível 2 pede 30 XP, e cada nível pede 20 XP a mais que o anterior (`ΔL = 10 × (2L + 1)`). Começa rápido (um jogo adicionado e começado já sobe de nível) e desacelera devagar, sem paredes.

| Nível | XP total | Para o próximo |
|---|---|---|
| 2 | 30 | 50 |
| 3 | 80 | 70 |
| 5 | 240 | 110 |
| 10 | 990 | 210 |
| 12 | 1 430 | 250 |
| 15 | 2 240 | 310 |
| 20 | 3 990 | 410 |
| 30 | 8 990 | 610 |
| 50 | 24 990 | 1 010 |
| 100 | 99 990 | — |

A simulação com os dados locais está no item 8.

### 8. Simulação

Medido no Supabase local em 2026-10-22, pelos triggers ao vivo (iguais ao `rebuild_xp`). O cenário "registrado ao jogar" recalcula com os mesmos tetos, usando a data do fato como data de registro.

| Cenário | Biblioteca | XP | Nível |
|---|---|---|---|
| Demo (`pnpm seed:demo`), tudo cadastrado num dia | 17 jogos, 6 começados, 307 sessões, 5 conclusões, 6 momentos, 5 capturas, 3 listas | 1 045 | **10** |
| Demo, registrado ao jogar (312 dias com atividade) | a mesma | 5 755 | 24 |
| Carga (`pnpm stats:load`), tudo num dia | 400 jogos, 8 000 sessões, 600 conclusões, 400 momentos | 1 185 | 10 |
| Carga, registrada ao jogar (1 947 dias, ~10 anos) | a mesma | 139 320 | 100 (teto) |

- Quem traz a biblioteca do demo chega ao nível 10 **no primeiro dia**. Os tetos cortam as 307 sessões e as conclusões além de 3, e o nível 10 já é dois dígitos baixos, sem precisar de meses.
- Registrando no ritmo em que joga, a mesma pessoa passa de 20 em um ano.
- A carga mostra que o lançamento em massa não compra nível: 400 jogos e 600 conclusões num dia rendem quase o mesmo que o demo.
- Uma década de jogo pesado chega ao nível 100. É um teto honesto para uma vida de jogador; se for preciso, níveis acima de 100 vêm por migration, sem mudar o passado.

## Alternativas consideradas

| Alternativa | Por que não |
|---|---|
| XP pelas RPCs, uma a uma | sessões, momentos, capturas e listas entram por INSERT direto; um caminho esquecido daria XP fora da regra ou nenhum XP |
| Restaurar sem evento (apagar a compensação) | ledger só recebe inserções (ADR-028) |
| Restauração reusando o índice `WHERE amount > 0` | colidiria com o crédito original; a restauração precisa de `voids_event_id` e fica fora do índice |
| Crédito parcial quando o teto quase acabou | valores fracionados confundem o histórico; o teto é em créditos inteiros |
| Curva exponencial | paredes no meio do caminho e cara de grind (doc 17) |
| Nível nunca cai | o cache deixaria de ser a soma do ledger; a data da primeira vez fica em `user_level_ups` |

## Consequências

- Sem grants de escrita para clientes. Leitura: o próprio ledger, o próprio nível e os próprios `user_level_ups`, mais as tabelas globais `xp_rules` e `levels`.
- `xp_events`, `user_levels` e `user_level_ups` entram no `private.personal_data_registry` (export e exclusão por CASCADE de `profiles`).
- O doc 04 §10 ganha `xp_events.local_date`, o índice de unicidade ajustado e `user_level_ups`.
