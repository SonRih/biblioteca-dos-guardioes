# 07 — Biblioteca e Jornada

A biblioteca representa a coleção pessoal do usuário. A jornada é o histórico do que ele viveu com cada jogo.

## Agregado e eventos (ADR-027)

```text
user_game (estado atual, mutável)
 ├── user_game_status_events   (histórico de status, imutável)
 ├── game_sessions             (sessões)
 ├── playtime_snapshots        (tempo por fonte)
 ├── game_completions          (conclusões e replays)
 │    └── completion_participants
 ├── game_moments              (momentos e marcos)
 ├── captures                  (capturas enviadas)
 ├── user_game_achievements    (conquistas do jogo)
 └── user_game_private_notes   (notas privadas)
```

Tudo se liga a `user_game_id`. Fundir um jogo manual com o catálogo não move o histórico.

## Ciclo possível

```text
BACKLOG → PLAYING → COMPLETED → PLAYING (replay) → COMPLETED …
             ↘ ON_HOLD (motivo) ↗
             ↘ DROPPED (decisão explícita) → PLAYING / BACKLOG
```

Qualquer transição declarada é aceita (doc 06 §1). O sistema nunca muda status sozinho.

### Pausa com contexto

`ON_HOLD` com motivo: aguardando grupo, aguardando atualização/DLC, dando um tempo ou outro. Ex.: *Borderlands 2 — pausado, aguardando a squad*. Pausa não é abandono.

## Jogo principal e secundários

`featured_slot` 1 = jogo principal ("missão atual"); 2–4 = secundários. Exibidos no Início.

## Múltiplas conclusões

```text
Far Cry 5
Conclusão 1 — 20/05/2024 — Solo — Principal
Conclusão 2 — 10/09/2026 — Co-op online com João — Principal + extras
```

O jogo é uma única entidade; as conclusões são eventos históricos separados. Datas podem ser parciais ("2019", "março de 2021", "não lembro").

## Jogos recorrentes

`tracking_mode = OPEN_ENDED` (ex.: Minecraft, Valorant):
- sessões e tempo;
- momentos e marcos (`MILESTONE`);
- capturas;
- conquistas do jogo;
- atividades.

Não exigir data de conclusão. O mesmo jogo pode ser `STORY` para um usuário e `OPEN_ENDED` para outro.

## Playtime

Total somado por fonte com detalhamento (doc 06 §5). Funciona só com total declarado ou só com sessões.

## Conquistas do jogo × medalhas da plataforma

| | Conquistas do jogo | Medalhas da plataforma |
|---|---|---|
| Origem | o próprio jogo (manual ou integração) | regras da Biblioteca dos Guardiões |
| Tabelas | `user_game_achievements` | `user_platform_achievements` (fase 8) |
| Relação com conclusão | nenhuma | podem usar conclusões como critério |

## Hall da Fama

Apresenta primeira conclusão, última conclusão, quantidade de conclusões, histórico, participantes, duração, nota e tipo de conclusão.

## Companheiros, nota consolidada e revisão (Fase 14.2)

- **Salão dos Heróis** (`/companheiros`, ADR-071): quem joga com você, cadastrado uma vez e escolhido num seletor ao registrar a conclusão; cada companheiro tem a página dos jogos zerados juntos.
- **Nota consolidada** (ADR-072): sem nota do dono, a página do jogo mostra a média das conclusões com o atalho "Usar como minha nota".
- **Resumo de tempo** do cabeçalho do jogo: "Tempo real 0 h · Steam — · Para zerar: 6 h 20 (1ª) · 5 h (2ª)" (ADR-073).
- **Revisar o que entrou** (`/revisar`, ADR-074): tabela e edição em lote dos jogos importados, com filtros prontos e correções sugeridas só com confirmação.

## Busca e dificuldade (Fase 14.3)

- **Busca precisa** (ADR-076): com duas ou mais palavras, todas precisam estar no título (uma pode ter erro de digitação). "hollow knight" acha Hollow Knight e Silksong, não Batman: Arkham Knight. Ordem: exato, começa com o termo, todas as palavras, semelhança. Do IGDB, homônimos vazios (sem plataforma e sem data) ficam em "Edições e extras" do jogo completo.
- **Dificuldade da conclusão** (ADR-075): Fácil · Normal · Difícil · Muito difícil ou outro texto curto; aparece na conclusão e em Estatísticas → "Por dificuldade".

## Coleções

Listas pessoais com nomes livres ("No radar", "Dando uma pausa", "Me salve", "Meu 2026"). Um jogo pode estar em várias coleções. Coleções não são status.

## Wishlist

Jogos desejados que o usuário ainda não tem (ADR-034): menor preço histórico (valor, data, loja), faixa de preço aceita, preço atual opcional, moeda BRL. "Comprei" converte em jogo da biblioteca.

## Histórico

Eventos históricos relevantes não são sobrescritos por campos de estado atual. Estatísticas da jornada estão no doc 18.
