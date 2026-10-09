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
