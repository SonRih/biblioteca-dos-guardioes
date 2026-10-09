# 03 — UX e Navegação

## Áreas

- **Início / Grande Salão** — crônica pessoal
- **Biblioteca**
- **Jogo** (página do jogo)
- **Estatísticas** — análise rica (doc 18)
- **Resumo do ano**
- **Hall da Fama**
- **Coleções**
- **Wishlist**
- **Perfil**
- **Amigos**
- **Feed**
- **Configurações**

## Início / Grande Salão

Leve, no estilo crônica, **sem excesso de gráficos**:
- jogo principal ("missão atual") em destaque e jogos secundários;
- frases sobre a jornada ("Em 2026 você concluiu 12 jogos, 3 em co-op");
- capas em destaque; últimos zerados; marcos recentes;
- pausados aguardando algo ("Borderlands 2 — aguardando o grupo");
- no máximo um elemento gráfico compacto (ex.: mapa de atividade do ano).

Não repetir aqui a área Estatísticas.

## Estatísticas

Rota própria com **análise rica e explícita** (ADR-031):
- gráficos;
- filtros por período, plataforma, gênero e status;
- comparativos entre períodos;
- rankings pessoais (top jogos por tempo, gêneros mais jogados);
- distribuições, linha do tempo, marcos, mapa de atividade e resumo anual.

Densidade de informação é bem-vinda. O que se evita é a **estética** de dashboard corporativo (ver "Direção visual"). Toda visão indica quando itens ficaram de fora por falta de data ("+4 conclusões sem data").

## Página do jogo (abas)

| Aba | Conteúdo |
|---|---|
| Visão geral | identidade, capa/banner, status (com motivo da pausa), modo, progresso, playtime com detalhamento por fonte, plataformas, avaliação |
| Jornada | sessões, momentos, histórico de status |
| Conclusões | linha do tempo de conclusões e replays, participantes, duração, nota |
| Capturas | galeria das capturas enviadas |
| Conquistas | conquistas do jogo (independentes de conclusão) |
| Notas | review e notas privadas (marcadas como privadas) |
| Atividade | atividades relacionadas (fase Social) |

"Concluir" abre um formulário (não um toggle) que aceita conclusão mínima: só a data, ou "não lembro". "Pausar" pergunta o motivo.

## Biblioteca

- Filtros por status, motivo de pausa, plataforma, gênero, modo, favoritos, coleções.
- Status de domínio separado das listas humanas (coleções como "No radar", "Dando uma pausa").
- Busca no catálogo com "Não encontrei — cadastrar manualmente" e cartão "Possível correspondência" para fusão.

## Onboarding

1. Nome de usuário, nome de exibição, fuso horário.
2. Visibilidade padrão: biblioteca, conclusões e medalhas com **"Amigos" pré-selecionado**; momentos e capturas privados; é preciso confirmar. Sem confirmação, tudo fica privado.
3. (Fase Social) tipos de atividade que geram feed, com os padrões do doc 10.

Pré-visualização "ver como amigo / como público" disponível nas configurações.

## Configurações

Perfil, privacidade, preferências de feed, saúde das conexões (integrações), lixeira (30 dias), exportar dados, excluir conta.

## Direção visual

Biblioteca/coleção pessoal, não painel administrativo.

Preferências:
- preto, grafite, cinzas e âmbar;
- pouco neon;
- capas e artes em destaque;
- sensação acolhedora e linguagem pessoal ("você jogou", "seus gêneros");
- personalidade.

Evitar (estética, não densidade):
- aparência de dashboard corporativo ou administrativo;
- azul como cor dominante;
- cards de KPI genéricos (número grande + rótulo seco, sem contexto pessoal);
- gráficos decorativos sem pergunta clara;
- gamificação visual exagerada.

Gráficos são permitidos e esperados na área Estatísticas, seguindo o doc 12.
