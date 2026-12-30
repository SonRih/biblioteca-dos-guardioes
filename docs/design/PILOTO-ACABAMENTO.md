# Piloto de acabamento dos personagens: auditoria e comparação de motores

Estudo de 30/12/2026, a partir da análise enviada pelo dono. Nada daqui está no app: fica no ramo `piloto/acabamento`,
em `scripts/arte/alta` (modelos) e `prototipos/acabamento` (página). Proposta de decisão em `ADR-121`.

## 1. O que limitava a qualidade

| Área | Achado | Peso |
| --- | --- | --- |
| Modelagem | Pano sem dobra nem espessura; armadura inflada; mesma perna e bota em quase tudo | Alto |
| Texturas | Nenhuma: cor e aspereza iguais na peça inteira | Alto |
| Cabelo | Tiras coladas ao crânio, sem mecha com volume | Alto |
| Luz e material | Metal refletia o ambiente como cromo; sombra lateral fraca | Médio |
| Esqueleto e movimento | Servem como estão | Baixo |
| Motor gráfico | A mesma arte sai quase igual nos três testados | Baixo |

## 2. O processo novo

1. **Pano simulado** no Blender sobre o corpo do app, com tecido sobrando para criar dobras.
2. **Placas** recortadas de um contorno, com espessura, relevo, borda e frisos.
3. **Cabelo** em mechas com quina.
4. **Pintura assada**: cor com luz na quina e sombra no canto, relevo de trama, aspereza, metal e brilho, em 2048 px.
5. **glTF comum**, com o esqueleto do app. Qualquer motor abre.

Cada visual leva cerca de 5 minutos para gerar, tem 135 mil triângulos e ocupa 6 MB.

## 3. Motores

Mesmos arquivos, mesma conta de pintura, mesma câmera.

| | Three.js WebGL (atual) | Three.js WebGPU | Babylon.js |
| --- | --- | --- | --- |
| Imagem | Referência | Quase idêntica | Quase idêntica |
| Código comprimido | 170 KB | 287 KB | 1.104 KB |
| O que muda no app | Só os materiais | Materiais reescritos em TSL | Montagem, materiais e cena reescritos |
| Sem WebGPU no aparelho | Não se aplica | Cai para WebGL 2 (testado) | Usa WebGL 2 |

O tempo por quadro depende de placa de vídeo, que o ambiente de teste não tem. A página do piloto mede no aparelho do dono.

## 4. O que falta antes de ir para o app

- Medir em computador e celular reais.
- Versão leve para celular (menos triângulos, textura de 1024 px).
- Corpo feminino: o piloto só tem o masculino.
- Peças separadas para o Criador: no piloto, cada visual é uma peça só.
- Expressões por mistura, no lugar da troca de peças.
- Mão aberta e dedos.
