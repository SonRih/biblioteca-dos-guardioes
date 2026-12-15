# ADR-057 — Feed: geração, visibilidade na leitura e reclassificação das atividades

- **Status:** APROVADA
- **Data:** 2026-12-15
- **Decisão de origem:** Fase 9, Etapa 9C (escopo e decisões do dono em `docs/PROMPT-FASE-9.md`; detalhes técnicos dentro do escopo autorizado)
- **Relacionadas:** ADR-001, ADR-014, ADR-018, ADR-028, ADR-035, ADR-055, ADR-056, doc 04 §11, doc 10, doc 16

## Contexto

A ADR-035 define o que gera atividade e que "gerar atividade não é publicar": a atividade herda a visibilidade efetiva da fonte, e rebaixar a fonte a reclassifica. O dono decidiu que o feed começa na migration da fase (sem atividades retroativas), que social não gera XP e que não há e-mail, push nem tempo real.

## Decisão

1. **Geração por triggers nas fontes**, em `AFTER INSERT`, sempre pelo servidor (o cliente nunca cria atividade):
   - `game_completions` → `COMPLETION` (primeira) ou `REPLAY_COMPLETION` (ordinal ≥ 2);
   - `user_platform_achievements` → `PLATFORM_ACHIEVEMENT`; `user_level_ups` → `LEVEL_UP`;
   - `user_game_achievements` → `GAME_ACHIEVEMENTS_DAILY`, **uma por jogo e dia local** (`source_id` = `user_game`, `aggregate_key` = dia `AAAA-MM-DD`; a contagem sai da fonte na leitura, então apagar uma conquista a atualiza);
   - `game_moments`, `captures`, `user_games` (jogo adicionado) e `user_game_status_events` (começou a jogar): geram só se o usuário ligar o tipo.
2. **Idempotência por fonte:** índice único `(user_id, type, source_id, coalesce(aggregate_key, ''))` e `ON CONFLICT DO NOTHING`. Editar a fonte não gera outra atividade.
3. **Só fonte manual e fato recente.** `origin <> 'MANUAL'` (importação, sugestão, sistema) não gera atividade; medalha liberada só por importação também não (`evidence`). **Regra antienchente (decisão técnica):** conclusões e conquistas com data só geram atividade se a data cair nos últimos 30 dias (dia local do usuário, tolerando +1 dia); lançar um jogo antigo à mão não vira publicação. Conclusão "não lembro" nunca gera.
4. **Sem coluna `visibility`.** O doc 04 previa copiar a visibilidade; fica **calculada na leitura**, pela RLS (`private.activity_visible`), a partir da fonte:
   - jornada (conclusão, momento, captura): `can_view_user_game(jogo, visibilidade do item)`, que combina item ∧ jogo ∧ biblioteca;
   - `GAME_ACHIEVEMENTS_DAILY`, jogo adicionado e começou a jogar: visibilidade do `user_game` ∧ biblioteca;
   - medalha e nível: a seção de medalhas (`achievements_visibility`).
   Assim rebaixar a fonte, o jogo, a biblioteca ou a seção reclassifica **sem job e sem estado a corrigir**, e restaurar mostra de novo. O dono vê as próprias enquanto a fonte existir e o tipo estiver ligado.
