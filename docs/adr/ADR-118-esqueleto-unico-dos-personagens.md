# ADR-118 — Esqueleto único para os personagens 3D

- **Status:** Aprovada (dono, 29/12/2026: "pode fazer tudo")
- **Contexto:** `docs/design/ARQUITETURA-PERSONAGENS-3D.md`
- **Relacionadas:** ADR-092, ADR-096, ADR-104, ADR-106, ADR-116, ADR-117

## Contexto

As peças dos personagens saem do Blender com a pose já aplicada. No 3D, só partes inteiras se mexem (cabeça, capa,
cabelo comprido). Movimento novo exige pose nova e novas imagens, e a roupa é uma peça só, da gola à bota. A malha do
corpo adotada na ADR-117 já traz esqueleto e pesos, que hoje são descartados na exportação.

## Decisão

1. Manter Three.js no app e Blender por código em `scripts/arte`. Sem dependência nova; VRM fica de fora.
2. Exportar cada peça com até quatro ossos por ponto, presa a um esqueleto único. Uma peça é uma malha, com cor,
   acabamento e sombra de contato por ponto, sem textura.
3. Descrever movimentos por alvos (mãos, pés, quadril, cabeça), resolvidos no app. O mesmo movimento serve a qualquer
   roupa e proporção.
4. Dois corpos adultos, masculino e feminino, na mesma malha (formas CC0 do MakeHuman). A peça é modelada uma vez, no
   corpo neutro, e cada ponto guarda onde fica nos dois. Rosto feminino: maxilar mais fino, olhos maiores, boca menor.
5. Proporção de adulto alto e magro, rosto afunilado e olhos menores. A cabeça grande do protótipo não foi adiante: o
   dono pediu um visual mais agressivo.
6. As imagens 2D são fotografadas pelo mesmo motor do app (`scripts/arte/fotos`), e não mais pelo Blender: a foto e o 3D
   saem iguais. O corpo feminino tem pasta própria só com o que muda nele (`pe-f`, `esq-f`…).
7. `CharacterLook` ganha `body` (`m` ou `f`); sem ele, vale `m`.
8. A divisão da roupa em tronco, pernas e pés fica fora: não foi pedida, e multiplicaria as peças.

## Consequências

- O catálogo foi convertido, não refeito. A mão aberta ainda pede modelagem própria.
- Os modelos passam de 34 para cerca de 49 MB no repositório; cada personagem baixa só as próprias peças.
- Personagens salvos, prêmios e guarda-roupa continuam válidos. A migration só ensina `private.character_look_ok` a aceitar
  `body`.
- O desenho fica mais caro por causa do contorno e da sombra: em aparelho que não acompanha, saem
  primeiro os dois, e só depois o movimento. A velocidade em celular real ainda não foi medida.

## Alternativas

- **VRM (`@pixiv/three-vrm`):** boa biblioteca, com expressões e molas prontas. Pede refazer o catálogo à mão e não
  resolve a troca de peças, que continuaria sendo nossa.
- **Continuar com peças rígidas:** mais barato, mas sem movimento de braços e pernas.
