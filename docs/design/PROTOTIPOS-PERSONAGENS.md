# Quatro protótipos de personagem

Rodada de 30/12/2026, em resposta ao "Plano de elevação artística e técnica" do dono. O piloto anterior
(`PILOTO-ACABAMENTO.md`) **não foi aprovado**. Nada daqui está no app: fica no ramo `piloto/acabamento`.

## 1. Diagnóstico por área

| Área | O que o piloto anterior mostrava | O que mudou |
| --- | --- | --- |
| Arte | Um rosto e um corpo com três roupas | Cada personagem nasce de uma ficha própria |
| Modelagem | Olho pintado na pele, cabelo em espinhos, placas soltas | Cabeça com pálpebra, globo ocular e boca; cabelo por guias com peso |
| Rigging | Ombreira girava com o braço; mão com dedos fundidos | Peso por peça; dedo a dedo nas garras, na manopla e no braço mecânico |
| Materiais | Uma resposta de luz para quase tudo | Dez superfícies com conta própria: pano, couro, metal, esmalte, osso, pele, cabelo, malha técnica, traço e olho |
| Renderizador | Contorno grosso, fundo igual para todos | Contorno fino, luz e estúdio por personagem, sombra no chão |
| Animação | Mesma postura e mesmos gestos | Postura, respiração, piscada e três gestos de cada um, com expressões |
| Desempenho | 135 mil triângulos, 6 MB | Seção 4 |

## 2. Fichas

| | Conceito | Silhueta | Paleta | Domina |
| --- | --- | --- | --- | --- |
| **Aurel**, herói lendário | O guardião que virou a própria muralha | Triângulo largo, asa num ombro, escudo-torre, manto | Marfim, ouro velho, azul | A asa e o escudo do sol |
| **Morghul**, vilão lendário | O rei que devorou o reino e nunca se saciou | Vertical e curvada, galhada torta, um braço enorme, foice | Osso, ferro esverdeado, vinho | A galhada e a garra |
| **Raiden Kuro**, guerreiro de anime | Aprendeu a bater olhando a tempestade | Juba ao vento, haori caído, calça larga, um punho de ferro | Branco e ciano, carmim, índigo | A juba e a manopla |
| **Íris Vektor**, futurista | Mapeia zonas onde ninguém volta | Cabelo de um lado só, gola torta, braço mecânico | Cerâmica, grafite, amarelo | A gola e o braço |

Todos são criações nossas. Nenhum usa partículas, aura ou fogo: a única luz própria é a dos visores da agente.

## 3. Processo

1. `scripts/arte/alta/gente.py` — ossatura, rosto, físico e expressões a partir da malha livre (CC0) do MakeHuman.
2. `pessoa.py` — pele pintada, olhos, cílios, sobrancelha, barba e cabelo por guias que sentem peso e não entram no corpo.
3. `p_<nome>.py` — roupa, armadura e arma exclusivas; `arsenal.py`, `placas.py` e `oficina.py` são ferramentas comuns.
4. `faz4.py` — simula o pano, pinta as texturas e grava um `.glb` comum, com esqueleto e expressões.
5. `prototipos/quatro` — a página, sobre o mesmo motor de movimento do app (`features/characters/motor/corpo.ts`).

**Modularidade.** Compartilham esqueleto, ferramentas e formato. Roupa, cabelo e arma são exclusivos. Para o Criador, só
corpo, rosto, cabelo e roupas comuns precisam ser combináveis; as skins lendárias seguem fechadas (ADR-120).

## 4. Motor e desempenho

Medição do dono em RTX 5060, 900 × 900, com o visual lendário do piloto anterior:

| Three.js WebGL | Three.js WebGPU | Babylon.js |
| --- | --- | --- |
| 1,4 ms | 3,8 ms | 1,5 ms |

Os três cabem com folga em 16 ms. O WebGL atual foi o mais rápido, é o menor para baixar e não pede reescrita. O tempo do
WebGPU inclui a espera pela placa a cada quadro, então a diferença real pode ser menor. A comparação usou os mesmos
modelos e a mesma conta de luz: ela não mede recursos que só um dos motores tem.

| Protótipo | Triângulos | Arquivo completo (2048) | Versão leve (1024) | Tempo de acabamento |
| --- | --- | --- | --- | --- |
| Aurel | 169.566 | 9,3 MB | 7,4 MB | 562 s sozinho |
| Morghul | 158.751 | 8,1 MB | 6,3 MB | 969 s, dois ao mesmo tempo |
| Raiden Kuro | 158.958 | 9,7 MB | 7,6 MB | 777 s, dois ao mesmo tempo |
| Íris Vektor | 161.215 | 7,8 MB | 6,4 MB | 913 s, dois ao mesmo tempo |

A versão leve só reduz as texturas: a malha é a mesma, por isso o ganho é pequeno. Acabamento feito em dois núcleos, sem
placa de vídeo.

Falta medir os quatro protótipos novos, em computador, notebook e celular. A página tem um botão para isso.

## 5. Migração, compatibilidade e volta

1. Aprovação visual dos quatro. Sem ela, nada avança.
2. Medição em celular e definição do limite de triângulos e textura por aparelho.
3. Lote 1: skins lendárias fechadas, uma a uma. Mesmo nome de skin e mesma missão; `CharacterLook` não muda.
4. Lote 2: Heróis e Vilões. Lote 3: corpos, rostos e cabelos do Criador. Lote 4: o resto.
5. Cada lote troca só os arquivos de arte daquela skin. As figuras 2D continuam até o fim, e voltar é desfazer o lote.
6. Antes do lote 1, decidir onde guardar os modelos: de 8 a 10 MB cada, o repositório não comporta o catálogo.

## 6. Em aberto

- Pano: capa e saia seguem ossos; em gesto extremo podem atravessar a perna ou o chão.
- Cabelo da juba e da agente acompanha a cabeça inteiro; as pontas ainda não balançam sozinhas.
- O olhar não segue a câmera nem o cursor.
- Triângulos: cerca de 160 mil por personagem. Listas e Salão precisam de versões menores.
- Só as skins fechadas foram provadas; roupas trocáveis neste acabamento ainda não.

## 7. Arquivos

Novos: `scripts/arte/alta/{gente,pessoa,faz4,p_heroi,p_vilao,p_lutador,p_agente}.py`, `prototipos/quatro/`. Alterados:
`oficina.py`, `arsenal.py`, `placas.py`, `rua.py` e `acaba.py`, na mesma pasta. Nenhuma dependência nova, nenhuma migration,
nenhuma variável de ambiente, nenhum arquivo de `src/` alterado. Os modelos prontos ficam na página de avaliação, fora do
repositório.
