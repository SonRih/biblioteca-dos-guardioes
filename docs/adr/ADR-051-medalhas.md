# ADR-051 — Medalhas da plataforma: catálogo, limiares, avaliação e evidência

- **Status:** APROVADA
- **Data:** 2026-10-22
- **Decisão de origem:** Fase 8, Etapa 8B (decisão técnica dentro do escopo autorizado)
- **Relacionadas:** ADR-028 (decisão de produto), ADR-031 (mesmas agregações da análise de dados), ADR-050, doc 04 §10, doc 11, doc 17 §4, doc 18

## Contexto

A ADR-028 define medalhas em tiers (`BRONZE`, `SILVER`, `GOLD`), avaliadas no servidor de forma idempotente, com as agregações da análise de dados, critérios cumulativos, sem prazo nem sequência, e com dados importados registrados em `evidence`. Ficaram para a fase: o catálogo inicial, os limiares, quando avaliar e o que acontece quando o critério deixa de valer.

## Decisão

### 1. Catálogo inicial

| `key` | Medalha | Critério (`criteria_key`) | Bronze | Prata | Ouro |
|---|---|---|---|---|---|
| `ZERADOR` | Zerador | `COMPLETIONS`: conclusões | 1 | 10 | 30 |
| `REPLAY` | De novo! | `REPLAYS`: replays concluídos | 1 | 5 | 15 |
| `SQUAD` | Squad | `COOP_COMPLETIONS`: conclusões em co-op (local ou online) | 1 | 5 | 15 |
| `CRONISTA` | Cronista | `MOMENTS`: momentos e marcos | 3 | 15 | 50 |
| `FOTOGRAFO` | Fotógrafo | `CAPTURES`: capturas | 3 | 25 | 100 |
| `CURADOR` | Curador | `COLLECTIONS_WITH_GAMES`: listas com ao menos um jogo | 1 | 3 | 8 |
| `EXPLORADOR` | Explorador | `GENRES_COMPLETED`: gêneros distintos entre os jogos concluídos | 3 | 6 | 10 |
| `MULTIPLATAFORMA` | Multiplataforma | `PLATFORMS_COMPLETED`: plataformas distintas (por família) entre as conclusões | 2 | 3 | 5 |
| `GUARDIAO` | Guardião da biblioteca | `LIBRARY_GAMES`: jogos na biblioteca | 10 | 50 | 150 |
| `ANFITRIAO` | Anfitrião | `FRIENDS_BROUGHT`: amigos trazidos | 1 | 3 | 10 |

- Os limiares são alcançáveis com uma biblioteca comum e sem lançamento em massa. O bronze vem cedo em quase todas as medalhas: a primeira conclusão, o primeiro co-op, a primeira lista.
- O Anfitrião existe no catálogo com `active = false` até a Fase 9 (Social). Ninguém o vê nem o desbloqueia antes disso.
- **Emenda (Fase 9A, ADR-056 §7):** o Anfitrião foi ativado com o critério "amizades aceitas que você iniciou" e limiares Bronze 1, Prata 3 e Ouro 5.
- A descrição é escrita no estilo do doc 17 ("**Squad Bronze** — Zerou 1 jogo em co-op"). O texto fica em `description` com `{n}` para o limiar e `{singular|plural}` para a concordância, e a tela só substitui.

### 2. Avaliadores SQL por `criteria_key`

- `private.achievement_value(criteria_key, user_id, include_imports)` devolve um número. Não há DSL: cada chave é um `case` com a consulta dela.
- As conclusões usam `private.stats_completions_base`, a mesma base das estatísticas (ADR-031). Ela já tira a lixeira, os filhos de jogo na lixeira e o replay pela ordem do fato. A biblioteca usa `private.stats_scope`. As plataformas contam por família, pela regra 8 do doc 18. Os gêneros contam uma vez cada (regra 7).
- **Dados importados contam** (ADR-028). `evidence` guarda `{"value": …, "threshold": …, "imported": …}`, em que `imported` é a diferença entre o valor com e sem importação. Assim fica registrado quando o desbloqueio dependeu de dado importado.

### 3. Quando avaliar

- `private.evaluate_achievements(user_id, criteria_keys[] = todas)` é idempotente: `UNIQUE(user_id, achievement_id, tier)` + `ON CONFLICT DO NOTHING`. Ela é reconstruível e roda uma vez na migration para todos os usuários.
- Como no XP (ADR-050 §2), quem chama são **triggers**, porque várias fontes entram por INSERT direto. Os triggers são `AFTER INSERT` e `AFTER UPDATE` **por comando** (`FOR EACH STATEMENT`, com tabela de transição), e não por linha. Uma importação de 500 sessões avalia uma vez por usuário, e cada tabela avalia só as chaves que podem mudar:
  - `user_games` → todas (status, lixeira e restauração mudam tudo);
  - `game_completions` → conclusões, replays, co-op, gêneros e plataformas;
  - `game_moments` → momentos;
  - `captures` → capturas;
  - `collections`, `collection_games` → listas.
- Edição pode desbloquear (por exemplo, a conclusão passa a ser co-op). Medalha não é XP, e a regra "edição nunca gera XP" não se aplica a ela.

### 4. Desbloqueio nunca é revogado

Se o critério deixa de valer (a conclusão vai para a lixeira, uma lista é esvaziada), a medalha **fica**. Ela é histórico: registra que aquilo aconteceu em `unlocked_at`, com a evidência daquele momento. Revogar puniria quem organiza a biblioteca. Também deixaria a vitrine (8C) e o feed (Fase 9) instáveis. A tela mostra o progresso atual e pode mostrar "7 de 10" numa medalha cujo bronze já foi obtido com 1.

### 5. Separação das conquistas do jogo

Medalhas da plataforma não são conquistas do jogo (doc 07, `user_game_achievements`). As tabelas, as telas e os textos são separados: a página "Medalhas" nunca lista conquistas de jogos, e a aba Conquistas da página do jogo nunca lista medalhas.

### 6. Leitura

- `platform_achievements` e `achievement_tiers` são catálogo global, legíveis por autenticados. Só as ativas aparecem.
- `user_platform_achievements` [E] é lida pelo dono e, a partir da 8C, por quem `achievements_visibility` permitir. O cliente não escreve nada.
- `my_achievements()` (invoker) devolve, para cada medalha ativa, os tiers com limiar e data de desbloqueio e o valor atual do critério, calculado na hora, para a barra de progresso.

## Alternativas consideradas

| Alternativa | Por que não |
|---|---|
| Revogar quando o critério deixa de valer | pune quem organiza a biblioteca; vitrine e feed instáveis |
| Avaliar por linha | uma importação grande faria milhares de contagens |
| Avaliar só por job periódico | a medalha chegaria atrasada; triggers por comando custam pouco |
| DSL de critérios em JSON | ADR-028: avaliadores SQL por chave bastam e são testáveis |

## Consequências

- `achievement_tier` (enum) e as três tabelas entram por migration; `user_platform_achievements` entra no registro de dados pessoais.
- A atividade `PLATFORM_ACHIEVEMENT` (Fase 9) nasce de `user_platform_achievements` (`id`, `unlocked_at`, `evidence`).
- As recompensas por tier (8C) desbloqueiam a partir desta tabela.
