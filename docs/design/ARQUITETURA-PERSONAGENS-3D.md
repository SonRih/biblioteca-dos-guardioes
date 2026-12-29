# Arquitetura dos personagens 3D: auditoria e proposta

Estudo de 29/12/2026. Decisão em `docs/adr/ADR-118-esqueleto-unico-dos-personagens.md` (aprovada). **Aprovada e feita em 29/12: a decisão final está na ADR-118.** O protótipo está no
ramo `prototipo/esqueleto`, em `prototipos/personagem-3d` e `scripts/arte/prototipo`, fora do app.

## 1. Auditoria

| Pergunta | Hoje |
| --- | --- |
| Construção | Peças modeladas por código no Blender (`scripts/arte`), sobre a malha de `dados/corpo.npz` (CC0, 104 ossos) |
| Combinação | `characterLayers` (`look.ts`) transforma as escolhas em uma lista ordenada de camadas |
| Modelos 3D | `modelo.py` grava um glTF por camada, na pose em pé, sem textura e sem ossos; `exportar.py` comprime com gzip |
| Desenho | 2D: imagens neutras empilhadas e coloridas em `canvas` (`draw.ts`), em cinco enquadramentos. 3D: `scene3d.ts`, aberto por `Turntable.tsx` quando a pessoa pede |
| Personalização | `CreatorPage.tsx` altera um `CharacterLook`; cada troca redesenha na hora |
| Armazenamento | `character_look` (JSON) em `user_settings` e `companions`, mais os visuais salvos. `private.character_look_ok` confere o formato e `private.look_allowed`, o que a pessoa ganhou |
| Skins | O prêmio libera valores de roupa, chapéu e mãos com o mesmo nome da arte |
| Acessórios | Modelados no lugar, em volta do corpo; `figura.assenta` faz o ajuste. No 3D, presos à cabeça, às costas ou ao peito por nome |

**Tamanho:** 575 modelos (34,3 MB) e 3.168 imagens (17 MB) no repositório. Cada personagem baixa só as próprias peças:
cerca de 420 KB no 3D com moletom.

**Limites**

- A pose é aplicada antes de exportar, e os ossos se perdem. Braços e pernas não se mexem.
- A roupa inclui calça e bota. São 81 arquivos `roupa-*`, com 15,9 MB, e boa parte repete a mesma perna.
- Cada cor de material vira uma ordem de desenho.
- A luz do 3D não tem sombra projetada nem contorno; o boneco perde definição em relação à imagem.
- Expressão muda só por troca de peça, e piscar não existe no 3D.

**Preservar:** `CharacterLook`, `characterLayers`, catálogo, regras no banco, imagens 2D como reserva, carga sob demanda,
descarte de recursos, pausa fora da tela, respeito a movimento reduzido e todo o `scripts/arte`.

## 2. Alternativas

| Critério | A. Three.js com esqueleto | B. VRM | C. Blender próprio |
| --- | --- | --- | --- |
| Papel | Mostra e anima | Formato e biblioteca | Produz os modelos |
| Compatível com `three` 0.188 | Já em uso | Sim (`@pixiv/three-vrm` 3.7.0 aceita a partir de 0.137) | Não se aplica |
| Pacote 3D comprimido | 163 KB (+4) | 196 KB (+37) | Sem efeito |
| Catálogo atual | Convertido | Refeito | Aproveitado |
| Troca de peças | Nativa: arquivos separados, um esqueleto | Montagem própria sobre avatares inteiros | Nativa |
| Expressões | Troca de peças; mistura suave é trabalho nosso | Prontas | Produz as formas |
| Cabelo e capa | Corda de ossos própria | Molas prontas | Define os ossos |
| Manutenção | Média | Baixa no código, alta na arte | Média, repetível |
| Escala | Alta | Limitada pela modelagem à mão | Alta |

Tamanhos medidos com esbuild, o mesmo código de base e gzip. **Recomendação: A e C juntas.**

## 3. Arquitetura

