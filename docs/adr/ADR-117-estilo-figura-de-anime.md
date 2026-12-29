# ADR-117 — Personagens em estilo figura de anime

- **Status:** APROVADA (dono, 29/12/2026: "pode seguir por esse caminho, renove todas as skins já criadas com esse novo modelo e suba")
- **Relacionadas:** ADR-092, ADR-096, ADR-099, ADR-104, ADR-106, ADR-107, ADR-116

## Contexto

O boneco de duas cabeças de altura, feito de formas simples, parecia de massinha. O dono pediu proporção de gente,
rosto fino, cabelo em mechas e acabamento de figura de coleção.

## Decisão

1. **Corpo:** a malha e o esqueleto do MakeHuman, em domínio público (CC0), reduzidos em
   `scripts/arte/dados/corpo.npz`. É a única peça que não é nossa. Rosto, cabelo, roupas e acessórios continuam
   feitos por código aqui, e nenhum lembra personagem conhecido.
2. **Um corpo só,** adulto e neutro, para que toda peça sirva com toda peça.
3. **Moldes:** camisa, calça, manga, casaco, túnica, bota e luva saem da superfície do corpo (`moldes.py`). O que
   cada skin acrescenta é levado do boneco antigo para o corpo novo por `figura.assenta`.
4. **Rosto pintado:** olhos, sobrancelhas e boca são desenhos colados na pele, com degradê por ponto. Valem na
   imagem e no 3D, e a cor continua sendo a da pessoa.
5. **Poses:** o esqueleto dá as quatro (em pé, vitória e os dois lugares do sofá).
6. **Mesmos nomes:** nenhuma peça muda de nome; o que a pessoa montou ou ganhou fica igual, sem mudança no banco. O
   pescoço vira uma camada própria, por baixo da roupa.
7. **Tudo de uma vez:** as peças antigas saem juntas, para nunca haver dois estilos na mesma tela.

## Consequências

- `personagem.py`, `modelo.py` e `exportar.py` continuam sendo o caminho para criar peças.
- Peça nova pode ser desenhada nas medidas antigas (é assentada sozinha) ou direto no corpo novo, com `nova()`.
- Mais tipos de corpo ficam para outra decisão: cada um multiplica as imagens.
