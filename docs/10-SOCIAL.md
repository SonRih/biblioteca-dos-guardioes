# 10 — Social

> ADRs: 001, 014, 018, 035. Social é complementar; o aplicativo continua útil sozinho.

## Amigos

Estados: `PENDING`, `ACCEPTED`, `DECLINED`, `BLOCKED`.

- Pedido de amizade a partir do cartão mínimo de perfil (nome de usuário, nome de exibição, avatar), visível a usuários autenticados.
- Bloqueio impede pedidos, marcações em conclusões, reações e comentários.

## O que amigos veem

Perfil, biblioteca, conclusões, medalhas e atividades **conforme a visibilidade** (doc 06 §9). Itens `PRIVATE` e notas privadas nunca.

## Participantes em conclusões

Marcar um amigo exige amizade aceita e o aceite dele. O aceite não copia nada; oferece "registrar minha própria conclusão" (ADR-014).

No Hall do perfil de outra pessoa, "Conclusões" mostra os amigos que **confirmaram** (nome de exibição e @, com link). Pendentes e recusados nunca aparecem; visitante sem conta não vê. Fonte: `completion_confirmed_participants` (Fase 9.1B).

## Comunidade (feed)

Desde a ADR-111 a tela se chama Comunidade e tem três abas: Atividade (com publicações `POST`, só para amigos), Capturas e Análises. As regras abaixo continuam valendo.

Inspirado nos cards do site de referência (doc 16): capa do jogo, o que aconteceu, contexto (plataforma, tempo, ícones).

### Geram atividade por padrão

| Tipo | Exemplo |
|---|---|
| `COMPLETION` | "concluiu Far Cry 5" |
| `REPLAY_COMPLETION` | "concluiu Far Cry 5 pela 2ª vez, em co-op" |
| `PLATFORM_ACHIEVEMENT` | "conquistou Anfitrião Bronze" |
| `LEVEL_UP` | "chegou ao nível 12" (uma atividade por dia local, com o maior nível do dia; nova subida no mesmo dia atualiza a atividade, preservando reações e comentários) |
| `GAME_ACHIEVEMENTS_DAILY` | "desbloqueou 8 conquistas em Hades" (agrupadas por jogo e dia) |

### Não geram por padrão (o usuário pode ligar alguns)

Sessões, mudanças de status (inclusive "começou a jogar"), jogo adicionado, edições. Momentos e capturas: desligados por padrão, podem ser ligados.

### Regras

- No onboarding (fase Social), o usuário confirma ou desliga cada tipo; preferências em `feed_preferences`.
- **Gerar atividade não é publicar:** a atividade herda a visibilidade efetiva da fonte. Fonte privada → atividade visível só ao dono.
- Rebaixar a visibilidade da fonte reclassifica a atividade.
- Payload com referências e contagens, nunca cópia de conteúdo privado.
- **Notas privadas nunca entram no feed.**
- Importações não geram atividades em massa.

## Interações

Reações (`LIKE` no início) e comentários em texto puro. Comentários do usuário são apagados se a conta for excluída.

## Anti-spam

- Não transformar cada alteração de campo em publicação.
- Agrupar conquistas do jogo por dia.
- Idempotência por fonte (uma atividade por conclusão/medalha/nível).
- Rate limit em comentários, reações e pedidos de amizade.

## Fora de escopo

Fórum, reviews comunitárias, ligas, rankings competitivos e convites limitados.
