# ADR-118 — Esqueleto único para os personagens 3D

- **Status:** Proposta (29/12/2026). Nada disto está no app; depende da aprovação do dono do produto.
- **Contexto:** `docs/design/ARQUITETURA-PERSONAGENS-3D.md`
- **Relacionadas:** ADR-092, ADR-096, ADR-104, ADR-106, ADR-116, ADR-117

## Contexto

As peças dos personagens saem do Blender com a pose já aplicada. No 3D, só partes inteiras se mexem (cabeça, capa,
cabelo comprido). Movimento novo exige pose nova e novas imagens, e a roupa é uma peça só, da gola à bota. A malha do
corpo adotada na ADR-117 já traz esqueleto e pesos, que hoje são descartados na exportação.

## Decisão proposta

1. Manter Three.js no app e Blender por código em `scripts/arte`. Sem dependência nova; VRM fica de fora.
2. Exportar cada peça com até quatro ossos por ponto, presa a um esqueleto único. Uma peça é uma malha, com cor,
   acabamento e sombra de contato por ponto, sem textura.
3. Descrever movimentos por alvos (mãos, pés, quadril, cabeça), resolvidos no app. O mesmo movimento serve a qualquer
   roupa e proporção.
4. Tratar proporção como dado do esqueleto, e não da malha.
5. Dividir a roupa em tronco, pernas e pés. `CharacterLook` ganha `legs` e `feet` opcionais; nulo significa "os da roupa".
6. Manter as imagens 2D como padrão nas listas e como reserva sem WebGL, geradas dos mesmos modelos.

## Consequências

- O catálogo é convertido, não refeito. Placas rígidas antigas e a mão aberta pedem revisão.
- Personagens salvos, prêmios e guarda-roupa continuam válidos. Só o item 5 precisa de migration, em
  `private.character_look_ok` e `private.look_allowed`, com colunas e políticas inalteradas.
- O desenho fica mais caro por causa do contorno e da sombra: precisa de modo leve e de medida em celular real.

## Alternativas

- **VRM (`@pixiv/three-vrm`):** boa biblioteca, com expressões e molas prontas. Pede refazer o catálogo à mão e não
  resolve a troca de peças, que continuaria sendo nossa.
- **Continuar com peças rígidas:** mais barato, mas sem movimento de braços e pernas.
