# Fase 14.3 — Planilhas de verdade, busca precisa e biblioteca grande

**Pré-requisito:** Fase 14.2 com merge. Você está autorizado a executar a **Fase 14.3**, e somente ela.

Retorno do dono em 18–19/12/2026. Ele vai importar a planilha de zerados de um amigo (cerca de 300 linhas, escrita à mão ao longo de 7 anos) e a Steam do mesmo amigo (**1.474 jogos**). Antes do teste, olhamos o formato real da planilha e o importador atual (`src/domain/integrations/zerados.ts`). **Do jeito que está, quase todas as linhas cairiam como problema.** Esta fase corrige isso, deixa a busca mais precisa e prepara o app para bibliotecas grandes.

O princípio continua o do doc 17 §0: **o app é do usuário, para usar todo dia.** Uma planilha de anos não pode exigir retrabalho.

## Autorização e economia de uso

As mesmas regras das fases anteriores:

- Diante de dúvida técnica, escolha a opção mais segura e alinhada às ADRs, registre e siga, **sem** o diálogo de perguntas.
- Edições pontuais, com commit e push a cada parte estável.
- Migrations com carimbo **maior que a última** existente (hoje `20261123090000`), grants explícitos para todos os papéis, e o `db push` é do dono.
- Nada contra a nuvem.
- Data real em relatórios e no roadmap.
- Estatísticas seguem o **doc 18**. Toda regra nova é numerada lá.
- Use a **próxima ADR livre** (a última é a ADR-074).
- **Dados de terceiros:** a planilha real do amigo **não** entra no repositório. Crie uma **fixture fictícia** com o mesmo formato (nomes de jogos reais podem; companheiros e textos inventados).

## O formato real (base da fixture)

Exportação de Google Planilhas em CSV (vírgula), uma linha por zeramento, **replays repetem o jogo** em outra linha. Colunas, na ordem:

| Coluna | Exemplo | Hoje | O que deve acontecer |
|---|---|---|---|
| `nº` | 303 | ignorada | ignorada |
| `Jogo` | `Green Hell`, às vezes com 🔁 no fim | título | título **sem** emoji ou símbolo no fim (o original fica no histórico da importação) |
| `Lanç.` | 2019 | ignorada | **ano de lançamento**, usado para casar com o catálogo/IGDB (a RPC já aceita `year`) |
| `Publisher` | Creepy Jar | ignorada | pode ir para a observação (ver "colunas extras") |
| `Dificuldade` | Normal / Hard | ignorada | **dificuldade** (campo novo, 14.3A) |
| `Console` | PC, PS2, X360, Switch, SNES, GBA, DSi, Arcade | família (`playstation`) | **console específico** (`ps2`, `xbox-360`…) |
| `Data` | `16/12/26` | **linha recusada** (ano com 2 dígitos) | 16/12/2026 |
| `TMZ` | `0h40m`, `63h30m` | ok | ok (manter teste) |
| `Nota` | 4 | ok | ok |
| `Condição do Zeramento [co-op][🏆]` | `Termine o modo história [feat. Ana, Beto]`, `[Platina 🏆]`, `Complete o Modo Carreira` | vira "tipo" e `Complete…` vira **100%** por engano | tipo certo; `[feat. …]` vira companheiros |
| `Review`, `Missão`, `print` | caixas de seleção | ignoradas | ignoradas por padrão (podem ir para a observação) |
| `100%` | `TRUE`/`FALSE` | ignorada | `TRUE` → tipo **100%** |
| `co-op` | `TRUE`/`FALSE` | **vira companheiro chamado "TRUE"** (bate no padrão `co-?op$` de "Com quem") | `TRUE` → modo co-op; **nunca** vira nome |

## Etapas (uma branch e um PR por etapa; merge squash só com CI verde)

### 14.3A — Importador de zerados para planilhas reais (`feat/planilha-real`)

**Leitura (domínio, `zerados.ts`, com testes para cada regra):**

- **Ano com 2 dígitos:** `dd/mm/aa` e `mm/aa`. `aa` ≤ ano atual (2 dígitos) → 20aa; senão → 19aa. Continua recusando datas futuras.
- **Colunas de caixa de seleção:** detecte a coluna em que quase todos os valores preenchidos são booleanos (`TRUE/FALSE`, `VERDADEIRO/FALSO`, `sim/não`, `x`, `✓`). Uma coluna assim **nunca** é mapeada para "Com quem" nem para "Observação".
  - Novos campos de mapeamento: **"Foi 100%? (caixa)"** → tipo FULL quando verdadeiro; **"Foi co-op? (caixa)"** → modo co-op quando verdadeiro e o modo estiver vazio ou "solo" (online por padrão, como na 14.2A).