- **Peça:** glTF com posição, normal, cor (e se é tingível), acabamento (aspereza, metal, brilho, sombra) e ossos.
- **Pesos:** copiados da malha do corpo pelos pontos mais próximos. Cabeça e itens de mão são rígidos; placa de metal
  segue um osso; saia divide o peso entre as duas pernas; capa e cabelo comprido têm corda própria.
- **Encaixes:** cabeça, pulsos, peito, costas e quadril são ossos; o item já nasce na posição.
- **Sobreposição:** cada roupa é uma casca com folga em relação ao corpo. Falta um teste automático que mova o esqueleto
  e aponte peças que atravessam.
- **Movimento:** função do tempo que devolve alvos, com passagem suave entre um e outro. Pode ser ligada a skin ou prêmio
  por nome, como as auras.
- **Raridade:** rara com detalhe próprio; épica com camadas e tecido solto; lendária com modelagem exclusiva, movimento
  próprio e efeito da coleção. O brilho só acompanha.
- **Aparelhos:** modo completo (sombra e contorno) e modo leve (sem os dois); abaixo disso, a imagem 2D. Um 3D por tela.

## 4. Protótipo

Treze camadas de cabeça, cabelo e rosto mais seis roupas divididas em três partes, com proporção atual, anime e chibi;
parado, saudação, vitória, dança, combate e apresentação; armadura nova em placas soltas.

| Medida (moletom, franja, headset) | Hoje | Protótipo |
| --- | --- | --- |
| Ordens de desenho por quadro | 27 | 33, já com sombra e contorno |
| Triângulos por quadro | 49 mil | 147 mil (a malha é a mesma; sombra e contorno a repetem) |
| Download comprimido das peças | 424 KB | cerca de 530 KB, com três bocas e três olhos |
| Texturas | Nenhuma | Nenhuma; um mapa de sombra de 1536 px |

A armadura nova soma cerca de 640 KB, acima do que a produção deve aceitar por skin; a meta sugerida é 350 KB.

**Não medido:** quadros por segundo e memória de GPU em aparelho real (o ambiente de teste não tem placa de vídeo).

**Defeitos conhecidos:** dedos tortos na mão aberta; placas antigas que se soltam; capuz com facetas de perto.

## 5. O que muda

| Arquivo | Mudança |
| --- | --- |
| `scripts/arte/modelo.py` | Grava ossos, pesos, acabamento e sombra; separa tronco, pernas e pés |
| `scripts/arte/figura.py` e `moldes.py` | Mão aberta, barra da bota, marcação de placa rígida |
| `scene3d.ts` | Dividido em esqueleto, movimentos, material e palco |
| `Turntable.tsx`, `AutoTurn.tsx` | Movimento e modo leve |
| `look.ts`, `catalog.ts` | `legs` e `feet` opcionais (fase 5) |
| `CreatorPage.tsx`, `creator-tabs.ts` | Abas de pernas e pés (fase 5) |
| `catalog-art.test.ts` | Confere partes, ossos e tamanho máximo |
| Migration nova | Aceitar `legs` e `feet` (fase 5) |

**Assets:** esqueleto, 575 peças convertidas, mão aberta e fechada, olhos fechados, imagens refeitas e modelagem nova das
lendárias.

## 6. Plano

| Fase | Entrega | Complexidade | Risco principal | Volta atrás |
| --- | --- | --- | --- | --- |
| 1 | Medida em celular e escolha da proporção | Baixa | Aparelho fraco | Nada mudou |
| 2 | Catálogo convertido e teste de peças que atravessam | Média | Roupas rígidas antigas | Nada mudou no site |
| 3 | "Girar em 3D" com esqueleto, atrás de uma chave | Média | Desempenho | Desligar a chave |
| 4 | Imagens 2D refeitas dos mesmos modelos | Média | Diferença entre foto e 3D | Imagens anteriores |
| 5 | Tronco, pernas e pés no Criador | Média | Regra de item ganho por parte | Campos nulos |
| 6 | Skins refinadas, lendárias primeiro | Alta | Peso e volume de arte | Peça anterior |

`CharacterLook` antigo continua válido em todas as fases: campo ausente vira nulo na leitura, como já acontece.
