# ADR-123 — Mascotes que crescem, andam e carregam gente

- **Status:** Aprovada (dono, 30/12/2026, 23h43: mascotes que se mexem, maiores, com pelo "para não parecer que é um boneco de argila";
  "cada mascote tem o seu próprio nível conforme o uso"; os grandes servem de montaria, com armadura; "um cavalo alado ficaria bacana")
- **Relacionadas:** ADR-050 (XP), ADR-097, ADR-104, ADR-121, ADR-122
- **Substitui:** os dez mascotes parados da ADR-097 e a cor única deles

## Contexto

O mascote era uma peça parada ao lado do personagem, de plástico, sempre do mesmo tamanho. Não se mexia, não mudava com o tempo e
não tinha relação com o que a pessoa joga.

## Decisão

1. **Cada mascote tem o próprio nível, de 1 a 30.** Ele ganha o XP que a pessoa ganhou **enquanto ele estava com ela**. Trocar de
   mascote não leva o nível: o outro continua de onde parou. O XP da pessoa não muda, nem é dividido.
2. **O nível é conta, não registro.** `pet_periods` guarda de quando a quando cada mascote esteve com a pessoa (quem escreve é o
   servidor, em `set_character`). `user_pets` é cache: soma os eventos do ledger de XP dentro dos períodos. Jogo apagado tira o XP do
   mascote que o tinha ganhado; voltar da lixeira devolve; `rebuild_xp` refaz tudo.
3. **Curva:** nível N pede `ritmo × (N² − 1)`, a mesma forma da curva da pessoa. O ritmo é a raridade: 2 (incomum), 3 (rara e
   especial), 4 (épica e única) e 5 (lendária). Adulto custa de 1.798 a 4.495 de XP.
4. **O tamanho segue o nível**, um pouco por nível, do filhote ao adulto. As fases têm nome no 1, no 10, no 20 e no 30.
5. **O que o nível abre:** coleira (10), sela e montaria (20), armadura (30). O banco confere (`private.look_allowed`).
6. **Montaria.** Onze dos 22 carregam gente. Montada, a pessoa vai com as mãos nas rédeas e as armas guardadas; o bicho galopa, empina
   e, quem tem asa, voa. Os gestos de luta ficam para quando ela está a pé.
7. **O nível vai junto com o visual.** O servidor escreve `petLevel` em `character_look` quando a pessoa salva e quando o mascote
   cresce. Assim toda tela sabe o tamanho dele sem outra consulta. O que o cliente mandar nesse campo é ignorado.
8. **Criaturas próprias, feitas em código.** `scripts/arte/criaturas` esculpe cada uma, com esqueleto, pelo por ponto, olhos e trajes
   cortados do próprio corpo. São 22 arquivos, 4,5 MB no total; cada pessoa baixa só o dela (40 a 285 KB).
9. **Pelo em camadas.** A pele é desenhada 18 vezes, cada vez um pouco mais para fora, e em cada camada só aparecem os fios que chegam
   até ali. No celular são 8 camadas; no aparelho que não acompanha, também saem contorno e sombra.
10. **Movimento por conta, sem clipe.** A passada e a velocidade são a mesma conta, e o pé no chão não escorrega em nenhuma idade.
    Pequeno, o mascote passeia em volta da pessoa; grande, fica ao lado.
11. **Vinte e dois mascotes:** três incomuns, sete raros, seis épicos, cinco lendários e um **especial**, raridade nova para o que tem
    história no app: o Vira-lata Caramelo, que vem com o primeiro jogo zerado.

## Alternativas

- **Nível por tempo com o mascote:** premiaria deixar o app aberto. XP vem do que foi jogado.
- **XP gravado em cada evento:** o ledger é refeito de tempos em tempos, e a informação se perderia. O período é um fato à parte.
- **Modelos e animações prontos:** os gratuitos não têm pelo, nem o mesmo estilo, nem servem em filhote e adulto; os pagos foram
  descartados pelo dono em 30/12.

## Consequências

- Quem já tinha um mascote ao lado começa a criá-lo do nível 1 no dia da publicação.
- A cor única (`petColor`) deixa de existir; no lugar entram as cores por parte (`mascote.x` e, no traje, `arreio.x`).
- A conta de testes escolhe o nível dos mascotes no Laboratório.
- Falta medir em celular de verdade quantas camadas de pelo ele aguenta.
- As missões de cada mascote são provisórias: a revisão de todos os prêmios vem numa entrega própria.