5. **Lixeira:** fonte com `deleted_at` esconde a atividade; restaurar mostra. Fonte apagada de vez (expurgo) leva a atividade (trigger `AFTER DELETE`); excluir jogo ou conta apaga por `CASCADE`.
6. **Payload só com ids e contagens** (`game_id`, `ordinal`, `level`, `achievement_id`, `tier`). Nunca observações, notas privadas, preços ou compras; um teste pgTAP prova que o payload não carrega o texto das observações.
7. **Preferências (`feed_preferences`)**, por RPC (`my_feed_preferences`, `set_feed_preferences`); sem grant na tabela. Sem linha valem os padrões da ADR-035 (conclusão, replay, medalha, nível e conquistas diárias ligados; os demais desligados). `confirmed_at` marca que o usuário passou pela etapa de feed. **Desligar um tipo esconde também as atividades que já existem** (a recomendação do prompt): o filtro é feito na leitura, e religar mostra de novo. Tipo desligado no momento do fato não gera atividade (religar depois não a cria).
8. **Quem vê o feed:** só amigos e você. A RLS de `activities` deixa o autenticado ler o que a visibilidade da fonte permite (incluindo `PUBLIC` de quem não é amigo, como no perfil público); o RPC `feed` restringe ao círculo (você e amigos aceitos), em ordem cronológica, com paginação por cursor `(occurred_at, id)`. Filtros `ALL`, `ME`, `FRIENDS`. Anônimo não lê atividades.
9. **Reações e comentários:**
   - `LIKE` apenas; comentário em texto puro de 1 a 1000 caracteres, sem caracteres de controle (aparecem como texto, nunca HTML);
   - só interage quem **vê a atividade e é amigo do dono (ou o próprio dono)**, sem bloqueio entre os dois; qualquer falha responde "atividade não encontrada" (não revela o motivo);
   - leitura de reações e comentários vale para o mesmo círculo; **bloqueio esconde o outro** (nos dois sentidos) e tira da contagem de novidades;
   - limites diários por usuário: 200 reações e 60 comentários (`consume_social_quota`, 24 h);
   - o autor apaga o próprio comentário e o dono da atividade apaga qualquer comentário nela. **Desvio do doc 04:** `comments` não tem `deleted_at` nem `edited_at`; apagar é apagar de vez (não guardamos conteúdo apagado) e não há edição nesta fase;
   - a conta excluída leva os comentários e as curtidas que ela fez (`CASCADE`).
10. **Contador de novidades** (reações e comentários nas suas atividades, de outros e sem bloqueio) em `social_counters().feed_news`, desde `feed_preferences.news_seen_at`; abrir o feed chama `mark_feed_seen`. O front relê a cada minuto e ao voltar à aba (sem tempo real).
11. **Etapa de feed:** novo passo 3 do onboarding (tipos com a explicação de que gerar atividade não é publicar); quem já passou pelo onboarding vê um aviso **uma vez** no Início (`confirmed = false`); a mesma escolha fica em Configurações.
12. **Social não gera XP** (ADR-028): nenhuma das ações acima concede XP.

## Alternativas consideradas

| Alternativa | Por que não |
|---|---|
| Copiar `visibility` na atividade e reclassificar por trigger em cada elo da cadeia | muitos gatilhos (jogo, biblioteca, seções) e risco de divergência; calcular na leitura é correto por construção |
| Gerar atividade retroativa das conclusões, níveis e medalhas anteriores | inunda o feed dos amigos; o perfil e o Hall já mostram o histórico (decisão do dono) |
| Gerar atividade de qualquer data | lançar a biblioteca antiga publicaria dezenas de conclusões de uma vez |
| Atividades de importação | "importações não geram atividades em massa" (doc 10) |
| `deleted_at` em comentários | guardaria conteúdo que o autor quis apagar |

## Consequências

- Migration `20261031090000_feed.sql`: `activity_type`, `feed_preferences`, `activities`, `reactions`, `comments`, triggers, RLS e RPCs. pgTAP `270_feed.test.sql`.
- A leitura do feed depende da função `private.activity_visible` (security definer, `STABLE`); o custo cresce com o número de atividades de amigos, mitigado pelo filtro por usuário, pela ordenação indexada e pelo limite de 50 por página. Medir antes de abrir para muitos usuários.
- "Com quem mais zerou" e demais estatísticas não leem o feed (as estatísticas seguem derivadas das fontes).

## Emenda 9.1A (2026-12-15): `LEVEL_UP` agrupado por dia

Uma subida de vários níveis no mesmo dia (comum ao importar ou registrar muita coisa) gerava um card por nível. Agora há **uma atividade `LEVEL_UP` por usuário e dia local**: `source_id` é o `user_id` e `aggregate_key` é o dia local (`private.local_date`). Nova subida no mesmo dia **atualiza** a atividade (maior nível no payload e `occurred_at`), de modo que reações e comentários são preservados. A visibilidade continua calculada na leitura, pela seção de medalhas e conquistas. A migration `20261101090000_feed_niveis_diarios.sql` junta os `LEVEL_UP` antigos do mesmo usuário e dia, mantendo o maior nível, movendo comentários e reações (sem repetir a mesma pessoa); a função de junção é idempotente. pgTAP `280_feed_niveis_diarios.test.sql`.
