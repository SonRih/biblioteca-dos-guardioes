# ADR-122 — Personagem por peças, num motor só

- **Status:** Aprovada (dono, 30/12/2026, 23h43: "pode refazer todas as skins para esse novo estilo… todas as skins, sem exceção";
  "vamos retirar o modelo antigo, deixar só o modelo novo, e eu preciso que ele seja editável… tudo precisa ser personalizável, não
  só a cor")
- **Relacionadas:** ADR-092, ADR-096, ADR-104, ADR-106, ADR-118, ADR-121
- **Substitui:** o desenho em camadas 2D (ADR-092 e ADR-104), o motor de peças da ADR-118 e o Guardião fechado da ADR-121

## Contexto

Só cinco personagens tinham o acabamento novo, e cada um era um modelo inteiro: dava para trocar quatro cores, e mais nada. As
outras skins continuavam no boneco antigo, com motor, modelos e imagens próprios. Dois motores e duas artes, para sempre.

## Decisão

1. **Um corpo, e todo o resto em peças.** Rosto e corpo são um só, em domínio público (CC0), nos dois tipos de corpo. Cabelo, barba,
   chapéu, óculos, máscara, brinco, colar, pulseira, costas, roupa e o que vai em cada mão são arquivos separados, presos aos mesmos
   ossos. A peça é feita uma vez e se ajusta ao corpo feminino ao abrir.
2. **A roupa se divide:** tronco, pernas, pés e luvas. Cada parte pode vir de uma roupa diferente. Nas lendárias em etapas, o que
   cada etapa acrescenta é mais uma parte.
3. **Cor por zona.** Cada peça diz as zonas que tem (cordão, principal, mangas…) e a cor de cada uma. No visual guardado, `paints`
   leva só o que a pessoa trocou, como `{"roupa.a": "#1f3b5c"}`. Barba tem cor própria.
4. **Quatro continuam inteiros**, porque o corpo deles é outro: Punho do Relâmpago, Guardião da Alvorada, Rei Faminto e
   Rastreadora. Todas as outras skins são peças, e quem ganhou pode misturar.
5. **Um motor só**, o de `features/characters/alto`, com Three.js e WebGL. Saem o desenho em camadas, o palco antigo, os modelos e as
   imagens deles, e os geradores do boneco antigo.
6. **As fotos saem do mesmo motor.** Modelos prontos, skins e cada peça vão com o app, em imagem. O visual que a pessoa montou é
   fotografado uma vez no aparelho dela e fica guardado nele (Cache Storage, até 160 fotos). Sem 3D no aparelho, aparece a foto
   pronta mais parecida.
7. **Formato das peças:** glTF binário arrumado para comprimir bem (diferenças por coluna, posições inteiras) e gzip, aberto por
   `pacote.ts` sem leitor de fora. São 359 peças em 45 MB. Um personagem comum baixa cerca de
   1 MB, mais 0,9 MB de movimentos uma vez só.
8. **O servidor confere o visual** (`private.character_look_ok`, até 4.000 bytes, com até 80 cores) e a posse de cada parte e de cada
   mão (`private.look_allowed`). Visual guardado antes continua valendo: o app converte as cores antigas ao abrir.
9. **Coleção nova, Era Perdida:** Neandertal (rara), Filha da Mata (épica) e Caçadora de Tiranos (lendária). Fora de coleção, o Jarl da
   Nevasca (lendária).

## Alternativas

- **Refazer cada skin como modelo inteiro:** o rosto ficaria mais próprio, mas ninguém poderia misturar peças, e cada skin pesaria de
  1 a 4 MB.
- **Fotografar tudo antes:** com milhões de combinações, não cabe.
- **Ferramenta paga de modelos:** descartada pelo dono em 30/12.

## Consequências

- A arte nasce em `scripts/arte/atelie` (peças) e `scripts/arte/alta` (os quatro inteiros). As fotos, em `scripts/arte/fotos`.
- A arte dos personagens no app cai de 112 MB para 72 MB, e de 5.900 arquivos para 1.200. O histórico do Git guarda as duas; se a arte
  em uso passar de 150 MB, ela vai para fora do Git, com ADR própria.
- A primeira foto de um visual novo leva de um a poucos segundos no aparelho; até lá aparece uma silhueta. Falta medir em celular.
- Mascotes, efeitos, entradas e a sala do Salão vieram nas ADR-123, 124 e 126.
- Os geradores do boneco (`skins.py`, `trajes.py`, `penteados.py` e os outros citados nas ADRs antigas) saíram em 31/12/2026. O que as
  cenas de festa ainda usavam deles está em `scripts/arte/adornos.py`.
