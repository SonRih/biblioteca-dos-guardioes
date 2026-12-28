# ADR-114 — Herói em 3D no Salão e página de Amigos

- **Status:** APROVADA (dono, 28/12/2026: pedido na análise enviada por ele; "pode fazer direto […] e eu aprovo depois")
- **Relacionadas:** ADR-104 (o item 3 muda aqui), ADR-056, ADR-099, ADR-111

## Decisão

1. **O herói em destaque aparece em 3D, girando devagar.** Arrastar gira; dá para parar. É o único 3D da página: os
   outros heróis continuam desenhos, e "Ver no palco" troca quem está em 3D só naquela visita.
2. **O 3D chega quando o destaque entra na tela** (perto de 1 MB), e para quando sai dela. Com movimento reduzido, efeitos
   desligados, economia de dados ou sem WebGL, fica o desenho. O botão "Girar em 3D" continua para quem quiser.
3. **Foto não vira 3D,** e a pose "Comemorando" continua nos cartões: o modelo 3D só existe em pé.
4. **Amigos em cartões,** com jogo de agora, última atividade e a parceria do Salão. `friends_overview()` lê sob a RLS de
   quem pede. A tela nunca diz quem está conectado, porque o app não sabe.
5. **Sem sugestão de desconhecidos:** encontrar alguém continua sendo pelo nome de usuário.

## Consequências

Migration `20270112110000_visao_dos_amigos.sql`; pgTAP 360.
