# ADR-121 — Acabamento alto dos personagens

- **Status:** Aprovada (dono, 30/12/2026: "com essas melhorias, a gente pode já soltar para o site"; "pode lançar tudo no ar")
- **Relacionadas:** ADR-104, ADR-117, ADR-118, ADR-119, ADR-120
- **Estudo:** `docs/design/PILOTO-ACABAMENTO.md` (não aprovado) e `docs/design/PROTOTIPOS-PERSONAGENS.md`

## Contexto

O piloto mostrou que a qualidade era limitada pela arte, e não pelo motor: os mesmos modelos saem quase iguais em
Three.js WebGL, Three.js WebGPU e Babylon.js.

## Decisão

1. Manter Three.js com WebGL: na medição do dono (RTX 5060) fez 1,4 ms por quadro, contra 3,8 do WebGPU e 1,5 do Babylon.
2. Um personagem de acabamento alto é um **modelo inteiro** (`FIGURES`), e não um conjunto de peças. Nasce de uma ficha
   (conceito, silhueta, paleta, rosto, arma). Recolorir não conta como skin nova.
3. O motor dele fica em `features/characters/alto`, com o mesmo contrato do palco comum (`Stage3D`). `figureOf(look)` diz qual
   dos dois palcos abrir. As peças continuam no palco da ADR-118.
4. **Guardião**, a skin base: roupa livre, dois corpos e quatro cores (pele, olhos, cabelo e moletom). É o personagem de quem
   ainda não montou o seu. Vem de `HairSample_Male`, em domínio público (CC0, confirmado na página oficial). Peças feitas na
   versão atual do VRoid Studio não entram: os termos proíbem criador de personagens.
5. Os movimentos vêm de biblioteca gravada por animador e licença livre (Universal Animation Library, CC0), passados osso a
   osso para cada corpo. Nada de gesto inventado por código. Arma e escudo têm osso próprio.
6. Cabelo e tecido têm física própria, com colisão contra o corpo e o chão. **A capa nunca passa para a frente do corpo**: é
   uma trava, com teste automático dos golpes e giros (`molas.test.ts`).
7. A imagem 2D sai do mesmo motor (`scripts/arte/fotos/figuras.mjs`): uma por pose e, no Guardião, uma máscara por cor.
8. Sem ferramenta paga. O dono descartou o plano do Meshy (30/12/2026); a versão grátis fica de reserva.
9. O resto do catálogo entra por lote, cada um com aprovação visual do dono antes. Este primeiro tem Guardião da Alvorada,
   Punho do Relâmpago, Rei Faminto (antes, General do Vazio), Rastreadora e o Guardião.
10. Os modelos ficam no repositório, comprimidos com gzip como as outras peças: 16 MB neste lote, com textura de 1024. Antes do
    lote 2, escolher onde guardar os próximos.

## Consequências

- Cada personagem baixa de 1,2 a 3,8 MB, só quando alguém pede para girar; os movimentos (0,5 MB) descem uma vez. O service worker
  guarda depois do primeiro uso.
- A política de segurança do site não muda: nada de WebAssembly, e as texturas entram como imagem comum.
- São de 70 a 205 mil triângulos. O aparelho que não acompanha perde primeiro sombra e contorno, depois metade dos quadros, e por
  fim fica parado, acordando só para tocar um golpe. Falta medir em celular.
- As versões em peças das três skins refeitas saíram do app.
- Migração só de catálogo: nome novo do vilão lendário, um prêmio e duas missões.
- O Unreal 5.9 exporta para navegador desde 10/12/2026, em caráter experimental. Rever quando deixar de ser.