- **`[feat. …]` no texto:** em qualquer coluna mapeada como tipo ou observação, `[feat. A, B]` / `(feat. A e B)` / `ft.` vira **sugestão de companheiros** (somada à coluna "Com quem", sem repetir). O trecho sai do texto do tipo. A prévia mostra os nomes como novos companheiros, como na 14.2A.
- **Tipo sem falsos 100%:** "complete", "completar", "conclua" e "termine" são **verbos** → História. 100% só com `100%`, "completo/completa" como adjetivo, "platina/platinado/🏆" ou a caixa de 100%. `[+ …]` ou "extras" → História + extras. Teste com as frases da tabela acima.
- **Console específico:** `platformSlug` passa a devolver os slugs por console da 13B (`ps1`…`ps5`, `ps-vita`, `psp`, `xbox-360`, `xbox-one`, `xbox-series`, `switch`, `snes`, `nes`, `n64`, `gamecube`, `wii`, `wii-u`, `ds`, `3ds` e os demais da tabela `platforms`), com apelidos comuns (`X360`, `PS2`, `DSi` → `ds`, `Xbox One`, `Series X`). Sem par: a prévia oferece **criar a plataforma personalizada** (13B) com aquele nome, ou usar "Outra".
- **Título:** remover emoji e símbolos soltos no começo e no fim (🔁, ✓, ★) antes de casar.
- **Ano de lançamento:** novo campo de mapeamento ("Lanç.", "Lançamento", "Ano de lançamento", "Release"). Cuidado: o padrão atual da **data** casa qualquer cabeçalho que começa com "ano", então "Ano de lançamento" não pode virar data.
- **Colunas extras:** na tela de mapeamento, cada coluna não mapeada pode ser marcada **"Juntar na observação"** (vira `Publisher: Creepy Jar` numa linha da observação). Desligado por padrão.

**Replays:** o mesmo jogo em várias linhas, com datas diferentes, vira **um jogo com várias conclusões** (mesmo que caia em lotes diferentes de 200). Mesmo jogo, mesma data e precisão continua sendo DUPLICATE. Teste: 3 linhas de "Resident Evil 5" → 1 jogo, 3 conclusões, e ele aparece em "Mais rejogados".

**Dificuldade (domínio; ADR curta; doc 04):**

- Coluna opcional em `game_completions`: texto curto (até 40 caracteres), nulo por padrão.
- O formulário de conclusão sugere **Fácil · Normal · Difícil · Muito difícil** e aceita outro texto.
- Importação: coluna "Dificuldade" (ou "Difficulty"). Reimportar **completa** a dificuldade vazia, sem sobrescrever (regra do "completar dados" da 14.1).
- Estatísticas → Conclusões: "Por dificuldade" (sem diferenciar maiúsculas e acentos), cada número abre a lista (14.2C).
- A dificuldade segue a visibilidade da conclusão, como a nota.

**Resumo e prévia:** com 300 linhas, a prévia precisa caber na tela. Mostre o total por situação ("280 prontas · 12 sugestões · 8 com problema"), com os problemas no topo e o motivo de cada um. O "Revisar o que entrou" (14.2D) continua sendo o lugar das correções em lote.

**Testes:**
- Vitest do domínio com a fixture `zerados-planilha-real-ficticia.csv` (cerca de 40 linhas no formato acima, com replays, caixas, `feat.`, consoles variados e datas `dd/mm/aa`).
- pgTAP: dificuldade (RLS, limite de tamanho, completar sem sobrescrever) e replays em lotes diferentes.
- Playwright: importar a fixture → nenhuma linha recusada por data, nenhum companheiro "TRUE", replays agrupados.

### 14.3B — Busca precisa (`fix/busca-precisa`)

Casos reais do dono:

1. Buscar **"hollow knight"** mostra **Batman: Arkham Knight** em "Na sua biblioteca". A causa é `search_games` com `word_similarity > 0.45`: a palavra "knight" basta.
   - Regra nova: com 2 ou mais palavras de 3+ letras, **todas** precisam aparecer no título normalizado (como palavra ou começo de palavra). A semelhança só ordena e cobre erros de digitação de uma palavra única.
   - Ordenação: título exato → começa com o termo → todas as palavras → semelhança.
   - Testes pgTAP com "hollow knight", "gta v", "re 4", "the witcher 3", "zelda", erro de digitação ("hollw knight").
2. O IGDB devolve **dois "Hollow Knight Silksong"** (um de 2021, sem plataformas). Nos resultados externos:
   - Títulos iguais depois de normalizar viram **um só** resultado: fica o que tem plataformas, capa e data mais completas; o outro vai para "Edições e extras".
   - Entradas sem plataforma e sem data caem para o fim da lista.
   - Isso também vale para o "Procurar no IGDB" das importações (12.1).

### 14.3C — Biblioteca grande (`perf/biblioteca-grande`)

