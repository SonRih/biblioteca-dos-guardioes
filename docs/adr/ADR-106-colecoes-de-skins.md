# ADR-106 — Seis coleções de skins e lendárias que evoluem

- **Status:** APROVADA (dono, 26/12/2026: documento de design com 18 skins; "pode fazer da forma que achar
  melhor… pode fazer tudo aí")
- **Alterada por:** ADR-112 (item 1)
- **Relacionadas:** ADR-094 (guarda-roupa), ADR-095 (efeitos), ADR-097 (lendárias e mascotes), ADR-104 (3D)

## Decisão

1. **Seis coleções de três skins:** duas de missão e uma lendária. `rewards.collection` diz a coleção; a
   lendária é a que tem `quest_from`. As comuns contam a história toda; as lendárias, de 27/12/2026 em diante e
   sem importação.
2. **Personagens e símbolos nossos.** Nenhuma skin pode ser reconhecida como personagem de anime, filme ou
   jogo, nem combinando peças.
3. **Lendária por inteiro (roupa e cabeça):** só assim algo flutua em volta dela, há efeito próprio, pedestal
   próprio e entrada animada de até dois segundos. Peça lendária sozinha mantém o desenho, sem isso.
4. **Três estágios.** O 2 abre com 3 jogos zerados depois de ganhar a skin; o 3, com 8. A contagem é do banco
   (`private.finished_since`), derivada das conclusões, sem importação. A pessoa vê todos e veste os que
   alcançou. Não há compra, sorteio nem XP.
5. **Mudam sozinhas:** os olhos do Ceifador ficam de prata das 18h às 6h, no relógio do aparelho; a nuvem do
   Feiticeiro tem a cor do gênero do último jogo zerado (`last_genre`, só no guarda-roupa da própria pessoa).
6. **Mãos avulsas:** quem ganha a skin usa a peça de cada mão com qualquer roupa.
7. **Pedestal:** com as três skins da coleção, o pedestal vale para qualquer roupa.
8. **A aparência ganha duas chaves,** `stage` e `stand`. `private.look_allowed` confere skin, mão, estágio e
   pedestal ao salvar: o app só mostra.
9. **Três mascotes novos:** caranguejo-lanterna, raposa de brasa e corvo do eclipse.

## Consequências

- Arte em `scripts/arte/colecoes.py`; as camadas `solto-`, `fase2-`, `fase3-` e `noite-` são só das lendárias.
- No desenho, a lendária em destaque usa até três telas para mover só o que flutua; miniatura usa uma, parada.
- Apagar conclusões pode fechar um estágio para novas escolhas; o visual já salvo não muda.
