# ADR-104 — Personagem em 3D para girar

- **Status:** APROVADA (dono, 26/12/2026: "quero que tenha a opção para virar a skin para vermos a parte de
  trás, se possível ajuste para virar de forma 3D"; "pode fazer da forma que achar melhor")
- **Alterada por:** ADR-114 (item 3: o destaque do Salão abre em 3D sozinho)
- **Relacionadas:** ADR-092 (personagens), ADR-096 (criador), ADR-021 (stack)

## Contexto

O personagem é uma pilha de imagens de frente. Para virar, seria preciso uma foto de cada peça em cada
ângulo (411 peças), e a volta sairia aos saltos. As peças já existem como modelos no Blender.

## Decisão

1. **As mesmas peças, como modelos.** `scripts/arte/modelo.py` exporta cada camada da pose em pé em glTF
   compacto, sem textura, e `exportar.py modelos` a comprime. Uma fonte só: desenho e 3D saem do mesmo script.
2. **`three` entra na stack** (MIT, versão fixa). Desenhar malhas com luz e metal à mão seria mais código
   nosso para manter, sem ganho.
3. **Só quando alguém pede.** Biblioteca e modelos ficam fora do carregamento normal: chegam ao tocar em
   "Girar em 3D" no guarda-roupa ou em "3D" no criador, e só as peças em uso (perto de 1 MB por personagem).
   No resto do app continua o desenho.
4. **Nada muda na segurança.** Arquivos do próprio site, descompactados pelo navegador
   (`DecompressionStream`); a CSP continua sem `wasm` e sem `blob:` para scripts.
5. **Para todos.** Arrastar gira; botões levam às costas, à frente ou um passo para cada lado, também pelo
   teclado. Com movimento reduzido, a troca é direta, sem volta animada. Sem WebGL, fica o desenho e um aviso.
6. **Um palco por vez,** desenhado só quando algo muda, e a memória de vídeo é devolvida ao fechar.

## Consequências

- Peça nova = quatro poses e um modelo; `catalog-art.test.ts` cobra os dois.
- O repositório cresce perto de 15 MB com os modelos.
- As costas agora aparecem: roupa nova precisa ser modelada por inteiro.
