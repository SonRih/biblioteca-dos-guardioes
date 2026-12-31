# Quatro protótipos de personagem

Registro das rodadas de 30/12/2026, em resposta ao "Plano de elevação artística e técnica" do dono. O piloto anterior
(`PILOTO-ACABAMENTO.md`) **não foi aprovado**. Os quatro e a skin base foram aprovados no mesmo dia e entraram no app: a seção 11
diz como ficou, e a `ADR-121`, o que foi decidido. A página dos protótipos ficou no histórico do ramo `piloto/acabamento`.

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
5. A página, sobre o mesmo motor de movimento do app (`features/characters/motor/corpo.ts`).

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

## 8. Decisões do dono (30/12)

- **19h49:** os quatro "estão muito bons agora"; vilão excelente. Faltavam cabelo, garra do vilão e capa do herói. O modelo de
  exemplo virou a referência de cabelo, rosto e roupa, e a ideia de uma **skin base** que a pessoa modifica, com as outras como
  raras, épicas e lendárias. "Com essas melhorias, a gente pode já soltar para o site."
- **20h14:** nada de mensalidade. O Meshy pago saiu do plano. A versão grátis dele fica de reserva: permite uso no site com
  crédito, mas deixa os modelos públicos.

## 9. Terceira rodada (30/12, noite)

| Pedido | O que foi feito | Onde |
| --- | --- | --- |
| Cabelo com volume, brilho e movimento | Tufos de fitas com fio pintado; o brilho corre ao longo do fio e anda com a luz; até 22 correntes de ossos com mola por cabeça | `cranio.py`, `fios.py`, `cabeleira.py`, `molas.ts` |
| Capa que não entra no corpo | Grade de 63 pontos ligados como pano, empurrada para fora dos volumes do corpo e do chão | `encaixa.py`, `molas.ts` |
| Garra do vilão | Mão remodelada aberta, maior e de dedos compridos; ossos com nó, unhas em gancho, que não furam mais a palma. O ataque foi espelhado: quem golpeia é a garra, com quatro riscos | `p_vilao.py`, `clipes.ts` (`garra`), `efeitos.ts` |
| Skin base | Moletom com o emblema, dois corpos, oito peças de cor livre, cabelo nosso | `base.py`, `p_base.py` |

Também entrou: a arma gira na mão em vez de atravessar o chão, a cabeça encara o adversário durante o golpe, vento ao correr,
mãos soltas em repouso e a faixa de pescoço do guerreiro.

### Skin base e licença

