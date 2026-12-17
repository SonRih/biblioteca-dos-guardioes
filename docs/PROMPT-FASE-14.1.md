# Fase 14.1 — Planilha de zerados sem retrabalho e vínculo com o IGDB na página do jogo

Pré-requisito: Fase 14 com merge. Você está autorizado a executar a **Fase 14.1**, e somente ela.

## O que aconteceu

O dono importou a planilha real dele: 14 conclusões em CSV, com as colunas Jogo, Data, Plataforma, Modo, Nota e Observação. O resultado gerou retrabalho:

1. **Jogos que já estavam na biblioteca** (vindos da Steam: Alan Wake, Green Hell, Just Cause 3, Batman: Arkham Origins, The Division) ganharam a conclusão, mas **continuaram "Na fila"**.
   - `import_completions` só define `COMPLETED` quando cria o `user_game`.
   - Por isso a Biblioteca filtrada por "Concluído" mostra 10 jogos, e não 14.
   - O dono **declarou** que zerou esses jogos nesta tela; a mudança de status é dele, não da integração.
2. **A nota "não subiu" no lugar que o dono olha.**
   - Ela foi para `game_completions.rating`, mas a página do jogo mostra "Sua avaliação", que é `user_games.rating`.
   - Além disso, 7,5 e 8,5 foram arredondados, porque a nota é inteira.
