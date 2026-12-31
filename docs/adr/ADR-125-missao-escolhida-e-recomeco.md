# ADR-125 — Missão escolhida, recomeço dos prêmios, pedestais e presentes novos

- **Status:** Aprovada (dono, 30/12/2026, 23h43: "Pode redefinir tudo. Todas as skins que nós já ganhamos, tudo que já foi
  liberado"; "as skins que já foram liberadas para a gente liberar de forma mais complexa"; "criou a conta, pode dar um presente de
  boas-vindas… de categoria épica ou lendária"; "pode redefinir os presentes que já foram dados para dar presentes novos")
- **Relacionadas:** ADR-028, ADR-087, ADR-091, ADR-094, ADR-095, ADR-097, ADR-105, ADR-106, ADR-112, ADR-122, ADR-123, ADR-124
- **Substitui:** nas ADR-094 e 097, a skin entregue pelo nível, as missões que contam todas ao mesmo tempo (as comuns pela história
  inteira, as lendárias desde 26/12/2026) e os catálogos de missões; na ADR-095, as datas e o conteúdo do presente de Natal

## Contexto

Todas as missões contavam juntas, e as comuns valiam para tudo o que a pessoa já tinha zerado. Quem chegava com a biblioteca pronta
abria o guarda-roupa e resgatava várias skins de uma vez. Com o visual inteiro refeito (ADR-122 a 124), os prêmios antigos perderam
o sentido. Só o dono e o irmão usam o app, e ele pediu para recomeçar.

## Decisão

1. **A pessoa escolhe a missão.** São três trilhas ao mesmo tempo, uma missão em cada: skin, mascote, e efeito ou pedestal. Uma só
   de cada vez dá peso à escolha; três trilhas evitam que um mascote atrase uma skin.
2. **Só conta o que entra com ela escolhida.** O fato precisa ter acontecido (data) **e** sido registrado (hora de entrada) dentro
   do período da missão, e não pode ser importado. Assim, cadastrar hoje um jogo antigo não conta, e o que entrou para uma missão
   não vale para outra.
3. **Trocar não apaga.** O período se fecha e fica guardado em `quest_periods` [E]; voltar abre outro, e os períodos somam. Não há
   prazo, sequência nem perda.
4. **O nível abre a missão, não entrega a skin.** `rewards.min_level` (10, 20, 30 e 50) diz quando a missão pode ser escolhida. Nas
   coleções continua a ordem da ADR-112: a épica só pode ser escolhida com a rara resgatada.
5. **Missões diferentes entre si.** Onze medidas novas: jogo com 15 anos ou mais, no ano de lançamento, que esperava na biblioteca,
   da mesma franquia, em 100% ou desafio, de 30 horas ou mais; plataformas, companheiros e dias diferentes; história escrita e
   sessão de duas horas. Um teste impede duas missões iguais.

   | Raridade | Etapas | Tamanho |
   |---|---|---|
   | Incomum | 1 ou 2 | dias |
   | Rara | 1 a 3 | umas semanas |
   | Épica | 2 ou 3 | um mês ou dois |
   | Lendária | 3 ou 4 | uma estação |

6. **Pedestal vira prêmio** (`CHARACTER_STAND`): doze de missão, um de Natal e um da Virada. Valem com qualquer roupa; os das
   coleções completas continuam. Os doze efeitos novos da ADR-124 também entram no catálogo.
7. **Recomeço.** Saem dos dois usuários as skins, os mascotes (com nível), os efeitos, as decorações, os cartões e tudo dos presentes
   de Natal e da Retrospectiva de 2026. Ficam jogos, conclusões, horas, nível, XP, medalhas e os títulos, molduras e banners de nível
   e de medalha. Uma cópia vai para `private.rewards_before_reset`, que o app não lê e que sai numa migration futura. Os personagens
   salvos perdem só o que era de prêmio. É a única exceção ao acréscimo de `user_rewards`, feita por migration, a pedido do dono.
8. **Boas-vindas.** Evento `WELCOME`, sem data para acabar, um por conta: a skin lendária Porta-Estandarte e o Vira-lata Caramelo. As
   contas que já existem também recebem. No dia seguinte ao da abertura ele some.
9. **Presentes de 2026 de novo.** Natal ganha a Rena do Norte e o pedestal Vila de Neve e fica aberto até 31/01/2027. O baú do ano
   ganha o Guardião da Virada (qualquer baú), o Palco da Virada (prata) e os Fogos da Virada (ouro).
10. **A abertura.** A luz do lugar é puxada para dentro da caixa, a tampa voa e cada item sai numa luz da cor da raridade. O que é do
    personagem aparece nele em 3D, somando ao que já saiu, com a skin por último. O desenho fica em `shared/fx/show.ts`, numa tela
    2D, e serve ao presente e ao baú. Toda conquista de missão se apresenta do mesmo jeito que a skin (`RewardReveal`). O mascote
    pequeno fica sozinho no pedestal, de perto, também na aba dele no criador: ao lado dele só caberia a perna da pessoa.

## Como o servidor garante

- `choose_quest` e `claim_skin` são `SECURITY DEFINER`, valem só para quem chama e conferem posse, ordem, nível e progresso. O cliente
  lê os próprios períodos e não escreve nenhum.
- Uma trava por pessoa impede duas missões abertas na mesma trilha; o índice único parcial garante no banco.
- `private.quest_items` lista os fatos de uma janela e `private.quest_progress` soma janelas sem contar o mesmo item duas vezes. As
  duas servem às missões, aos eventos e ao retrato guardado no resgate.

## Alternativas

- **Uma missão só para tudo:** foi a ideia inicial do dono ("não é regra"). O mascote e o efeito parariam a skin por semanas.
- **Contar sempre e só travar o resgate:** volta ao problema de abrir dez de uma vez.
- **Guardar um contador por missão:** erraria quando um registro é apagado ou corrigido. O progresso continua derivado.
- **Apagar as contas:** o dono quer manter a biblioteca.

## Consequências

- Quem usa o app aberto desde antes precisa recarregar a página para ver as missões novas.
- O progresso do guarda-roupa é calculado só para as missões que já foram escolhidas, o que deixa a leitura mais leve.
- As luzes das entradas da ADR-124 (facho, chão rachado e explosão) não chegavam ao palco do site: faltava repassar a entrada em
  andamento. O tipo `AuraPlace` agora obriga a repassar.
- O site aceita o banco de antes: enquanto a migration não roda, as missões antigas aparecem como sempre.
