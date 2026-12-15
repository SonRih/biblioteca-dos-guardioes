# ADR-014 — Participantes com consentimento, sem cópia entre bibliotecas

- **Status:** APROVADA
- **Data:** 2026-10-08
- **Decisão de origem:** D4
- **Relacionadas:** ADR-013, ADR-018, ADR-019

## Contexto

Uma conclusão pode ter sido solo, com um amigo ou com vários, e alguns participantes não têm conta. É preciso respeitar privacidade, exclusão de conta e amizades sem criar dependência indevida entre usuários.

## Decisão

1. Tabela `completion_participants` com `kind` ∈ {`USER`, `GUEST`, `REMOVED`}:
   - `USER`: `participant_user_id` preenchido; exige **amizade aceita** e **aceite** do convidado (`PENDING → ACCEPTED/DECLINED`);
   - `GUEST`: apenas `display_name` (pessoa sem conta); dado privado do dono da conclusão;
   - `REMOVED`: participante cuja conta foi excluída (anonimizado).
2. O aceite **não copia nada** para a biblioteca do participante; oferece "registrar minha própria conclusão" pré-preenchida.
3. Ser participante não concede leitura da conclusão; vale a visibilidade do dono.
4. O participante só pode aceitar, recusar ou remover a si mesmo.
5. Fase 1 aceita apenas `GUEST`. `USER` é habilitado na fase social, quando existirem amizades.

## Alternativas consideradas

| Alternativa | Por que não |
|---|---|
| Campo texto `friend_name` | sem vínculo, um só participante |
| Exigir conta | exclui amigos sem conta |
| Copiar a conclusão para a biblioteca do amigo | escreve em dados de outro usuário; viola "status declarado pelo usuário" |

## Consequências

- Exclusão de conta converte participações do usuário em `REMOVED` antes de apagar o perfil (ADR-019).
- Bloqueio impede novas marcações.
- Estatística "com quem mais joguei" usa participantes (ADR-031).

## Emenda da Fase 9B (2026-12-15) — participantes `USER`

`USER` passa a valer. O que ficou decidido:

1. **Só pela RPC.** A marcação entra por `save_completion(..., p_friend_ids)` (uma transação com a conclusão); não há INSERT direto de `USER` (a política de INSERT segue exigindo `GUEST` e `participant_user_id`/`invite_status` não têm grant). Só se marca **amigo com amizade aceita e sem bloqueio**; quem não é amigo e quem bloqueou recebem a mesma resposta (`not_friends`), sem revelar o bloqueio (ADR-056).
2. **Nasce `PENDING`.** O amigo responde por `respond_participation`: aceita (só de `PENDING`) ou recusa (de `PENDING` ou `ACCEPTED`, o que permite sair depois). Quem responde é só o próprio marcado.
3. **Quem vê o quê.** O dono lê o estado real (aguardando, confirmou, recusou). O marcado não lê a tabela: vê o convite por `my_participation_invites()`, só com jogo, data, tipo e modo que o dono marcou (nunca observações, nota ou duração). Terceiros leem só os `ACCEPTED`, por `completion_confirmed_participants()`, que exige poder ler a conclusão (visibilidade efetiva) e esconde quem o espectador bloqueou. Pendente e recusado nunca aparecem para terceiros. A recusa é **visível ao dono** (diferente do pedido de amizade): é um registro dele sobre a própria conclusão, e recusa não permite nova marcação enquanto a linha existir; se o dono retira e marca de novo, volta `PENDING` (conta no limite).
4. **O aceite não copia nada.** "Registrar minha própria conclusão" abre o formulário do amigo já preenchido (data, tipo e modo); ele confirma, e a conclusão dele é só dele.
5. **Desfazer amizade ou bloquear** (trigger em `friendships`) converte todas as marcações entre os dois, nos dois sentidos, em `GUEST` com o nome de exibição da época; o histórico do dono não perde a pessoa e o ex-amigo deixa de estar vinculado. Exclusão de conta segue `REMOVED` (ADR-019).
6. **Limites.** No máximo 20 participantes por conclusão (nomes e amigos juntos) e 30 marcações novas por dia por usuário (`consume_social_quota`, ação `participant_invite`).
7. Social não gera XP (ADR-028). "Com quem mais zerou" continua contando só nomes (`GUEST`); contar amigos confirmados fica para quando houver demanda.
