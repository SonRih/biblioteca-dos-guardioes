# Evolução visual: personagens em estilo anime

Levantamento e proposta pedidos em 28/12/2026. **A etapa 1 está feita (ADR-116). As etapas
2 a 4 foram feitas juntas em 29/12, num estilo mais próximo de figura de coleção (ADR-117). A seção "O piloto"
descreve a primeira tentativa, que foi deixada de lado.**

## Como é hoje

| Assunto | Situação |
| --- | --- |
| Personagem | Peças modeladas por código no Blender (`scripts/arte`), renderizadas em cor neutra. O navegador empilha e pinta no `canvas` (`draw.ts`), em quatro poses: em pé, vitória e dois lugares no sofá |
| 3D | As mesmas peças como malha, sem textura, giradas com `three` (`scene3d.ts`) |
| Skins | Prêmio no banco (`rewards`: raridade, coleção, missões, etapa anterior) e peça de mesmo nome na arte |
| Coleções | Seis, com rara, épica e lendária em ordem; ofícios, níveis e festas à parte |
| Animação | CSS, partículas em `canvas` e entradas próprias das lendárias e das festas. Sem biblioteca de animação, e não faz falta |
| Cartas | Já têm reflexo, holografia, virada e abertura de envelope (ADR-093 e 102) |

## Limites

- **Proporção:** o boneco tem duas cabeças de altura. É isso, mais que os detalhes, que dá o ar infantil.
- **Quantidade:** 1.669 imagens nas quatro poses e uma malha por peça. Mudar o corpo exige refazer todas.
- **Sem esqueleto:** as peças não dobram. Movimento novo é por parte inteira (cabeça, capa, cabelo) ou pose nova.
- **Peso:** 21 MB de imagens e 23 MB de malhas, baixados por peça. A troca não pode aumentar o que cada tela baixa.

## O piloto

Todas as peças saem das mesmas seis formas (`base.py`). Uma mudança de proporção nelas leva o catálogo inteiro para
cerca de quatro cabeças de altura, e tudo continua combinando. O piloto prova isso e refaz rosto, olhos, cabelo em
mechas, mãos com dedos, botas e uma roupa completa. Também mostra o limite: roupa só reproporcionada fica correta,
mas simples; para o nível pedido, precisa ser remodelada. Código no ramo `piloto/anime`, fora do app.

## Etapas

1. **Vida e apresentação** (feita): ADR-116.
2. **Corpo e rosto novos:** proporção, cabeça, olhos, bocas, sobrancelhas, barbas, mãos e tons de pele. Todas as
   peças convertidas de uma vez, para nunca haver dois estilos na mesma tela. Cabeça e mãos passam a sair em
   imagens separadas, para a cabeça mexer também fora do 3D.
3. **Cabelos e roupas livres:** cortes em mechas, casual, esportivo e executivo; acessórios conferidos contra cada
   chapéu, cabelo e gola.
4. **Skins, coleção por coleção:** remodelagem, na ordem Mar, Sombras, Oriente, Cyber, Runas e Mitos; depois níveis,
   ofícios e festas.
5. **Presença:** reações no Início, no perfil, nas cartas e ao completar coleção; poses por item na mão.

As etapas 2 e 3 vão para o ar juntas. Nenhuma pede mudança no banco: os nomes das peças continuam os mesmos, e o
que a pessoa montou ou ganhou é preservado. Tudo é arte nossa; nenhum personagem conhecido, nem disfarçado.