O amigo do dono tem **1.474 jogos** na Steam. Antes do teste real, meça com dados simulados e corrija o que estiver lento.

- **Cenário de carga (só local/CI):** script de seed que cria um usuário com **1.500 jogos**, 300 conclusões, 50 companheiros e 2.000 sessões, além da Steam simulada respondendo **1.474 apps**.
- **Medir e registrar no relatório** (antes e depois):
  - Biblioteca: primeira tela, rolagem, busca e filtros;
  - Estatísticas: cada visão (dentro dos limites da ADR-043);
  - "Revisar o que entrou" com 1.474 itens;
  - `steam-sync` com 1.474 apps (tempo total, lotes, limite de tempo da Edge Function);
  - "Procurar no IGDB" em lote: a pausa pelo limite de buscas precisa ser **clara** ("312 de 1.474 procurados · continua em 1 min · você pode sair desta tela").
- **Regras:**
  - Nenhuma tela pede mais de 500 linhas de uma vez: paginação ou janela virtual nas listas longas.
  - Nenhuma RPC devolve tudo sem limite.
  - Índices novos só com o plano de execução (`explain`) no relatório.
- **CI:** corrija a falha intermitente da Steam simulada (porta 54398 em uso, backlog do dono). Use porta livre ou espere a anterior liberar.

### 14.3D — Ideias do painel do amigo nas Estatísticas (`feat/estatisticas-anos-consoles`)

A planilha do amigo tem um painel que o dono gostou. O que **já existe** não deve ser refeito: retrospectiva do ano (`YearRecapPage`), "Mais rejogados", "Com quem você mais zerou", "Solo × co-op", "Tipo de conclusão" e "Plataforma".

O que entra:

- **Anos lado a lado:** uma faixa com um cartão por ano que tem conclusões, do mais recente ao mais antigo. Cada cartão mostra:
  - jogos zerados;
  - tempo para zerar somado (rótulo do doc 18);
  - quantos em co-op;
  - quantos 100%.

  O cartão abre a retrospectiva daquele ano. Conclusões com precisão só de ano entram no ano. As sem data ficam num cartão "Sem data".
- **Consoles:** uma grade com um cartão por console usado nas conclusões, com nome, ícone genérico da família (arte própria, **sem logos de marcas**), quantidade e tempo para zerar. Cada número abre a lista.
- **Dificuldade:** o bloco da 14.3A.

### 14.3E — Textos legais finais (`docs/textos-legais`)

O dono criou o e-mail do projeto: **bibliotecadosguardioes@gmail.com**.

- Troque os rascunhos de `/privacidade` e `/termos` por textos simples de projeto pessoal, sem o aviso de rascunho:
  - responsável **Richard Souza**;
  - contato **bibliotecadosguardioes@gmail.com**;
  - idade mínima **16 anos**;
  - dados tratados e para quê;
  - integrações (Steam, IGDB) só a pedido do usuário;
  - exclusão da conta e exportação de dados (que já existem);
  - nada é vendido nem compartilhado para publicidade.
- Linguagem clara, sem juridiquês. Base: doc 05 e o que o app realmente faz.
- Atualize a pendência do roadmap. **Não** mexa na configuração do Google: publicar o app OAuth é tarefa do dono depois desta etapa.

## Backlog (registrar no roadmap, fora desta fase)

- **IsThereAnyDeal:** o cadastro de apps novos está **pausado até o 1º trimestre de 2027**. O app funciona sem a chave (comparação entre lojas e menor preço histórico ficam desligados). Quando reabrir, o dono registra o app e grava `ITAD_API_KEY` (sempre por nome, nunca `--env-file`).
- **Objetivos do ano** (ideia do painel do amigo): metas pessoais declaradas pelo usuário, por exemplo "10 jogos 100% · 5/10". O progresso é calculado a partir das conclusões, sem XP e sem recompensa (ADR-028). Exige ADR e tabela própria.
- **Teste grande do dono:** depois desta fase, importar a Steam do amigo e a planilha real numa conta de teste. O resultado vira uma fase curta de ajustes.

## Ao terminar

1. Escreva `docs/relatorios/FASE-14.3.md` com:
   - a tabela "formato real → resultado" preenchida com o que a fixture gerou;
   - as medições de desempenho (antes e depois);
   - prints (desktop e mobile) da prévia com 40 linhas, da busca "hollow knight", dos anos lado a lado, dos consoles e das páginas legais.
2. Liste as migrations para o `db push` e as Edge Functions a reimplantar, se houver.
3. Atualize os docs 04, 05 (textos legais), 06, 07, 08 (importação), 18 e as ADRs.
4. Marque a Fase 14.3 no roadmap com a data real.
5. Abra o PR e faça o merge.

Depois **pare**.
