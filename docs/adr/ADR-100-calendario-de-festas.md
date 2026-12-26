# ADR-100 — Calendário de festas, com datas calculadas

- **Status:** APROVADA (dono, 25/12/2026: festas, folclore, conscientização e "datas automáticas"; 26/12/2026:
  "pode […] iniciar o calendário")
- **Emenda:** ADR-094 (evento novo deixa de exigir data escrita à mão)
- **Emendada por:** ADR-101 (a festa só aparece uma semana antes; o calendário foi para o Laboratório)
- **Relacionadas:** ADR-028, ADR-095 (presente), doc 17 (festas brasileiras)

## Decisão

1. **As datas saem de uma regra no banco** e ficam gravadas em `events` de 2027 a 2036. A Páscoa vem do
   cálculo do calendário gregoriano (`private.easter_sunday`), e o Carnaval, dela.

   | Festa | Quando | Em 2027 |
   |---|---|---|
   | Carnaval | uma semana antes e uma depois da terça | 02/02 a 16/02 |
   | Páscoa | uma semana antes e uma depois do domingo | 21/03 a 04/04 |
   | Festa Junina | junho inteiro | 01/06 a 30/06 |
   | Folclore | uma semana em volta de 22/08 | 15/08 a 29/08 |
   | Dia das Crianças (presente) | em volta de 12/10 | 10/10 a 18/10 |
   | Halloween | até Finados | 24/10 a 02/11 |

2. **Festa sem prêmio não abre.** Ela aparece no calendário como "em preparação". Quando os prêmios entram,
   por migration com a arte, ela passa a funcionar sem mexer em data.
3. **A festa volta todo ano** com os prêmios que a pessoa ainda não escolheu: um por edição. Não é edição
   única. Natal e Ano Novo Chinês seguem com uma série por ano (ADR-094 e ADR-095).
4. **Carnaval é a primeira:** skin Passista de Frevo, Banner Ladeira do Carnaval e a decoração Salão em Festa.
   Missões leves: 3 sessões, 1 momento ou captura, 1 jogo zerado; duas abrem o baú. Durante a festa, a sala
   de todo mundo se enfeita; quem escolhe a decoração fica com ela o ano todo.
5. **Duas festas podem coincidir** (Ano da Cabra e Carnaval). Uma mesma sessão conta para as duas. A sala usa
   o enfeite da mais curta.
6. **Arte de tradição popular, com respeito:** nada de povo ou religião como fantasia.

## Para depois

- Folclore, Dia das Crianças e Halloween: arte e prêmios de cada uma. **Feito na ADR-107.**
- Outubro Rosa e Novembro Azul: só a fita na moldura. Setembro Amarelo: só mensagem de acolhimento e o
  contato do CVV, sem missão nem prêmio. **Feito na ADR-108.**
