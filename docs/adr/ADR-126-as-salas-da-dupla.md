# ADR-126 — As cinco salas da dupla

- **Status:** Aprovada (dono, 30/12/2026, 23h43: a sala do Salão que evolui "tá bem simples, bem mal feito"; "então melhora tudo,
  sem exceção")
- **Relacionadas:** ADR-080, ADR-092, ADR-095, ADR-099, ADR-114, ADR-122, ADR-123
- **Substitui:** a arte da sala das ADR-080 e 092 e o que cada nível acrescentava a ela

## Contexto

Os cinco níveis de parceria mostravam o mesmo cômodo escuro com um objeto a mais. Do primeiro ao último, quase nada mudava, e a sala
não acompanhou os personagens novos.

## Decisão

1. **Cada nível é um lugar.** Garagem, sala de jogos, quartel, fliperama e Grande Salão, com luz, materiais e móveis próprios. O sofá
   e o ângulo são sempre os mesmos: dá para reconhecer que é a sala da dupla, e ela cresceu.
2. **O último lugar é a própria biblioteca.** Do lado de dentro do portão da ADR-125: as estantes de jogos do chão ao teto, a janela
   da aurora e os controles de ouro.
3. **Camadas.** Fundo, com a sombra de quem senta; o que fica na frente dos pés; e o brilho das luzes em dois turnos, que respira
   devagar (fogo, neon, aurora). Com os efeitos desligados, fica aceso e parado. Uma miniatura serve às listas.
4. **A câmera, a parede e o chão não mudam** em relação à sala antiga: as decorações de festa e a do Natal continuam cabendo.
5. **Os mascotes moram na sala.** O de cada um aparece do lado do dono, no tamanho e com o traje do nível dele: sentado ou deitado
   no chão, na frente do sofá, ou voando atrás dele, para a asa não passar no rosto de ninguém. É uma pose nova do estúdio de fotos
   (`chao`), tirada com a câmera da sala.
6. **O quadro do herói cresce com a tela.** Em monitor largo, o do Salão e o da página do herói ficam mais altos, para a sala ocupar o
   espaço que sobrava.
7. **Ver a sala inteira.** No Salão e na página do herói, abre em tela cheia, com as cinco: as que já são da dupla, para usar, e as
   próximas, para saber como ficam. No celular, o dedo leva para os lados.
8. **Tudo desenho próprio.** Os quadros da parede e o que se vê pelas janelas são artes do app. As estantes têm jogos de frente,
   consoles e controles, nunca lombadas.

## Alternativas

- **Sala em 3D no navegador:** pesaria mais que os personagens e disputaria com o herói, que já é o 3D da página (ADR-114).
- **Uma sala montada peça por peça pela pessoa:** é outro produto. A decoração de festa já dá a escolha que a sala pede.

## Consequências

- Só a sala que aparece é baixada (de 90 a 156 KB, com as camadas); as listas usam as miniaturas, de 14 a 26 KB.
- Sentado, montado ou de braço erguido, o que tem osso próprio (asas, o que voa em volta) segue o corpo. Asas abertas afastam a
  câmera da foto e do palco até caberem. As fotos guardadas no aparelho são tiradas de novo (`ENGINE` 4).
- O nível, os limites e a escolha da sala não mudam, e o banco também não.
- `scripts/arte/amizade.py` fica só com as peças que outras cenas usam; as salas são de `scripts/arte/salas.py`.
