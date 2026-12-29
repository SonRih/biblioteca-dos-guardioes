# ADR-116 — Personagem vivo e apresentação das skins

- **Status:** APROVADA (dono, 28/12/2026: pedido "Evolução visual"; "pode fazer direto […] e eu aprovo depois")
- **Relacionadas:** ADR-095, ADR-104, ADR-106, ADR-107, ADR-112

## Contexto

O personagem ficava parado, resgatar uma skin só mostrava um aviso, e só as lendárias e as skins de festa
tinham entrada e luz próprias. O desenho em camadas (ADR-092) e o 3D (ADR-104) já permitem mais, sem
biblioteca nova.

## Decisão

1. **Vivo:** em destaque, o personagem respira, e a capa e o cabelo comprido, desenhados em tela própria,
   balançam. No 3D, a cabeça, o cabelo de trás e a capa giram nos seus pontos de apoio; a peça `pele` é
   dividida em cabeça e mãos pela altura. Miniaturas continuam paradas.
2. **Raridade à vista:** a rara de coleção tem um clarão leve na cor da coleção; a épica, também poucas
   partículas; a lendária mantém o efeito inteiro. O efeito escolhido pela pessoa vale acima disso.
3. **Entrada por coleção:** raras e épicas usam a da coleção (maré, sombra, brasa, sinal, círculo, facho). A
   lendária mantém a dela.
4. **Conquista:** resgatar abre uma tela cheia de até dois segundos: luz da coleção, silhueta, cor, nome e os
   botões Vestir agora e Depois. Fitas só para lendária, edição única e coleção completa. A tela só
   apresenta: quem concede continua sendo o banco.
5. **Custo:** só CSS, canvas e o `three` que já existem. Fora da tela tudo pausa; no 3D, o aparelho que não
   acompanha volta a ficar parado. "Efeitos" desligados ou movimento reduzido mostram o estado final.

## Consequências

- Nada muda no banco nem na aparência guardada.
- O diálogo ganha o modo de tela cheia (`stage`), com o mesmo foco preso e Esc.
- A mudança do estilo dos personagens é outra decisão: `docs/design/EVOLUCAO-ANIME.md`.
