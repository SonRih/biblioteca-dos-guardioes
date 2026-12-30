# Quatro protótipos de personagem

Primeira rodada de 30/12/2026, em resposta ao "Plano de elevação artística e técnica" do dono. O piloto anterior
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
| Aurel | 165.035 | 8,7 MB | 7,1 MB | 869 s, dois ao mesmo tempo |
| Morghul | 158.751 | 8,1 MB | 6,3 MB | 969 s, dois ao mesmo tempo |
| Raiden Kuro | 167.825 | 10 MB | 8,2 MB | 718 s, dois ao mesmo tempo |
| Íris Vektor | 161.215 | 7,8 MB | 6,4 MB | 913 s, dois ao mesmo tempo |

A versão leve só reduz as texturas: a malha é a mesma, por isso o ganho é pequeno. Acabamento feito em dois núcleos, sem
placa de vídeo.

No computador do dono (RTX 5060), a primeira rodada mediu 1,6 ms (Aurel), 1,4 (Morghul), 1,5 (Raiden) e 1,4 (Íris).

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

## 7. Segunda rodada (30/12, noite)

O dono viu os quatro e respondeu: vilão aprovado no visual, futurista e guerreiro com boa pegada, herói fraco; gestos
errados em todos, mãos e cabelo ruins, aspecto de "boneco de massinha". Pediu pesquisa de outras tecnologias.

### O que causava cada problema

| Queixa | Causa | Correção |
| --- | --- | --- |
| Gestos duros, golpe para o lado errado, um soco só | Eu inventava cada gesto por código, com alvos de mão | Movimento gravado por animador, passado osso a osso (`clipes.ts`) |
| Mão "segurando algo", garra virada para cima | Os dedos só tinham aberto e fechado | Cada dedo segue o movimento gravado |
| Mão esquerda do guerreiro deformada | Uma máscara cortava parte da malha | Máscara corrigida e modelo refeito |
| Tiro para o lado e sem efeito | Arma presa rígida à mão, sem efeitos | Arma com osso próprio e mira; clarão, projétil, cápsula e fumaça |
| Escudo dentro do ombro | Escudo rígido no antebraço | Escudo com osso próprio, que guarda o flanco |
| Cabelo de plástico, barba em escamas, sobrancelha grossa | Muitas peças finas em relevo, cada uma com sua luz | Mechas largas e lisas, sobrancelha em traço, luz única para a massa do cabelo |

### Pesquisa

**Motor.** Na RTX 5060 do dono, os protótipos levaram de 1,4 a 1,6 ms por quadro, para um limite de 16. O motor não é o que
segura o visual. O Unreal 5.9 (10/12/2026) voltou a exportar para navegador, mas em caráter experimental, com o renderizador
de celular e exigindo compilar o motor e um projeto em C++. Segue o Three.js.

**Movimento.** Universal Animation Library 1 e 2, de Quaternius: 86 movimentos na versão gratuita, licença CC0. O Mixamo tem mais,
mas não permite redistribuir os arquivos, e este repositório é público.

**Modelo.** É aqui que está o teto: esculpir por código não chega ao acabamento de uma ferramenta de personagem.

| Caminho | Serve para | Custo | Limite |
| --- | --- | --- | --- |
| Meshy (IA, a partir de desenho) | Skins com armadura, vilões, criaturas, armas | Conta grátis para testar; plano pago de US$ 20 por mês | No plano grátis os modelos são públicos e pedem crédito (CC BY 4.0) |
| VRoid Studio (pixiv) | Skins fechadas no estilo anime | Grátis, com uso comercial | **Não serve para o Criador:** os termos proíbem app que monte personagens com as peças deles |
| Hunyuan3D no computador do dono | O mesmo do Meshy, sem mensalidade | Grátis | A textura pede de 16 a 29 GB de memória de vídeo |
| Continuar por código | Ajustes, roupas simples, efeitos | Grátis | O teto visto nestas rodadas |

