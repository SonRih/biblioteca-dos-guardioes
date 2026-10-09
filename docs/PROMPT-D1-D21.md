A auditoria inicial foi aprovada como diagnóstico, mas NÃO está autorizada nenhuma implementação ainda.

Quero que você entre agora em uma etapa de DEFINIÇÃO ARQUITETURAL E DE DOMÍNIO.

O objetivo é fechar as decisões que podem causar retrabalho, inconsistências, problemas de segurança ou lógica quebrada no futuro.

NÃO:
- crie código;
- crie migrations;
- instale dependências;
- execute `git init`;
- crie componentes;
- crie telas;
- configure Supabase;
- configure autenticação;
- crie arquivos de configuração;
- altere arquivos existentes.

Neste momento, apenas analise, proponha e documente.

## PRINCÍPIO CENTRAL

O projeto será construído do zero.

A aplicação deve ser:

- pessoal em sua essência;
- multiusuário desde a primeira versão;
- segura;
- escalável;
- preparada para crescimento;
- utilizável 100% manualmente;
- preparada para integrações futuras;
- preparada para funcionamento offline/cache;
- preparada para sincronização;
- preparada para uma camada social opcional.

A experiência individual do jogador é o núcleo.

A parte social é uma extensão da jornada, e não o objetivo principal do produto.

Não quero transformar o sistema em uma rede social que por acaso possui uma biblioteca de jogos.

Quero uma biblioteca/jornada pessoal que, caso o usuário queira, possa compartilhar sua jornada com outras pessoas.

---

# ETAPA 1 — REVISÃO DAS DECISÕES ARQUITETURAIS

Analise uma decisão por vez.

Para cada decisão, apresente obrigatoriamente:

1. Problema que estamos tentando resolver.
2. Alternativas possíveis.
3. Vantagens e desvantagens de cada alternativa.
4. Sua recomendação técnica.
5. Impacto no modelo de dados.
6. Impacto no frontend.
7. Impacto na segurança.
8. Impacto no offline/cache/sincronização.
9. Impacto nas futuras integrações.
10. Riscos ou consequências futuras.
11. Decisão recomendada.
12. O que precisa ficar documentado como regra permanente.

Não implemente nada.

---

# D1 — CATÁLOGO GLOBAL DE JOGOS E CADASTRO MANUAL

Precisamos definir definitivamente como funcionará o catálogo de jogos.

O sistema deverá possuir um catálogo global de jogos, mas nenhum usuário comum poderá poluí-lo ou modificá-lo livremente.

Ao mesmo tempo, o sistema PRECISA permitir que um usuário cadastre manualmente um jogo mesmo quando:

- o jogo não estiver no catálogo;
- nenhuma integração estiver disponível;
- o usuário não quiser conectar nenhuma conta externa;
- a API externa estiver indisponível.

Analise uma arquitetura na qual:

- `games` representa o catálogo global;
- jogos manuais podem inicialmente possuir escopo do usuário;
- posteriormente podem ser conciliados/vinculados a uma entidade global;
- referências externas como IGDB, Steam, GOG e Epic não são a identidade principal do jogo.

Queremos evitar duplicações como:

"Resident Evil 4"
"Resident Evil 4 Remake"
"Resident Evil 4 (2005)"
etc.

sem depender exclusivamente do título.

Defina uma proposta robusta para identidade, matching e ownership.

---

# D2 — STATUS ATUAL VS HISTÓRICO

Precisamos separar claramente:

ESTADO ATUAL DO USUÁRIO:

- BACKLOG
- PLAYING
- ON_HOLD
- DROPPED
- COMPLETED

de:

HISTÓRICO DA JORNADA.

Uma conclusão NÃO deve ser simplesmente um campo booleano.

Exemplo:

Far Cry 5

Conclusão 1:
- 2024
- solo

Conclusão 2:
- 2026
- co-op com amigo

O jogo continua sendo uma única entidade.

Analise como:

`user_games`

deve representar o relacionamento atual do usuário com o jogo, enquanto:

`game_completions`

representa eventos históricos de conclusão.

Defina também como o status atual deve se relacionar com as conclusões.

---

# D3 — REPLAYS / MÚLTIPLAS CONCLUSÕES

Um mesmo usuário pode terminar o mesmo jogo várias vezes.

Precisamos preservar cada conclusão.

Exemplo:

