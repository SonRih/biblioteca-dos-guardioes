# ADR-103 — Enfeites de festa nas telas

- **Status:** APROVADA (dono, 26/12/2026: imagem de referência do Natal; "em alguns eventos coisas mais sutis e
  em outros como o natal algo mais elaborado"). As datas do Natal foram propostas aqui e podem mudar.
- **Relacionadas:** ADR-095 (efeitos e presente), ADR-100 e ADR-101 (calendário e anúncio)

## Decisão

1. **Natal, elaborado:** de 1º de dezembro a 6 de janeiro (Dia de Reis, quando o presente também fecha), todo
   ano. Festão com luzes, azevinho, pinheiro na margem, neve caindo e gorro no emblema em todas as páginas; no
   Início, também Papai Noel na chaminé e neve na borda dos cartões.
2. **As outras festas, discretas:** só o varal do alto, com a arte que já enfeita a sala do Salão naquela festa.
   Começam quando a festa abre e acabam com ela. No anúncio de uma semana antes ainda não há enfeite.
3. **A data do Natal é regra do app** (`src/domain/festive/theme.ts`): é só decoração, não libera nada. As demais
   seguem o estado do servidor. Na conta de testes vale a data simulada.
4. **Só desenho:** nada recebe toque, foco ou leitura de tela. A neve e o pisca-pisca seguem "Efeitos animados".
5. **Dá para desligar:** "Enfeites de festa nas telas", em Preferências, por aparelho.
6. **Arte própria** (`scripts/arte/enfeites.py`). O Papai Noel é o da tradição, no nosso estilo.
