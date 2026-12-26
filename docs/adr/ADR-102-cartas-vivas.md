# ADR-102 — Cartas vivas: verso, moldura que evolui, conjuntos, envelope e perfil

- **Status:** APROVADA (dono, 26/12/2026: "Pode fazer as 5 sugestões das cartas")
- **Emenda:** ADR-093 (itens 1 e 6: passa a existir estado guardado, e a pessoa pode mostrar cartas)
- **Relacionadas:** ADR-028 (sem sorteio, compra ou XP), ADR-068 (pré-visualização), ADR-095 (som e efeitos)

## Decisão

1. **A carta continua derivada.** O banco guarda só duas escolhas: quando a pessoa abriu cada carta
   (`card_views`, privado) e as cartas do perfil (`card_showcase`).
2. **Verso:** captura da pessoa (ou a capa), nota, tempo, datas, modo e quem zerou junto.
3. **Nível da moldura, de 1 a 4:** sobe na segunda conclusão, na terceira e ao zerar em co-op. É só visual e não
   muda a raridade.
4. **Envelope:** conclusão registrada depois da última abertura da carta, e depois de 26/12/2026, chega num
   envelope. Se o jogo já tinha carta, a de antes vira a de agora. Importação não gera envelope. Não há sorteio:
   a carta é sempre a do jogo zerado.
5. **Conjuntos:** uma página por franquia e uma por gênero.
   - Franquia: prata com todos os que a pessoa tem (a partir de dois), ouro com a franquia inteira.
   - Gênero: prata com 9 zerados, ouro com 27. A página aparece a partir de 3.
   - Derivados também: comprar outro jogo da franquia pode reabrir a página.
6. **Perfil:** até três cartas, escolhidas uma a uma. Terceiros leem só por `public_card_showcase`, que aplica a
   cadeia jogo, biblioteca e conclusão, e conta apenas as conclusões visíveis para quem olha. A nota do jogo vai
   junto, porque faz parte da carta escolhida, e o botão avisa. Tempo, plataforma, anotações e companheiros não vão.
