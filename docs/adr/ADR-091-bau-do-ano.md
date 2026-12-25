# ADR-091 — Baú do ano: prêmios pelo estilo e pelas metas

- **Status:** APROVADA (dono, 25/12/2026: "os prêmios devem ser diferentes para diferentes pessoas,
  de acordo com o perfil do jogador"; "não precisa dar todas as recompensas, verifique o quanto a
  pessoa jogou, o quanto ela registrou no site")
- **Emenda:** ADR-087 (item 2, presente). Janela, elegibilidade e catálogo continuam iguais.
- **Relacionadas:** ADR-028 (gamificação), ADR-054 (recompensas), ADR-090 (estilo de jogador)

## Contexto

Na ADR-087 todo mundo que zerou um jogo recebia o mesmo kit, de uma vez. O dono quer um baú para
abrir, prêmios que tenham a ver com quem abre e quantidade proporcional ao ano da pessoa.

## Decisão

1. **O que vem = estilo do ano.** Cada um dos cinco estilos possíveis no ano (doc 18, regra 36) tem
   título, moldura e banner próprios. O servidor calcula o estilo (`private.retro_style`), espelho de
   `yearStyle`; os mesmos casos são testados nos dois lados.
2. **Quanto vem = metas do ano** (doc 18, regra 37). Oito metas à vista: quatro de jogar, quatro de
   registrar.

   | Baú | Metas | Traz |
   |---|---|---|
   | Madeira | 0 a 2 | título do estilo |
   | Prata | 3 ou 4 | + moldura do estilo |
   | Ouro | 5 ou 6 | + banner do estilo |
   | Lendário | 7 ou 8 | + kit Eclipse (título, moldura e banner) |

3. **Dá para abrir de novo até 31/01.** Quem cumpre mais metas leva só o que falta. O estilo é o da
   primeira abertura, lido do que a pessoa já ganhou (sem tabela nova), para ninguém juntar os cinco.
   Prêmio ganho não some e o baú não encolhe se um registro for apagado.
4. **Quem já tinha o kit Eclipse fica com ele** e também abre o baú.
5. **Integrações:** tempo e conclusões importados contam nas metas de jogar, como no resto das
   estatísticas; as metas de registrar só contam o que foi registrado aqui. Continua sem XP, moeda ou
   loja.
6. **Personalização:** a primeira coisa que sai do baú é a carta do ano (nome, estilo, jogo do ano e
   números), montada na tela com dados que a pessoa já vê. Não é gravada nem é prêmio de catálogo.
7. **Arte própria:** `scripts/arte/bau.py` (quatro baús em oito quadros, cinco molduras) e `scripts/arte/banners.py` (cinco banners, refeitos em 25/12 como lugares diferentes).

## Todo ano

Uma migration nova, antes de 15/12, insere 15 prêmios de estilo (baús 1 a 3) e o kit lendário (baú 4).

## Consequências

- Migration `20261225120000_bau_do_ano.sql`: colunas `rewards.edition_style` e `rewards.edition_tier`,
  funções privadas do estilo, das metas e do tamanho. Nenhum grant novo para o cliente; assinaturas
  públicas iguais. pgTAP 337 e 340.
- A tela funciona com a resposta antiga do servidor enquanto a migration não é aplicada.
- As metas confiam no que a pessoa declara, como todo o produto. O prêmio é só cosmético e pessoal.
