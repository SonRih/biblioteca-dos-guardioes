# ADR-124 — Efeitos em profundidade, entradas em 3D e raridades que se veem

- **Status:** Aprovada (dono, 30/12/2026, 23h43: Bolhas do Mar "horrível", Engrenagens "não entendi muito bem", Névoa e Chamas "mal
  feito", Raios e Energia Dourada "não tá bom"; "definir muito bem o que é rara, épica e lendária", porque na mesma coleção as três
  chegavam igual)
- **Relacionadas:** ADR-095, ADR-106, ADR-107, ADR-116, ADR-121, ADR-122, ADR-123
- **Substitui:** o motor de efeitos da ADR-119 e as entradas em CSS das ADR-106, 107 e 116

## Contexto

Os efeitos eram um desenho chapado por cima da foto: fogo em faixas de cor, sem relação com o corpo, igual para todo mundo. As
entradas eram recortes em CSS, e a raridade só aparecia no nome.

## Decisão

1. **O efeito existe em volta do corpo.** Cada camada tem lugar no espaço e sai em duas imagens, uma atrás e outra na frente da
   pessoa. Gira com ela no palco 3D e acompanha a câmera.
2. **O contorno manda.** O motor recebe a silhueta de quem está no meio (da foto ou do palco). Fogo e energia nascem dela, e a luz do
   efeito acende a borda do corpo.
3. **WebGL 2 puro, numa tela só**, fora da página, que desenha todos (como na ADR-119) e só é baixada quando alguém na tela tem
   efeito. Sem biblioteca nova. Um relógio divide o tempo de cada quadro entre os efeitos à vista; no aparelho que não acompanha,
   eles ficam menores e mais lentos antes de a página engasgar.
4. **Nada é guardado entre um quadro e outro:** tudo é conta do instante. O fogo volta no tempo, contra a corrente, até onde nasceu.
5. **A receita é dado.** `aura/estilos.ts` lista as camadas de cada efeito: 22 livres, 14 de épicas, 16 de lendárias e 8 de festa.
6. **Raridade é o que se vê:**

   | | Visual | Luz da cor | Efeito | Entrada |
   |---|---|---|---|---|
   | Incomum | completo | — | — | facho de luz |
   | Rara | completo | sim | — | facho de luz (1,6 s) |
   | Épica | completo | sim | próprio, com duas ou três camadas | cai do alto e racha o chão (2,2 s) |
   | Lendária e edição única | completo | sim | uma cena só dela | do escuro, com câmera e golpe (5,6 s) |

   O Guarda-roupa explica isso com um personagem de cada.
7. **Entradas em 3D.** O palco move o corpo, a luz e a câmera (`alto/chegada.ts`), e o motor de efeitos pinta o resto
   (`aura/chegada.ts`). Tocam ao abrir a skin em cena e ao conquistá-la. Sem 3D ou com os efeitos desligados, a pessoa já está lá.
8. **Nomes:** "Bolhas do Mar" vira "Dança do Mar", e "Engrenagens", "Relógio do Tempo", com um mostrador que marca a hora do aparelho.

## Alternativas

- **Sprites de fogo e fumaça simulados:** bonitos, mas são centenas de KB por efeito e não seguem o corpo.
- **Efeitos dentro da cena do three.js:** não serviriam às fotos, que são a maior parte das telas, e obrigariam a baixar o motor 3D.
- **Simulação de fluido em tempo real:** exige texturas de ponto flutuante e estado por personagem.

## Consequências

- Saem `shared/fx/flow.ts`, as entradas em CSS, as peças `entrada-*.webp` e as partículas que só os efeitos usavam.
- Doze efeitos livres novos ficam prontos e aparecem quando o banco os oferecer (entrega dos prêmios).
- Falta medir em celular de verdade quantos efeitos cabem numa tela.