Far Cry 5
- primeira conclusão: 2024
- segunda conclusão: 2026
- terceira conclusão: futuramente

Cada uma pode possuir:

- data;
- duração;
- tipo;
- nota;
- observações;
- participantes;
- plataforma;
- origem;
- captura relacionada;
- eventualmente conquistas associadas.

Não devemos simplesmente usar:

`replay = true`

sem preservar o histórico.

Proponha o modelo correto.

---

# D4 — PARTICIPANTES DE UMA CONCLUSÃO

Uma conclusão pode ter sido:

- solo;
- com um amigo;
- com vários amigos.

Exemplo:

"Zerei Far Cry 5 com João."

Precisamos definir como uma conclusão pode possuir vários participantes sem criar dependência incorreta entre usuários.

Considere:

- usuários cadastrados no Game Club;
- participantes que ainda não possuem conta;
- privacidade;
- exclusão de usuários;
- amizades;
- geração de atividades sociais.

---

# D5 — JOGOS RECORRENTES

Existem jogos que não possuem uma jornada tradicional de "zerar".

Exemplos:

- Minecraft;
- Valorant;
- Counter-Strike;
- GTA Online;
- jogos competitivos;
- jogos sandbox;
- jogos infinitos.

O sistema não deve obrigar:

`data de conclusão`

para esses jogos.

Eles devem poder acumular:

- sessões;
- playtime;
- capturas;
- momentos;
- conquistas;
- atividades;
- notas;
- progresso quando aplicável.

Defina como o domínio deve representar jogos recorrentes.

---

# D6 — PLAYTIME

Não quero depender de um único campo:

`playtime = 100`

porque o tempo pode possuir diversas origens:

- manual;
- sessão registrada;
- Steam;
- GOG;
- Epic;
- Playnite;
- outra integração.

Precisamos preservar a origem do tempo e evitar que uma integração destrua informação manual.

Defina:

- modelo de armazenamento;
- fontes;
- cálculo do total exibido;
- conflitos;
- prioridade;
- edição manual;
- importação;
- sincronização.

O usuário deve poder ter um tempo registrado mesmo sem qualquer integração.

---

# D7 — MANUAL + INTEGRAÇÕES

O modo manual deve ser uma funcionalidade completa, não um fallback limitado.

O sistema deve funcionar perfeitamente sem:

- Steam;
- IGDB;
- GOG;
- Epic;
- Playnite;
- qualquer outra conta externa.

As integrações devem enriquecer o sistema.

Elas não devem ser donas dos dados pessoais do usuário.

Defina claramente:

- quais dados pertencem ao usuário;
- quais dados pertencem ao catálogo;
- quais dados pertencem à integração;
- como conflitos são tratados;
- como uma integração pode ser desconectada sem destruir dados pessoais.

---

# D8 — PRIVACIDADE

Precisamos definir um modelo consistente de visibilidade.

Considere pelo menos:

- PRIVATE;
- FRIENDS;
- PUBLIC.

Analise quais entidades devem suportar visibilidade individual:

- perfil;
- biblioteca;
- jogo;
- conclusão;
- captura;
- momento;
- atividade;
- coleção;
- wishlist;
- notas.

O padrão deve ser seguro.

Dados privados não devem aparecer por acidente no feed, perfil ou consultas públicas.

RLS deve continuar sendo a verdadeira barreira de segurança.

---

# D9 — LGPD E CICLO DE VIDA DOS DADOS

Mesmo sendo inicialmente um projeto pessoal, quero uma arquitetura preparada para múltiplos usuários.

Analise:

- exclusão de conta;
- exclusão lógica vs física;
- anonimização;
- exportação de dados;
- dados públicos;
- dados privados;
- capturas;
- Storage;
- tokens de integrações;
- logs;
- backups;
- referências entre usuários.

Não precisamos implementar isso agora, mas precisamos evitar decisões que tornem isso impossível posteriormente.

---

# D10 — IDENTIFICADORES

Precisamos decidir como gerar IDs.

O projeto futuramente terá:

- IndexedDB;
- funcionamento offline;
- fila de sincronização;
- criação local de entidades;
- sincronização posterior.

Analise UUID v7 vs UUID v4 e outras alternativas.

A recomendação deve considerar:

- geração no cliente;
- ordenação;
- banco PostgreSQL;
- sincronização;
- colisões;
- segurança;
- performance.

