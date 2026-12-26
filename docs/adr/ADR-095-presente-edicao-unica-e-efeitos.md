# ADR-095 — Presente, edição única, efeitos e som

- **Status:** APROVADA (dono, 25/12/2026: "pode fazer um presente de natal, com uma recompensa única que
  aparece hoje e depois não aparece mais"; "no natal do ano que vem tem outro item diferente"; "pode ter
  mais de um item, itens com efeitos de iluminação e partículas, efeitos de som se habilitado pelo
  usuário")
- **Emenda:** ADR-094 (evento de presente e tipos novos de item) e ADR-092 (a aparência ganha o efeito)
- **Relacionadas:** ADR-028 (sem sorteio, moeda ou loja), ADR-091 (baú do ano), ADR-093 (cartas)

## Decisão

1. **Presente é um evento sem missão** (`events.kind = 'GIFT'`). Dentro das datas, quem tem conta abre e
   recebe **tudo**, uma vez. `claim_gift` entrega e pode ser repetida sem efeito. Fora das datas, recusa.
2. **Natal de 2026:** de 25/12/2026 a 06/01/2027 (Dia de Reis), para dar tempo a quem está viajando.
   Sete itens: cartão, título, moldura, banner, decoração da sala, efeito e skin.
3. **Edição única** substitui "lendária" para o que vem de festa que não se repete: série com uma edição
   só. O nome da categoria aparece no item. Depois das datas, quem não abriu não vê mais o que tinha
   dentro; quem abriu fica com tudo para sempre. Cada Natal é uma série nova, com outros itens.
4. **Três tipos novos de item.**
   - `CHARACTER_AURA` (`aura-<nome>`): efeito em volta do personagem, com qualquer roupa. É a chave `aura`
     da aparência, recusada pelo banco se não foi ganha.
   - `ROOM_DECOR` (`sala-<nome>`): decoração da sala do Salão. Uma por vez, gravada só por
     `set_room_decor`.
   - `KEEPSAKE` (`cartao-<nome>`): lembrança com um retrato da jornada (`user_rewards.evidence`), tirado
     pelo servidor no dia da abertura. Não é recalculado: é uma foto daquele dia. Só o dono lê.
5. **Vários eventos ao mesmo tempo.** `my_wardrobe` devolve a lista. Evento de missão aparece até 90 dias
   antes; presente, só no dia.
6. **Efeitos no navegador, sem biblioteca** (`src/shared/fx`): partículas em canvas, luzes em camadas de
   imagem que acendem em turnos. Param fora da tela, com a aba escondida, com "reduzir movimento" do
   sistema e com "Efeitos animados" desligado. Miniaturas ficam acesas e paradas. Nada pisca mais de
   uma vez por segundo (WCAG 2.3.1) e tudo o que se mexe pode ser parado (2.2.2).
7. **Som desligado até a pessoa ligar**, na tela do presente ou em Preferências. É gerado na hora pelo
   navegador: nenhum arquivo de áudio nem gravação de terceiros. A música do Natal é "Noite Feliz" (Franz
   Xaver Gruber, 1818), em domínio público.
8. **Preferência de efeitos e som é do aparelho** (`localStorage`), como o lembrete de sessão: o celular
   pode ficar mudo e o computador não.
9. **Arte própria** (`scripts/arte/natal.py`, `luzes.py`, `skins.py`). A regra de personagens da ADR-094
   continua: nada de personagem conhecido.

## Consequências

- O próximo Natal precisa de uma série, sete itens e arte nova antes de 25/12/2027.
- O app só mostra evento, efeito, decoração ou cartão que conhece: a migration pode ir ao ar antes da
  tela, e a tela antes da migration.
- O presente não rende XP e não aparece no feed.