3. **O tempo para zerar (TMZ) não tem coluna** no importador, embora `game_completions.duration_seconds` exista. O mesmo vale para **"100%"** (tipo da conclusão) e para os **parceiros de co-op**, que foram parar na observação.
4. **Jogos não encontrados** (Minecraft, Marvel's Spider-Man: Miles Morales, 100 Cats Lost in Italy) viraram **jogos manuais**.
   - Na página do jogo, "Vincular ao catálogo" (`MergeSection`) só busca **no catálogo local**, então "Minecraft" não é encontrado, embora exista no IGDB.
   - Falta uma **busca manual no IGDB**.

## Autorização e economia de uso

As mesmas regras das fases anteriores:

- Diante de dúvida técnica, escolha a opção mais segura e alinhada às ADRs, registre e siga, **sem** o diálogo de perguntas.
- Edições pontuais, com commit e push a cada parte estável.
- Migrations com carimbo **maior que a última** existente, grants explícitos, e o `db push` é do dono.
- Nada contra a nuvem.
- Data real em relatórios e no roadmap.

## Etapas (uma branch e um PR por etapa; merge squash só com CI verde)

### 14.1A — Importador de zerados completo e didático (`fix/import-zerados-completo`)

**Novas colunas mapeáveis**, todas com reconhecimento automático do cabeçalho em PT e EN:

| Coluna | Cabeçalhos reconhecidos | Formatos aceitos | Destino |
|---|---|---|---|
| **Tempo para zerar** | TMZ, tempo, duração, horas, "time to beat" | `6h20`, `6:20`, `10h00m`, `30h`, `1h49`, `0h20` e decimal `8,5` (horas) | `duration_seconds` da conclusão |
| **Tipo** | tipo, 100%, condição | "100%" / "completo" → `FULL`, "história"/"campanha" → `MAIN`, "extras" → `MAIN_PLUS_EXTRAS`, "desafio" → `CHALLENGE`, outro → `OTHER` | `kind` da conclusão |
| **Com quem** | com quem, parceiros, feat, co-op | nomes separados por vírgula, "e" ou "+" | participantes **por nome** (`GUEST`), que o dono pode ligar a amigos depois |

**Gravação dos dados declarados na tela.** A tela de prévia mostra, por linha, **o que vai acontecer**, e o dono confirma:

- **Jogo já na biblioteca** e com outro status → **"Marcar como Concluído"**, marcado por padrão. É declaração do dono nesta tela, com o evento de status normal.
  - Se o jogo está `DROPPED`/`ON_HOLD`, o padrão continua marcado, mas com o aviso.
- **Nota** → grava na conclusão e, se o jogo **ainda não tiver avaliação**, também em "Sua avaliação" (`user_games.rating`). Mostre isso na prévia.
- **Tempo, tipo e parceiros** aparecem na prévia.

**Notas com meio ponto** (o dono usa 7,5 e 8,5):

- Aceite **vírgula ou ponto**.
- Passe `rating` de jogos e de conclusões para aceitar **passos de 0,5** entre 1 e 10, com migration, constraint, tipos e UI. Registre numa ADR curta.
- A estatística "nota média" respeita os meios pontos.

**Reimportar completa, não duplica.** Se a conclusão igual já existe (estado `DUPLICATE` de hoje), a linha vira **"Já registrada — completar dados"**:

- preenche **só o que está vazio**: tempo, tipo, parceiros, nota, e o status quando o dono confirmar;
- nunca sobrescreve o que o dono já editou;
- é idempotente.

Assim, o dono pode **reimportar o mesmo CSV** para corrigir as 14 conclusões de hoje, sem apagar nada.

**Não encontrados:**

- Antes de oferecer "criar como jogo manual", a prévia faz a **busca no IGDB** (12.1) e mostra a sugestão lado a lado.
- O botão **"Buscar no IGDB"** aparece **em cada linha**.
- "Criar manual" é a última opção.

**Textos didáticos:**

- Exemplo de planilha para baixar (CSV modelo com todas as colunas).
- Explicação curta de cada coluna.
- Resumo final, no formato:

  > "14 conclusões: 9 jogos novos, 5 que já estavam na biblioteca agora estão Concluído, 12 com nota, 14 com tempo, 4 com parceiros."

**Testes:**

- **Vitest** dos parsers: tempo em todos os formatos, tipo, parceiros e nota com vírgula ou meio ponto.
- **pgTAP:**
  - status alterado só com a confirmação;
  - nota no jogo só se vazia;
  - meio ponto;
  - "completar dados" idempotente e sem sobrescrever;
  - sem XP por item importado;
  - isolamento entre usuários.
- **Playwright** com uma fixture fictícia parecida com a do dono, incluindo jogos já na biblioteca, meio ponto, TMZ, 100% e parceiros.

### 14.1B — Vincular ao IGDB na página do jogo (`fix/vincular-igdb`)

Em "Vincular ao catálogo" (`MergeSection`) e em todo lugar que hoje busca **só** no catálogo local:

- A busca usa **o mesmo motor de "Adicionar jogo"**: catálogo **e IGDB**, com edições e extras.
- Escolher um resultado do IGDB **importa para o catálogo** e faz a fusão (`merge_game`, reversível), sem perder sessões, conclusões, notas e capturas.
- O campo vem **preenchido com o título** e já mostra resultados ao abrir.
- **Busca ampla:** ignora acento, pontuação e "™/®" e tenta variações simples. Exemplo: "Marvel's Spider-Man: Miles Morales" → "Spider-Man Miles Morales".
- **Na Biblioteca**, um aviso: "3 jogos cadastrados à mão podem ter capa e dados oficiais — [Procurar no IGDB]". Ele reaproveita o fluxo da 12.1 para manuais.
- **Testes:** Playwright cobrindo jogo manual "Minecraft" → Vincular → resultado do IGDB simulado → fusão → capa aparece e a conclusão continua lá.

## Ao terminar

1. Escreva `docs/relatorios/FASE-14.1.md`, com:
   - prints da prévia didática, do resumo, do "completar dados" e do vínculo com o IGDB;
   - as migrations para o `db push`;
   - um passo a passo para o dono **reimportar o mesmo `jogos-zerados.csv`**, agora com as colunas Tempo, Tipo e Com quem, e corrigir as conclusões de hoje.
2. Marque a Fase 14.1 no roadmap com a data real.
3. Abra o PR e faça o merge.

Depois **pare**.
