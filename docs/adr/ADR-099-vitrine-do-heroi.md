# ADR-099 — Vitrine do herói: título, sala e pose

- **Status:** APROVADA (dono, 26/12/2026: "siga com tudo o que contem nessa análise […] está tudo aprovado
  desde já"; "pode terminar o salão")
- **Emenda:** ADR-080 (nível de parceria) e ADR-096 (pedestal e poses)
- **Relacionadas:** ADR-028 (sem XP nem moeda), ADR-071 (companheiro é privado do dono)

## Decisão

1. **Três escolhas por herói**, em `companions`: `title_key`, `room_level` e `pose`. Nulo é o padrão: sem
   título, a sala do nível atual e de pé.
2. **Título** vem do que os dois zeraram juntos (dez, em `private.companion_title_progress`). O caminho é
   calculado na leitura e conta a história toda, inclusive importada: reconhece uma amizade, não dá prêmio.
3. **Sala:** qualquer uma até o nível de parceria. O pedestal continua seguindo o nível.
4. **Pose de vitória** a partir do nível 3 (8 jogos juntos). Só existem os desenhos do que muda (braços,
   mãos, roupa e o que vai na mão direita); o resto do personagem é o da pose de pé.
5. **O servidor confere cada escolha** (`set_companion_display`). O que já estava em exibição pode ficar se
   uma conclusão for apagada; escolher de novo exige ter conquistado. A tela nunca mostra sala acima do nível.
6. **Nada disso rende XP, vai ao feed ou aparece para outra pessoa.**

## Fora desta decisão

- Pose diferente para o personagem do próprio jogador no perfil.