Parte de `HairSample_Male`, do VRoid Project (pixiv). A
[página oficial](https://vroid.pixiv.help/hc/en-us/articles/4402614652569-Do-VRoid-Studio-s-sample-models-come-with-conditions-of-use)
lista `HairSample_Male` e `HairSample_Female` como CC0, com direitos renunciados e sem limite de uso; o próprio arquivo diz o mesmo
(SHA-256 `7aeca142dabbc26ba0f5b9c998c8f3cb6df341287d67788427ac837223785a3f`). Consultada em 30/12/2026.

- Ficaram do original: rosto, moletom, calça, sapato e mãos. São nossos: cabelo, proporções dos dois corpos, texturas neutras,
  sombra de contato, emblema e cores.
- O corpo feminino sai do mesmo modelo, com ombro, tronco e braço próprios. Os modelos femininos da família parecem jovens demais e
  não foram usados.
- Não misturar peças feitas na versão atual do VRoid Studio: os termos dela proíbem criador de personagens.
- O AvatarSample_C e o leitor `@pixiv/three-vrm` saíram da página. Não há mais código para modelos de fora: a base entra no nosso
  esqueleto e usa a mesma luz, a mesma física e os mesmos movimentos.

### Peso

| | Triângulos | Completo (2048) | Leve (1024) |
| --- | --- | --- | --- |
| Skin base, corpo masculino | 72 mil | 1,3 MB | 1,2 MB |
| Skin base, corpo feminino | 70 mil | 1,3 MB | 1,2 MB |
| Aurel | 180 mil | 4,9 MB | 3,3 MB |
| Morghul | 170 mil | 4,2 MB | 2,9 MB |
| Raiden Kuro | 205 mil | 4,9 MB | 3,3 MB |
| Íris Vektor | 180 mil | 4,4 MB | 2,9 MB |

`aperta.mjs` comprime a malha (`EXT_meshopt_compression`, leitor MIT que já vem no Three.js) e corta quase metade do arquivo.

### Conferido e não conferido

- Conferido por imagem, quadro a quadro: os três gestos de cada um, frente, lado e costas, troca de cor, tela de computador
  (1280 × 720) e de celular (390 × 844).
- **Não conferido:** fluidez em tempo real (sem placa de vídeo aqui) e qualquer medição em celular. Em aparelho muito lento o cabelo
  pode exagerar o balanço; há um teto de velocidade para isso.

## 10. Arquivos

`scripts/arte/alta/`: `{gente,pessoa,faz4,armas,movimentos,p_heroi,p_vilao,p_lutador,p_agente}.py`, e desta rodada
`{cranio,fios,fio_textura,cabeleira,encaixa,base,p_base}.py` e `aperta.mjs`.

Ordem para refazer um personagem: `faz4.py` → `armas.py` → `cabeleira.py` → `encaixa.py` → `aperta.mjs` → `fotos/figuras.mjs` →
`exportar.py figuras`. Para a base, `base.py` no lugar dos dois primeiros.

## 11. Entrada no app (30/12, 21h34)

O dono aprovou ("tudo melhorou da água pro vinho"), apontou dois defeitos e mandou lançar.

| Queixa | Causa | Correção |
| --- | --- | --- |
| Em golpe brusco, a capa passava para a frente e ficava presa, no herói e no vilão | O pano só era empurrado para fora do corpo pelo caminho mais curto: se atravessasse, saía pela frente | Cada ponto sai sempre pelas costas e tem um limite no eixo do corpo. Sem a trava, o teste mede até 1,8 de avanço; com ela, 0,02 (o tronco tem 0,25 para cada lado) |
| Cabelo se mexendo demais | A mecha ficava parada no ar enquanto a cabeça andava | Ela já vai metade junto com a cabeça, com mola mais firme: a velocidade das pontas cai 51% em média (de 25% a 69%, conforme o gesto) |
| (achado na revisão) Girar o boneco com o dedo balançava tudo | O giro do palco contava como movimento do corpo | O giro leva cabelo e capa junto |
| (achado na revisão) Ao voltar de outra aba, a capa abria como uma tábua | Uma pausa longa devolvia o pano à forma em que foi modelado | O pano chega junto com o corpo, já caído |

**Onde está:** motor em `src/features/characters/alto` (`palco`, `figura`, `atos`, `clipes`, `molas`, `luz`, `efeitos`, `mascote`, `arquivos`),
modelos em `alto/modelos`, imagens em `arte/<pose>/figura-*`. `aperta.mjs` agora grava `.bin` com gzip, o formato que o app já abria,
e não mais `EXT_meshopt_compression`: o tamanho é o mesmo e não precisa de leitor.

| | Triângulos | No app |
| --- | --- | --- |
| Guardião, corpo masculino e feminino | 72 e 70 mil | 1,2 MB cada |
| Guardião da Alvorada (Aurel) | 180 mil | 3,5 MB |
| Rei Faminto (Morghul) | 170 mil | 3,2 MB |
| Punho do Relâmpago (Raiden Kuro) | 205 mil | 3,8 MB |
| Rastreadora (Íris Vektor) | 180 mil | 3,3 MB |

**Conferido:** os golpes de cada um por imagem, giro, troca de skin, Salão, Guarda-roupa, Criador, tela de conquista e página inicial,
em computador e celular (tela), com a política de segurança do site ligada. **Não conferido:** fluidez em placa de vídeo real nesta
versão e qualquer medição em celular.
