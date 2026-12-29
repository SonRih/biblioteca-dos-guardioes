# ADR-112 — Coleções em etapas e histórico das missões

- **Status:** APROVADA (dono, 28/12/2026: a progressão veio na análise enviada por ele; "pode fazer direto […] e eu
  aprovo depois")
- **Relacionadas:** ADR-094 e ADR-106 (o item 1 da 106 muda aqui), ADR-028

## Decisão

1. **Rara, épica e lendária, nesta ordem.** `rewards.requires_reward_id` diz qual vem antes. O resgate confere no banco
   (`claim_skin_at`); a tela só mostra.
2. **A segunda skin de cada coleção virou épica,** com duas missões mais difíceis que a da rara. Rara e épica contam a
   história toda; a lendária continua contando de 27/12/2026 em diante, sem importação.
3. **Ninguém perde o que tem.** Quem já resgatou a épica ou a lendária sem as anteriores continua com elas.
4. **Retrato das missões.** Ao resgatar, `user_rewards.evidence` guarda missão, meta, resultado e o dia em que a meta foi
   alcançada (pela ordem em que os registros entraram aqui). Não muda se as missões mudarem depois. Vale também para
   mascotes, efeitos e prêmios de evento. As missões aparecem no próprio cartão.
5. **Quem já tinha resgatado** ganhou o retrato na migration, antes de as missões mudarem. Foi a única escrita em
   `user_rewards`, que segue imutável.

## Consequências

Migration `20270112090000_ordem_das_colecoes.sql`; pgTAP 358. A contagem das missões passou a uma base só
(`private.quest_items`), usada pelo valor e pela data.
