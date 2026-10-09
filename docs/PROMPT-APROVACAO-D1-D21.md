# Aprovação das decisões D1–D21 e atualização da documentação

Revisei sua análise D1–D21. Ela está **aprovada como base**, com os ajustes e respostas abaixo.

Nesta etapa você está autorizado a **criar e alterar arquivos de documentação** (`.md`) apenas. Continua proibido: código, `package.json`, dependências, `git init`, migrations, configuração de Supabase ou qualquer arquivo fora da documentação.

---

## 1. Decisões aprovadas

D1 a D21 aprovadas conforme sua recomendação, **exceto** onde os ajustes abaixo dizem o contrário.

## 2. Ajustes

### 2.1 Nome do produto (R11)
O nome oficial é **Biblioteca dos Guardiões**. Substitua "Game Club" em toda a documentação (README, CLAUDE.md, PROMPT-INICIAL-CLAUDE.md e docs/). Identificadores técnicos usam `biblioteca-dos-guardioes` (pacote, repositório, projetos Supabase).

### 2.2 Estatísticas: análise rica com visual acolhedor (substitui a parte "crônica" da D21)
O foco principal do produto é análise de dados (doc 17). A tensão com os docs 03 e 12 se resolve assim:

- **Início / Grande Salão**: leve, no estilo crônica (frases, capas, destaques, jogo principal), sem excesso de gráficos.
- **Área Estatísticas** (rota própria): análise rica e explícita. Gráficos, filtros por período/plataforma/gênero/status, comparativos entre períodos, rankings pessoais (top jogos por tempo, gêneros mais jogados), distribuição, linha do tempo, mapa de atividade e resumo anual.
- O que os docs 03/12 proíbem é a **estética** de dashboard corporativo (azul dominante, cards de KPI genéricos, aparência administrativa), não a densidade de informação. Mantenha paleta preto/grafite/âmbar, capas em destaque e linguagem pessoal.
- Biblioteca de gráficos: avalie e proponha uma quando chegarmos à fase de estatísticas (leve, acessível, tematizável). Não escolha agora.

Atualize D21, doc 03 e doc 12 para refletir isso.

### 2.3 Escopo por fase (volume)
A arquitetura D1–D21 é o mapa completo, mas cada fase constrói só o necessário:

- O banco da Fase 1 cria as tabelas do **núcleo e da jornada** (catálogo, user_games, status events, sessões, snapshots, conclusões, participantes por nome, momentos, capturas, conquistas do jogo, settings) com todas as colunas exigidas por D19 e D21.
- Tabelas de gamificação, social, integrações, wishlist e rollups entram por migrations nas próprias fases.
- Cada fase entrega uma fatia funcional ponta a ponta e testada antes da próxima.

Registre isso no doc 13 (roadmap).

### 2.4 Segurança imediata
Antes da Fase 1, registrar no roadmap: **rotacionar a secret key do Supabase e o Client Secret do Google** (podem ter aparecido em prints/chats). Isso será feito manualmente pelo dono do produto.

## 3. Respostas às pendências R1–R14