---

# D11 — STACK

Avalie e confirme ou conteste esta proposta:

Frontend:

- React;
- TypeScript strict;
- Vite;
- Tailwind.

Backend:

- Supabase;
- PostgreSQL;
- Supabase Auth;
- Supabase Storage;
- Edge Functions.

Validação:

- Zod.

Testes:

- Vitest;
- Testing Library;
- pgTAP;
- Playwright posteriormente.

Qualidade:

- ESLint;
- Prettier;
- TypeScript strict;
- GitHub Actions.

Cache/offline posteriormente:

- IndexedDB;
- Dexie.

Quero uma avaliação crítica.

Não aceite a stack simplesmente porque está escrita na documentação.

Se houver uma alternativa melhor para este projeto, explique.

---

# D12 — GERENCIADOR DE PACOTES

Compare:

- npm;
- pnpm.

Considere:

- estabilidade;
- simplicidade;
- ecossistema;
- CI;
- VS Code;
- manutenção;
- equipe pequena;
- projeto de longo prazo.

Recomende uma opção.

---

# D13 — ROTEAMENTO

Compare:

- React Router;
- TanStack Router.

Considere:

- tamanho do projeto;
- autenticação;
- rotas protegidas;
- carregamento;
- tipagem;
- manutenção;
- complexidade.

Recomende uma opção sem adicionar complexidade desnecessária.

---

# D14 — AMBIENTE LOCAL

Precisamos decidir se devemos utilizar:

- Docker Desktop;
- Supabase CLI;
- Supabase local;
- banco local;
- testes automatizados de RLS.

Segurança é requisito fundamental.

Precisamos ser capazes de testar:

"Usuário A não consegue ler, alterar ou excluir dados privados do usuário B."

Avalie o ambiente necessário para isso.

---

# D15 — GIT / GITHUB

Defina a estratégia inicial:

- Git desde o primeiro commit;
- branch principal;
- branches de feature;
- commits convencionais;
- pull requests;
- CI;
- repositório privado inicialmente.

Não crie o repositório ainda.

Apenas recomende a estratégia.

---

# D16 — DOMÍNIO E CAMADAS

Quero que você valide explicitamente esta separação:

UI
↓
Application / Use Cases
↓
Domain
↓
Repositories / Services
↓
Infrastructure
↓
Supabase / APIs externas

A UI não deve conter regras críticas de negócio.

A UI não deve executar SQL diretamente.

O domínio não deve depender diretamente do SDK do Supabase.

Integrações devem utilizar adapters.

Explique como isso será aplicado na prática.

---

# D17 — DOMÍNIO CENTRAL DO GAME CLUB

Quero que você trate este ponto como uma das partes mais importantes da arquitetura.

Analise profundamente as relações entre:

- games;
- user_games;
- game_sessions;
- game_completions;
- completion_participants;
- captures;
- game_moments;
- achievements;
- user_achievements;
- activities;
- xp_events;
- collections;
- wishlist.

Precisamos garantir que essas entidades não fiquem acopladas de maneira que impossibilite evolução futura.

Explique o fluxo:

Adicionar jogo
→ começar jogo
→ registrar sessão
→ registrar momento
→ obter conquista
→ concluir
→ gerar histórico
→ gerar XP
→ gerar atividade social opcional.

Não implemente.

Apenas modele conceitualmente.

---

# D18 — GAMIFICAÇÃO

O sistema terá XP e níveis.

XP pode vir de:

- adicionar jogo;
- jogar;
- registrar horas;
- concluir;
- rejogar;
- conquistar;
- registrar captura;
- registrar momento;
- coleções;
- missões;
- interações sociais válidas.

Mas:

- não pode existir XP infinito por edição repetitiva;
- o cliente não pode informar quanto XP quer receber;
- eventos precisam ser auditáveis;
- recompensas precisam ser idempotentes;
- a progressão deve ser acessível, sem grind exagerado.

Analise a arquitetura.

Não defina ainda os números finais de XP.

---

# D19 — OFFLINE E SINCRONIZAÇÃO

Precisamos preparar o domínio para funcionar futuramente assim:

UI
↓
estado local
↓
IndexedDB
↓
fila
↓
Supabase
↓
PostgreSQL

Mas não quero adicionar complexidade antes da hora.

Defina quais entidades realmente precisam ser offline-first e quais podem permanecer online.

