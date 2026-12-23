# 06 — Regras de Negócio

> Regras normativas. ADRs indicadas em cada seção.

## 1. Status (ADR-012)

Estados: `BACKLOG`, `PLAYING`, `ON_HOLD`, `DROPPED`, `COMPLETED`.

1. Todo status é **declarado pelo usuário**. O sistema nunca altera status por inatividade, horas jogadas, % de conquistas ou dados de integração.
2. **Qualquer transição declarada é válida**, respeitando as invariantes:
   - `COMPLETED` exige ao menos uma conclusão ativa;
   - excluir a última conclusão de um jogo `COMPLETED` exige escolher um novo status na mesma operação;
   - `hold_reason` existe somente com `ON_HOLD`.
3. `ON_HOLD` tem motivo: `WAITING_GROUP` (aguardando grupo), `WAITING_CONTENT` (aguardando atualização/DLC), `TAKING_BREAK` (dando um tempo), `OTHER`; com nota curta opcional.
4. `DROPPED` é decisão explícita. Pausa nunca é abandono.
5. Cada mudança gera um evento imutável em `user_game_status_events`.
6. Status muda apenas via RPC (`set_status`, `complete_game`).
7. Listas com nomes humanos são coleções, não status.

```mermaid
stateDiagram-v2
    [*] --> BACKLOG
    [*] --> PLAYING
    BACKLOG --> PLAYING
    PLAYING --> ON_HOLD: hold_reason
    ON_HOLD --> PLAYING
    PLAYING --> COMPLETED: exige conclusão
    ON_HOLD --> COMPLETED: exige conclusão
    BACKLOG --> COMPLETED: jogado antes do app
    PLAYING --> DROPPED: decisão explícita
    ON_HOLD --> DROPPED: decisão explícita
    DROPPED --> PLAYING
    DROPPED --> BACKLOG
    COMPLETED --> PLAYING: replay
```

O diagrama mostra os caminhos comuns; as demais transições declaradas também são aceitas.

## 2. Conclusões e replays (ADR-006, ADR-013)

1. Um jogo pode ser concluído várias vezes; cada conclusão é um registro.
2. Data pode ser parcial (dia, mês, ano ou desconhecida).
3. Tipo: `MAIN`, `MAIN_PLUS_EXTRAS`, `FULL` (100% segundo o usuário), `CHALLENGE`, `OTHER`. Modo: `SOLO`, `COOP_LOCAL`, `COOP_ONLINE`.
4. **Conclusão é independente de % de conquistas.**
5. Replay: `COMPLETED → PLAYING`; "rejogando" é derivado (há conclusões e status `PLAYING`).
6. O ordinal (1ª, 2ª…) é calculado por data, nunca armazenado.
7. Integrações podem sugerir conclusão; só o aceite do usuário cria o registro.
8. **Nota consolidada (ADR-072, ADR-083).** A nota do jogo é do dono. Com **uma** conclusão com nota e o jogo sem nota, a nota dela vira a nota do jogo (e acompanha a edição enquanto for a mesma). Com duas ou mais, a nota do jogo fica e a média é oferecida ("Usar a média como minha nota", arredondada a meio ponto); sem nota do jogo, mostra-se a média derivada.
9. **Conclusão leva a Concluído (ADR-083).** Toda conclusão que chega ao jogo (nova ou por junção) muda o status para Concluído, sem opção de desmarcar e sem XP. Depois disso o dono pode declarar outro status (ex.: Abandonado com zeramento, doc 17). Integrações não criam conclusões, então nunca mudam status.
10. **Dificuldade (ADR-075).** Declarada pelo dono na conclusão (texto curto, até 40 caracteres; o app sugere Fácil, Normal, Difícil e Muito difícil). Segue a visibilidade da conclusão, como a nota. Importar só completa a dificuldade vazia; editar sem informar mantém; apagar é explícito.
11. **Replays na planilha (ADR-075).** O mesmo jogo (título normalizado e ano de lançamento) em várias linhas é um jogo com várias conclusões; mesma data e precisão é a mesma conclusão.
12. **Nota 10+ (ADR-085).** O jogo especial tem nota 10 com o selo "10+" (borda dourada); qualquer outra nota tira o selo. Na planilha, 11 ou "10+": a conclusão fica com 10 e o jogo ganha o selo. Médias e estatísticas contam 10.

## 3. Participantes (ADR-014)

1. Participante por nome (sem conta) é dado privado do dono da conclusão.
2. Marcar um usuário cadastrado exige amizade aceita e aceite do convidado.
3. O aceite não copia nada para a biblioteca do participante.
4. Ser participante não dá acesso à conclusão; vale a visibilidade do dono.
5. Participação de conta excluída vira "Jogador removido".
6. **Companheiros (ADR-071).** Quem joga com o dono é cadastrado uma vez no Salão dos Heróis; nome igual (sem maiúsculas e acentos) é o mesmo companheiro. É privado do dono. Ligar a um amigo do app exige amizade aceita; marcá-lo numa conclusão segue o convite com aceite. Juntar dois companheiros preserva o histórico; só quem não tem conclusões pode ser apagado.