Prova na página: o "Modelo de exemplo" é o AvatarSample_C, do VRoid Studio (pixiv, uso e redistribuição permitidos, não é CC0).
Usa o mesmo motor e os mesmos movimentos do guerreiro, sem ajuste manual. Ou seja, o sistema aceita modelos de fora.

**Proposta.** Refazer o herói com o Meshy, na conta grátis, e comparar na mesma página. Só depois decidir o plano pago.

## 8. Decisões do dono e próxima rodada

**Estado: aguardando o sinal do dono.** Ele vai criar a conta na Meshy, ligar o conector e avisar. Só então a próxima atualização
começa. Anotado em 30/12/2026, às 19h49.

### Aprovado

- Os quatro personagens "estão muito bons agora"; o visual do vilão está excelente.
- Movimentos gravados: sequência de socos, salto com poeira no chão, braços cruzados com sorriso.
- O cabelo da futurista está bom.
- O modelo de exemplo virou a **referência de qualidade** para cabelo (movimento fluido e desenho definido), rosto e roupa.

### A melhorar

| Item | O que ele viu | Como resolver | Pronto quando |
| --- | --- | --- | --- |
| Cabelo do herói | Parece pena, ou massinha | Mechas em fita com fio pintado, no lugar de volumes lisos | De perto, lê como cabelo, e não como peça |
| Cabelo do vilão | Palitos presos que só seguem a cabeça | Volume por camadas, brilho e corrente de ossos por grupo de mechas | Balança com atraso e assenta depois do golpe |
| Cabelo do guerreiro e da futurista | Bons, sem movimento próprio | Mesma corrente de ossos | Idem |
| Garra do vilão | Melhorou, ainda ruim | Refazer dedos e lâminas; revisar parado, atacando e invocando | Nenhuma lâmina torta ou virada em nenhum gesto |
| Capa do herói | Ainda entra no corpo | Colisão da capa com costas, pernas e escudo | Nenhum atravessamento nos três gestos, em 360 graus |

### Skin base

O dono quer um boneco inicial no estilo do modelo de exemplo, para as pessoas modificarem; os outros viram skins raras, épicas e
lendárias.

- O modelo de exemplo (AvatarSample_C) **não pode** ser essa base: a licença proíbe usá-lo em criador de personagens.
- Candidato: `HairSample_Male`, da mesma ferramenta, em domínio público (CC0 gravado no próprio arquivo). Testado no nosso motor com
  os movimentos do guerreiro, sem ajuste. SHA-256 `7aeca142dabbc26ba0f5b9c998c8f3cb6df341287d67788427ac837223785a3f`.
- Antes de usar: confirmar a licença na página oficial deste modelo, criar rosto, cabelo e roupa nossos por cima, e fazer a base
  feminina adulta. Não usar os modelos da mesma família que têm história de estudante.

### Ordem da próxima rodada

1. Herói pela Meshy, com a conta grátis, ao lado do atual, para o dono escolher.
2. Cabelo com movimento nos quatro, garra e capa.
3. Skin base, masculina e feminina.
4. Página de avaliação atualizada e medição no celular, que ainda falta.
5. Com o aval dele, levar ao site: aprovar o ADR-121, decidir onde guardar os modelos, criar as versões leves e converter por lote.

## 9. Arquivos

Novos: `scripts/arte/alta/{gente,pessoa,faz4,armas,movimentos,p_heroi,p_vilao,p_lutador,p_agente}.py` e `prototipos/quatro/`.
Alterados: `oficina.py`, `arsenal.py`, `placas.py`, `rua.py` e `acaba.py`, na mesma pasta, e `src/features/characters/motor/corpo.ts`,
que ganhou `play` (movimento gravado) e a regra de o tecido não atravessar o chão. Nada disso está em produção.

A página de avaliação usa `@pixiv/three-vrm` (MIT) só para ler o modelo de exemplo; o app não ganhou dependência. Nenhuma migration
e nenhuma variável de ambiente. Os modelos prontos ficam na página, fora do repositório.
