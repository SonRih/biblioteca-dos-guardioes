# ADR-035 — Política padrão do feed e onboarding social

- **Status:** APROVADA
- **Data:** 2026-10-08
- **Decisão de origem:** R13
- **Relacionadas:** ADR-001, ADR-018, ADR-027, ADR-028, doc 10, doc 16

## Contexto

O feed deve nascer de eventos reais da jornada, inspirado nos cards do site de referência (doc 16), sem transformar cada alteração em publicação e respeitando a privacidade (ADR-018).

## Decisão

1. **Geram atividade por padrão:**
   - conclusões;
   - replays concluídos;
   - medalhas da plataforma;
   - subida de nível;
   - conquistas do jogo **agrupadas por dia** ("desbloqueou 8 conquistas em X").
2. **Não geram por padrão:** sessões, mudanças de status, jogo adicionado, edições. Momentos e capturas podem gerar atividade se o usuário ligar.
3. **Onboarding:** o usuário confirma ou desliga cada tipo de atividade e escolhe a visibilidade padrão, com **"Amigos" pré-selecionado** para biblioteca, conclusões e medalhas. Essa é uma escolha explícita do usuário; sem escolha, o padrão do sistema continua `PRIVATE`.
4. **Gerar atividade não é publicar:** a atividade herda a visibilidade efetiva da fonte. Uma atividade de fonte privada não é vista por ninguém além do dono.
5. **Notas privadas nunca entram no feed.**
6. Payload da atividade contém apenas referências e contagens, nunca cópia de conteúdo privado.

## Alternativas consideradas

| Alternativa | Por que não |
|---|---|
| Nenhuma atividade até o usuário ligar | feed vazio; o dono do produto quer a experiência da referência |
| Todo evento gera atividade | spam e exposição excessiva |

## Consequências

- Preferências em `feed_preferences` (fase Social).
- Na Fase 2, o onboarding cobre a visibilidade; a etapa de tipos de atividade entra no onboarding na fase Social.