## 4. Jogos recorrentes (ADR-007, ADR-015)

1. `tracking_mode` (`STORY`/`OPEN_ENDED`) é declarado e mutável; o catálogo só sugere.
2. Nenhum jogo é obrigado a ter conclusão.
3. Marcos de jogos abertos são momentos do tipo `MILESTONE`.

## 5. Playtime (ADR-016)

1. Origens: total declarado (`MANUAL`), sessões e snapshots de integrações.
2. **Total exibido = soma** das sessões e do snapshot mais recente de cada fonte incluída, com detalhamento por fonte. Ex.: *Just Cause 3 — Total 30h · Steam 20h · Epic 10h*.
3. Fonte agregadora (Playnite) é excluída automaticamente quando houver fonte específica para o mesmo jogo.
4. O usuário pode desmarcar qualquer fonte ou forçar a inclusão de uma agregadora.
5. Ao surgir uma fonte de integração em jogo com total manual ou sessões, a UI avisa sobre possível dupla contagem; nada é desmarcado sozinho.
6. Integração nunca altera sessões, total manual ou preferências de inclusão.
7. Sessão: duração entre 1 segundo e 24 horas; data local gravada na criação.

## 6. Momentos e capturas

1. Momentos: `MOMENT`, `MILESTONE`, `FUNNY`, `OTHER`; com texto, data (parcial) e captura opcional.
2. Capturas: **somente as enviadas pelo usuário**; nunca importadas. JPEG, PNG ou WebP.

## 7. Integrações (ADR-004, ADR-017)

1. Integrações gravam em staging e geram sugestões; dado pessoal só nasce do aceite.
2. Sem confirmação, gravam apenas dados da fonte: snapshots de tempo e conquistas do jogo.
3. Importação nunca sobrescreve status, conclusões, notas ou avaliações; nunca gera XP.
4. Jogos importados entram com o status escolhido no assistente (padrão `BACKLOG`).
5. Desconectar não apaga dados pessoais.
6. **Revisar o que entrou (ADR-074).** A revisão em lote só mexe em jogos do dono, só aplica as chaves enviadas, é idempotente e devolve o estado anterior para desfazer. Correções sugeridas (solo com companheiros → co-op; Na fila com conclusão → Concluído) só valem depois da confirmação do dono. "Concluído" exige conclusão; tempo só em jogo com uma conclusão; mudar status em lote nunca gera XP.

## 8. Catálogo (ADR-011)

1. Usuário comum não escreve no catálogo; pode cadastrar jogos manuais próprios.
2. Matching por ref externa é automático; por título, apenas sugestão.
3. Fusão manual → catálogo é decisão do usuário, auditada e reversível.
4. **Trocar o jogo do catálogo (ADR-084).** O dono pode trocar o jogo do catálogo de um registro por outro (ex.: homônimo de outro ano); a jornada continua no mesmo registro. Auditada e reversível; recusada se o jogo escolhido já está na biblioteca. Sem o ano, homônimos de anos diferentes não viram sugestão automática.

## 9. Visibilidade (ADR-018, ADR-035)

1. Padrão do sistema: `PRIVATE`. O onboarding pré-seleciona `FRIENDS` para biblioteca, conclusões e medalhas, mas só grava com confirmação.
2. Visibilidade efetiva = a mais restritiva entre item, jogo e seção do perfil.
3. Notas privadas nunca são compartilhadas.
4. Rebaixar a visibilidade de algo reclassifica as atividades derivadas.

## 10. Social (ADR-035)

1. Atividades representam eventos reais da jornada, nunca alterações artificiais.
2. Padrões de geração no doc 10. Gerar atividade não é publicar: ela herda a visibilidade da fonte.

## 11. XP e medalhas (ADR-028)

1. Toda recompensa está ligada a evento verificável; o cliente nunca informa quantidade.
2. Tetos por período contados pela data de registro; edições não geram XP; exclusão gera compensação.
3. Importação nunca gera XP; medalhas podem considerar dados importados.
4. Desbloqueios são idempotentes e auditáveis.

## 12. Lixeira e exclusão (ADR-019)

1. Exclusões do usuário vão para a lixeira por **30 dias** e podem ser desfeitas; depois são expurgadas fisicamente (inclusive arquivos).
2. Excluir um jogo da biblioteca leva junto seus filhos (sessões, conclusões, momentos, capturas…), e desfazer restaura o conjunto.
3. Exclusão de conta (com reautenticação), nesta ordem:
   1. anonimizar participações em conclusões de outros (`REMOVED`);
   2. apagar arquivos do Storage;
   3. revogar credenciais de integração;
   4. apagar a conta, com cascata de todos os dados pessoais.
4. Exportação em JSON + CSV.

## 13. Textos

Notas, reviews, bios e comentários são **texto puro** (com quebras de linha) no MVP.
