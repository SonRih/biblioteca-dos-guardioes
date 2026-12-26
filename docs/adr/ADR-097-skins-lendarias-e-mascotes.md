# ADR-097 — Skins lendárias, criaturas, mascotes e efeitos por missão

- **Status:** APROVADA (dono, 25/12/2026: "Aprovo tudo, crie vampiros lobos, robôs e ciborgues também armas
  diferentes e etc")
- **Emenda:** ADR-094 (catálogo de missões), ADR-095 (efeitos deixam de vir só de presente) e ADR-096 (nova
  parte do personagem)
- **Relacionadas:** ADR-028 (sem moeda ou loja)

## Decisão

1. **Skins em lotes.** O primeiro traz três lendárias (Cavaleiro do Crepúsculo, Valquíria Celeste e
   Sentinela do Cometa) e quatro criaturas (Conde da Meia-Noite, Lobisomem da Alcateia, Robô de Fliperama e
   Ciborgue Rebelde).
2. **Mascote** é uma parte nova do personagem (`pet` e `petColor`): um companheiro em miniatura ao lado
   dele, em pé e no sofá. É recompensa (`CHARACTER_PET`, `mascote-<nome>`) e só acompanha quem o ganhou.
3. **Efeito também vem de missão**, com o mesmo tipo `CHARACTER_AURA` dos presentes.
4. **Um resgate só:** `claim_skin` já entrega qualquer recompensa de missão e não muda. `my_wardrobe` ganha
   a lista `pieces`, com mascotes e efeitos ganhos e por ganhar; `items` continua com o que veio de festa.
5. **Missão conta o que a pessoa já fez.** Só as lendárias contam de 26/12/2026 em diante e sem importação,
   como as anteriores.
6. **Armas novas são livres:** foice, tridente, alabarda, mangual, besta, canhão de braço, adaga e leque.
7. **Personagens nossos.** Referência de anime, filme ou série vira arquétipo (lutador, bruxo, viajante);
   nenhum personagem conhecido é desenhado, nem com outro nome.

## Consequências

- Peça nova por missão = desenho, linha no catálogo e linhas em `rewards` e `quests`.
- Os próximos lotes e as skins de festa usam o mesmo caminho, sem estrutura nova.
