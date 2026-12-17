# ADR-070 — Notas com meio ponto e importador de zerados completo

- **Status:** APROVADA
- **Data:** 2026-12-17
- **Decisão de origem:** Fase 14.1 (`docs/PROMPT-FASE-14.1.md`), Etapa 14.1A
- **Relacionadas:** ADR-013 (conclusões), ADR-014 (participantes), ADR-063 (planilha de zerados), ADR-065 (IGDB nas linhas sem par), ADR-068 (visibilidade nas importações), doc 06, doc 08

## Contexto

O dono importou a planilha real (14 conclusões) e sobrou retrabalho: jogos que já vinham da Steam ganharam a conclusão mas continuaram "Na fila"; a nota foi só para a conclusão (a página do jogo mostra a avaliação do jogo) e 7,5 e 8,5 foram arredondados; tempo para zerar, "100%" e parceiros de co-op não tinham coluna; e jogos não achados viraram manuais sem tentar o IGDB.

## Decisão

1. **Notas com passos de 0,5** entre 1 e 10 em `user_games.rating` e `game_completions.rating`: `numeric(3,1)` com `check (rating between 1 and 10 and rating * 2 = trunc(rating * 2))`. As funções que tipavam a nota como `smallint` (`complete_game`, `save_completion`, `my_library`, `stats_completions_base`, `sync_update_user_game`) foram recriadas com a mesma lógica. A média (`avg_rating`) já respeita os meios pontos. Interface: seletor de 1 a 10 de meio em meio ponto ("7,5/10").
2. **Novas colunas da planilha**, com reconhecimento do cabeçalho em português e inglês: tempo para zerar (`6h20`, `6:20`, `10h00m`, `30h`, `1h49`, `0h20`, `45min` e decimal em horas; vai para `duration_seconds` da conclusão, nunca para o tempo de jogo), tipo (`100%`/completo → `FULL`, história/campanha → `MAIN`, extras → `MAIN_PLUS_EXTRAS`, desafio → `CHALLENGE`, outro → `OTHER`) e com quem (nomes por vírgula, `;`, "e", `+`, `&`; viram participantes `GUEST` por nome, que o dono pode ligar a amigos depois). Notas aceitam vírgula ou ponto; `7,3` vira `7,5`.
3. **Os dados declarados na tela são do dono.** Para jogo que já está na biblioteca e não está `COMPLETED`, a prévia oferece **"Marcar como Concluído"**, marcado por padrão (com aviso para `DROPPED` e `ON_HOLD`); a mudança usa o evento de status normal (`private.apply_status`), sem XP. A nota da planilha também vai para "Sua avaliação" **só se o jogo ainda não tiver avaliação**. A integração (importação) continua sem inferir nada: tudo é confirmado pelo dono antes de gravar.
4. **Reimportar completa, não duplica.** Conclusão igual (mesmo jogo, data e precisão) vira **"Já registrada — completar dados"**: só preenche o que está **vazio** (tempo, nota, plataforma, observação, parceiros; o tipo só quando a conclusão antiga ainda é `MAIN` e nunca foi editada, `row_version = 1`), nunca sobrescreve e é idempotente (repetir não altera mais nada nem a versão da linha). O tipo não separa duas conclusões do mesmo dia, exceto quando o dono já editou a antiga.
5. **Não encontrados:** a prévia procura no IGDB (ADR-065) as linhas sem par e já mostra a sugestão; cada linha tem "Buscar no IGDB" e "Criar como jogo manual" é a última opção.
6. **Desfazer** continua levando só o que a importação **criou**. Dados completados em conclusões que já existiam não entram no desfazer (o dono ajusta à mão); a nota que a importação grava no jogo novo não conta como "você mexeu" para o desfazer.
7. `import_completions` v3 devolve, por linha, `status` (`COMPLETABLE`, `UPDATED` além dos anteriores), `fills`, `status_pending`, `game_rating_will_set`, `new_game` e `marked_completed`; resumo na tela: "14 conclusões: 9 jogos novos, 5 que já estavam na biblioteca agora estão Concluído, 12 com nota, 14 com tempo, 4 com parceiros."

## Consequências

- O cliente pode enviar notas decimais; o JSON de sincronização devolve `8.0` (o mesmo número para o cliente).
- A migration `20261118090000_import_zerados_completo.sql` altera o tipo das colunas e recria funções; grants explícitos mantidos.
- Risco: tipo como critério de "mesma conclusão" é heurístico (dois zeramentos no mesmo dia com tipos diferentes ficam como um só se o primeiro nunca foi editado). Aceito por ser raro e reversível à mão.
