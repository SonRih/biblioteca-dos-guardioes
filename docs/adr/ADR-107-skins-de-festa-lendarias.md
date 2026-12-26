# ADR-107 — Skins de festa no nível das lendárias; Folclore, Dia das Crianças e Halloween

- **Status:** APROVADA (dono, 26/12/2026: "pode fazer também, lembrando que eventos precisam conter visuais
  únicos e lendários com entrada e visual bem refinados")
- **Relacionadas:** ADR-095 (presente), ADR-100 (calendário), ADR-105 (skin de cada edição), ADR-106 (lendárias)

## Decisão

1. **Toda skin de festa se apresenta como lendária** quando vestida por inteiro: entrada animada, algo que
   flutua em volta, efeito e pedestal próprios. Vale para as três novas e para as cinco que já existiam (Ano da
   Cabra, Natal, Carnaval, Páscoa e Festa Junina), que também ganharam costas e acabamento.
2. **O que não muda:** skin de festa não tem estágios, e o pedestal dela só aparece com ela. Estágio e pedestal
   avulso continuam sendo das coleções. O jeito de ganhar é o mesmo: missões leves ou presente, sem XP.
3. **Entrada com peça em 3D:** uma peça cobre o personagem e se abre (portão, enfeite, sombrinha, ovo, fogueira,
   redemoinho, caixa de papelão, abóbora). Dura até dois segundos, toca ao vestir ou no botão "Ver a entrada" e
   some com os efeitos desligados ou movimento reduzido.
4. **Folclore (15 a 29/08) e Halloween (24/10 a 02/11):** três missões leves, duas bastam, um prêmio para
   escolher. A skin é da edição de 2027; banner e sala voltam todo ano.
5. **Dia das Crianças (10 a 18/10):** presente, sem missão. Tudo o que vem na caixa é da edição de 2027; o de
   2028 é outro. Ter aberto o de um ano não fecha o do seguinte.
6. **Edição única é a coluna `event_edition`,** para qualquer prêmio, e não a contagem de festas da série. O
   Natal de 2026 e o Ano da Cabra foram marcados assim, e `private.unique_edition` saiu.
7. **Respeito:** o Folclore usa figuras da tradição popular (cobra de fogo, boto, vento da mata) no nosso traço,
   sem retratar povos ou religiões como fantasia. Nada lembra personagem conhecido.

## Consequências

- Cada festa nova precisa de: skin com camada `solto-`, peça de entrada, pedestal, banner, sala e registro em
  `FESTIVE_SKINS`, `entrance-pieces.ts`, `Aura.tsx`, `stands.ts`, `scene3d.ts`, `event.ts` e `rooms.ts`. O
  TypeScript acusa o que faltar nos quatro primeiros.
- Cada presente novo é uma entrada em `gift-art.ts`, pela chave da edição, com textos, partículas e música.
- Arte em `scripts/arte/{celebracoes,cenarios,entradas}.py`.
- Em 2028, cada festa pede uma skin nova; sem ela, o baú abre só com banner e sala, e o presente não aparece.
