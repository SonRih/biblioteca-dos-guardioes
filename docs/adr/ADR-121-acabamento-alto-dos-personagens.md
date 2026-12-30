# ADR-121 — Acabamento alto dos personagens

- **Status:** Proposta (aguarda aprovação visual do dono e a medição em aparelhos reais)
- **Relacionadas:** ADR-117, ADR-118, ADR-119, ADR-120
- **Estudo:** `docs/design/PILOTO-ACABAMENTO.md`

## Contexto

O piloto mostrou que a qualidade era limitada pela arte, e não pelo motor: os mesmos modelos saem quase iguais em
Three.js WebGL, Three.js WebGPU e Babylon.js.

## Decisão proposta

1. Manter Three.js com WebGL. Rever o WebGPU quando ele deixar de ser experimental.
2. Produzir roupa com pano simulado, placas recortadas, cabelo em mechas e textura pintada por peça.
3. Converter por coleção, começando pelas lendárias, e só depois da aprovação do piloto.

## Consequências

- Os modelos ficam maiores (cerca de 6 MB por visual em 2048 px). É preciso uma versão leve para celular e decidir onde
  guardar os arquivos, para o repositório não crescer sem limite.
- As imagens 2D continuam saindo do mesmo motor.
