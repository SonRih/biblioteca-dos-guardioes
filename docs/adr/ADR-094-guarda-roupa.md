# ADR-094 — Guarda-roupa: skins por nível, por missão e por evento

- **Status:** APROVADA (dono, 25/12/2026: "os prêmios por nível não pode ser a todo nível, deve ser
  por um nível marcante"; "recompensa de skins lendária tem que ser mais difícil de conseguir, mas
  também tem que ser razoável"; "pode fazer tudo o que conversamos")
- **Emenda:** ADR-054 (tipo novo de recompensa) e ADR-092 (o personagem ganha peças conquistadas)
- **Relacionadas:** ADR-028 (sem sorteio, moeda ou loja), ADR-050 (curva de XP), ADR-073 (o passado
  conta), ADR-091 (baú do ano)

## Decisão

1. **Skin = recompensa `CHARACTER_SKIN`.** `asset_ref` `skin-<nome>` libera a roupa e o chapéu
   `<nome>`. Só `set_character` grava a aparência, e ela recusa peça de skin não ganha. O que era livre
   na ADR-092 continua livre.
2. **Nível marcante:** 10, 20, 30 e 50. Pela simulação da ADR-050, o 10 vem no começo, o 20 em uns
   oito meses de registro e o 50 em alguns anos.
3. **Missão de gênero:** cinco jogos zerados de um tipo. Conta a história toda, inclusive importada: a
   skin reconhece o que a pessoa já joga.
4. **Lendárias:** quatro etapas cada, sem prazo. Contam só o que aconteceu a partir de 26/12/2026 e não
   veio de importação; senão, uma planilha as entregaria no primeiro dia.
5. **Evento:** datas em `events`, missões em `quests`. Cumprindo duas das três, o baú abre e a pessoa
   **escolhe um** entre três prêmios. Uma escolha por edição; a série volta em outro ano com os que
   faltam. O primeiro é o Ano Novo Chinês, de 6 a 21/02/2027. Durante ele, a sala do Salão ganha
   lanternas para todo mundo.
6. **O servidor decide.** `my_wardrobe` calcula o progresso; `claim_skin` e `claim_event_prize`
   conferem tudo de novo. Nada é revogado. Não rende XP.
7. **Arte própria** (`scripts/arte/skins.py`), inspirada em tipos de jogo. Nenhum personagem conhecido
   é copiado, nem disfarçado.

## Consequências

- Evento novo = uma migration com datas, missões e prêmios, mais a arte.
- Baú por franquia inteira zerada e itens para o quarto ficam para outra etapa.