| # | Decisão |
|---|---|
| R1 | `hold_reason`: WAITING_GROUP (aguardando grupo), WAITING_CONTENT (aguardando atualização/DLC), TAKING_BREAK (dando um tempo), OTHER. `completion.kind`: MAIN, MAIN_PLUS_EXTRAS, FULL (100%), CHALLENGE, OTHER. `moment.type`: MOMENT, MILESTONE, FUNNY, OTHER. Listas extensíveis por migration. |
| R2 | **Somar as fontes por padrão e mostrar o detalhamento abaixo do total.** Ex.: Just Cause 3 — Total 30h · Steam 20h · Epic 10h. Cópias em lojas diferentes são somadas. Fontes agregadoras (Playnite) ficam excluídas quando houver a fonte específica, para evitar dupla contagem. O usuário pode desmarcar uma fonte (`included`). |
| R3 | Sem `playthroughs` por enquanto. |
| R4 | Lixeira com 30 dias para desfazer exclusões; depois expurgo físico. Export em JSON + CSV. Defina o ON DELETE de cada FK na documentação do modelo de dados. |
| R5 | Taxonomia de gêneros/plataformas baseada no IGDB, com seed inicial incluindo as plataformas que o dono usa (Steam, Epic, PlayStation, Xbox, Nintendo, GOG e "Outra"). |
| R6 | Verificar a versão do Postgres ao criar o projeto local; usar `uuidv7()` nativo se disponível, senão função própria. |
| R7 | Wishlist com campos manuais desde o início: **menor preço histórico** (valor, data e loja, opcionais), **faixa de preço que aceito pagar** (mínimo e máximo, ex.: R$ 15–20), preço atual opcional, moeda BRL por padrão. Futuramente, integração de preços: o dono quer avaliar o **SteamDB**; pesquise na fase de integrações se há API oficial e termos de uso compatíveis, e compare com alternativas (ex.: IsThereAnyDeal). Alerta quando o preço atual entrar na faixa desejada fica como funcionalidade futura. |
| R8 | O dono do produto é o curador do catálogo no início. |
| R9 | O projeto Supabase já existente vira **staging**. Produção é um projeto separado, criado depois. |
| R10 | Sem estatísticas offline no MVP. |
| R11 | Biblioteca dos Guardiões (ver 2.1). |
| R12 | Medalhas da plataforma podem considerar dados importados; **XP nunca** vem de importação. Curva de níveis e thresholds dos tiers definidos na fase de gamificação. |
| R13 | Feed inspirado no site de referência (doc 16), respeitando D8: geram atividade por padrão **conclusões, replays concluídos, medalhas da plataforma, subida de nível e conquistas do jogo agrupadas por dia** ("desbloqueou 8 conquistas em X"). Não geram por padrão: sessões, mudanças de status, jogo adicionado, edições. No onboarding o usuário confirma ou desliga cada tipo, e escolhe a visibilidade padrão com "Amigos" pré-selecionado para biblioteca, conclusões e medalhas (escolha explícita do usuário; o padrão do sistema sem escolha continua PRIVATE). Notas privadas nunca entram no feed. |
| R14 | Notas em texto puro (com quebras de linha) no MVP; Markdown sanitizado no futuro. |

---

## 4. O que fazer agora

1. **ADRs**: crie `docs/adr/` com um arquivo por ADR (ADR-011 a ADR-031, mais as que os ajustes acima exigirem), no formato: contexto, decisão, alternativas consideradas, consequências, status APROVADA, data. Mova as ADR-001 a 010 para o mesmo formato em `docs/adr/` e transforme o `docs/14-DECISOES-ARQUITETURAIS.md` em índice.
2. **Atualize os docs** 00, 01, 02, 03, 04, 05, 06, 07, 08, 09, 10, 11, 12 e 13 conforme as decisões aprovadas. O doc 04 deve conter o modelo de dados completo (entidades, colunas principais, FKs com ON DELETE, enums, visibilidade, colunas de sync).
3. **Crie** `docs/18-ANALISE-DE-DADOS.md` com as visões, as regras de correção 1–13, as RPCs e a estratégia de rollup (já com o ajuste 2.2).
4. **Atualize** `CLAUDE.md` e `README.md` (nome, stack confirmada, índice de docs, referência a `docs/adr/`).
5. Não altere os docs 15, 16 e 17, exceto para corrigir o nome do produto.

## 5. Ao terminar

Responda com:
- lista de arquivos criados e alterados;
- resumo do que mudou em cada doc;
- contradições que encontrou entre docs e como resolveu;
- pendências que ainda restam antes da Fase 0.

Depois disso **pare**. A Fase 0 (Git, pnpm, Vite, CI, Docker/Supabase local) só começa com nova autorização.
