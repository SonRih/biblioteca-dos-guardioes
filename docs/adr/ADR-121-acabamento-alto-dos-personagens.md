# ADR-121 — Acabamento alto dos personagens

- **Status:** Proposta (aguarda aprovação visual dos quatro protótipos e a medição em celular)
- **Relacionadas:** ADR-117, ADR-118, ADR-119, ADR-120
- **Estudo:** `docs/design/PILOTO-ACABAMENTO.md` (não aprovado) e `docs/design/PROTOTIPOS-PERSONAGENS.md`

## Contexto

O piloto mostrou que a qualidade era limitada pela arte, e não pelo motor: os mesmos modelos saem quase iguais em
Three.js WebGL, Three.js WebGPU e Babylon.js.

## Decisão proposta

1. Manter Three.js com WebGL: na medição do dono (RTX 5060) fez 1,4 ms por quadro, contra 3,8 do WebGPU e 1,5 do Babylon.
2. Produzir roupa com pano simulado, placas recortadas, cabelo em mechas e textura pintada por peça.
3. Cada skin especial nasce de uma ficha (conceito, silhueta, paleta, rosto, arma) e pode ter malha exclusiva. Só o que a
   pessoa combina no Criador precisa ser modular.
4. Avaliar sempre com os efeitos desligados. Recolorir não conta como skin nova.
5. Os movimentos vêm de biblioteca gravada por animador e licença livre (Universal Animation Library, CC0), passados osso a
   osso para cada corpo. Nada de gesto inventado por código. Arma e escudo têm osso próprio.
6. **Em teste:** skins por gerador 3D a partir de desenho nosso (Meshy). Depende da comparação com o herói atual.
7. **Direção aprovada pelo dono (30/12/2026):** o Criador parte de uma skin base em estilo anime, e as demais são skins por raridade.
   A base não pode usar peças do VRoid Studio nem o AvatarSample_C, porque os termos proíbem criador de personagens. Candidato:
   `HairSample_Male`, em domínio público (CC0).
8. Converter por lote, começando pelas lendárias, e só depois da aprovação dos quatro protótipos.

## Consequências

- Os modelos ficam maiores (cerca de 6 MB por visual em 2048 px). É preciso uma versão leve para celular e decidir onde
  guardar os arquivos, para o repositório não crescer sem limite.
- O Unreal 5.9 exporta para navegador desde 10/12/2026, em caráter experimental. Rever quando deixar de ser.
- O leitor de modelos de fora (`@pixiv/three-vrm`, MIT) só entra no app se o item 7 for adiante.
- As imagens 2D continuam saindo do mesmo motor.
