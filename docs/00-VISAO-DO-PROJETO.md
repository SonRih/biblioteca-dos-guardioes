# 00 — Visão do Projeto

## Nome

**Biblioteca dos Guardiões** (ADR-032). Identificador técnico: `biblioteca-dos-guardioes`. O nome herda o antigo blog "Refúgio dos Guardiões" (doc 15).

## Propósito

A Biblioteca dos Guardiões é uma aplicação para registrar, organizar, **analisar** e acompanhar a jornada pessoal de um jogador.

## Foco (ordem de importância — doc 17)

1. **Biblioteca e análise de dados** — registrar a jornada e exibir informação útil sobre ela: estatísticas, histórico, padrões, marcos, tempo, conclusões, comparativos ao longo do tempo.
2. **Gamificação pessoal** — medalhas, níveis e recompensas que dão sensação de progresso.
3. **Social** — interação leve: ver a jornada e as conquistas de amigos, reagir, comentar.

## O que não é

Não é prioritariamente:
- uma rede social;
- um agregador obrigatório de plataformas;
- um sistema dependente de Steam;
- um dashboard corporativo;
- apenas um tracker de horas;
- um rastreador de % de conquistas;
- um jogo de economia virtual (sem moeda, loja ou ligas).

## O que é

Uma combinação de:
- biblioteca pessoal;
- diário/jornada de jogos;
- histórico de conclusões e replays;
- análise de dados da própria jornada;
- coleção e wishlist;
- perfil;
- momentos e capturas;
- conquistas do jogo e medalhas da plataforma;
- gamificação;
- social opcional.

## Princípios

### Manual primeiro
O usuário consegue usar o sistema inteiro sem conectar contas externas (ADR-003).

### O usuário é a fonte da verdade
Status e conclusões são declarados pelo usuário. Nada é inferido por inatividade, horas jogadas ou % de conquistas. Integrações sugerem, nunca alteram sozinhas (ADR-005, ADR-012, ADR-017).

### Dados do usuário são soberanos
Integrações enriquecem, mas não substituem o modelo interno (ADR-004).

### Histórico importa
O sistema não apaga a história porque o estado atual mudou. Cada conclusão, mudança de status e sessão é preservada (ADR-012, ADR-013).

### Análise correta
Estatísticas são derivadas e reconstruíveis, respeitam a data em que as coisas aconteceram e não distorcem o histórico (ADR-031, doc 18).

### Não inferir intenção
Falta de atividade não significa abandono.

### Multiusuário desde o início
O isolamento entre usuários faz parte da arquitetura (ADR-002).

### Privado por padrão
Nada é público sem escolha explícita do usuário (ADR-018).

### Segurança por padrão
Frontend não é fronteira de segurança (ADR-008).

### Social como consequência
A atividade social nasce da jornada individual (ADR-001, ADR-035).

### Evolução sem reescrita
A arquitetura permite adicionar integrações, mobile e comunidade sem reconstruir o núcleo, crescendo de `1 usuário → amigos → pequena comunidade → muitos usuários`.