Analise:

- IDs;
- idempotência;
- retry;
- conflitos;
- eventos;
- dados mutáveis;
- dados históricos.

Não adote "last write wins" globalmente sem justificativa.

---

# D20 — SEGURANÇA

Faça uma revisão de segurança da arquitetura proposta.

Considere:

- autenticação;
- autorização;
- RLS;
- IDOR/BOLA;
- Storage;
- uploads;
- secrets;
- Edge Functions;
- rate limiting;
- validação;
- XSS;
- CSRF quando aplicável;
- CSP;
- logs;
- exposição de dados;
- tokens de integrações;
- service role key;
- chaves públicas;
- recuperação de senha;
- sessões;
- exclusão de conta.

Quero uma matriz:

RISCO
→ IMPACTO
→ MITIGAÇÃO
→ ONDE SERÁ IMPLEMENTADA
→ COMO SERÁ TESTADA.

---

# FORMATO FINAL DA RESPOSTA

Depois de analisar tudo, entregue:

## 1. Resumo executivo

O que você recomenda para a fundação.

## 2. Decisões D1–D21

Para cada uma:

- recomendação;
- justificativa;
- impacto;
- riscos;
- decisão proposta.

## 3. Modelo conceitual do domínio

Mostre as entidades e relacionamentos em diagramas Mermaid quando ajudar.

## 4. Fluxos principais

Inclua pelo menos:

- cadastro;
- login;
- adicionar jogo manualmente;
- adicionar jogo via integração;
- começar jogo;
- registrar sessão;
- registrar captura;
- registrar momento;
- obter conquista;
- concluir jogo;
- rejogar;
- jogar com amigo;
- jogo recorrente;
- geração de XP;
- atividade social.

## 5. Modelo de autorização

Explique:

- usuário;
- visitante;
- amigo;
- proprietário;
- administrador;
- público.

## 6. Modelo de sincronização futuro

Explique como os dados irão do local para o servidor.

## 7. Riscos arquiteturais restantes

Liste tudo que ainda precisará ser decidido antes da primeira migration.

## 8. ADRs que deverão ser criadas

Liste as ADRs necessárias.

## 9. Ordem recomendada de implementação

Somente depois de todas as decisões.

## 10. Checklist de aprovação

No final, crie uma lista:

[ ] D1
[ ] D2
[ ] D3
...
[ ] D20
[ ] D21

Não execute nenhuma dessas decisões automaticamente.

NÃO ALTERE O REPOSITÓRIO.

NÃO CRIE ARQUIVOS.

NÃO INSTALE DEPENDÊNCIAS.

NÃO EXECUTE MIGRATIONS.

NÃO INICIE A IMPLEMENTAÇÃO.

Estamos fazendo primeiro a engenharia e o contrato do sistema. A implementação só começa depois que a arquitetura for revisada e aprovada.

---

# COMPLEMENTO — leia antes de responder

Leia também `docs/15-CONTEXTO-HISTORICO.md`, `docs/16-REFERENCIA-GAMERCLUBE.md` e `docs/17-DIRETRIZES-DO-PRODUTO.md`.

O doc 17 traz decisões do dono do produto que devem guiar D2, D5, D7, D8, D17 e D18:

- foco principal em biblioteca e análise de dados; social é secundário, mas desejado;
- status e conclusões são declarados pelo usuário; integrações só sugerem; conclusão é independente de % de conquistas;
- precisamos de um estado ou motivo de pausa com contexto (ex.: aguardando grupo), diferente de DROPPED;
- gamificação com conquistas da plataforma em tiers, níveis e recompensas desbloqueáveis (títulos, bordas de avatar, medalhas exibíveis), sem moeda paga, loja ou ligas.

O doc 16 é apenas referência externa: não adote nada dele que contrarie os docs 00–14 e 17.

# D21 — ANÁLISE DE DADOS DA BIBLIOTECA

Proponha quais estatísticas e visões a biblioteca deve oferecer (tempo, conclusões por período, gêneros, plataformas, marcos, mapa de atividade, resumo anual) e como o modelo de dados deve ser desenhado para que essas análises sejam corretas e baratas de calcular (agregações, views, materialização, eventos), sem distorcer o histórico.

Inclua D21 no resumo, nas decisões e no checklist.

Continue sem criar arquivos, código ou migrations.
