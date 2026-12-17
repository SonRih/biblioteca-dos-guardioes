# Fase 14 — Valor da biblioteca

Pré-requisito: Fase 13 aprovada e com merge. Você está autorizado a executar a **Fase 14** do `docs/13-ROADMAP.md`, e somente ela.

## Leitura obrigatória

- **doc 17 §0 e §0.1**;
- **doc 18**: estatísticas derivadas e reconstruíveis;
- **ADR-016**: tempo por fonte;
- **ADR-034, ADR-048 e ADR-053**: wishlist e compras;
- **ADR-064**: Steam.

O dono não vai acompanhar em tempo real. Trabalhe de forma autônoma até o fim.

## Objetivo do dono

O dono quer, **dentro do app**, o que hoje vê no SteamDB:
- **quanto a biblioteca vale** hoje e pelos menores preços;
- **quanto ele pagou**;
- **preço médio** e **custo por hora**: de todos os jogos, só dos pagos e só dos jogados;
- **horas por loja**, separando pagos, grátis, demos e outros produtos;
- **tabela de "valeu a pena?"** por jogo.

Tudo isso **por plataforma/loja** (Steam, Epic, GOG…) e no total.

Na **wishlist**, ele quer o **preço atual e o menor preço histórico automáticos**, porque compra quase sempre em promoção. Na **página do jogo**, quer **desenvolvedora, publicadora e onde o jogo roda** (Windows/Mac/Linux, PlayStation, Xbox, Nintendo).

## Fontes de dados (decididas; registre na próxima ADR livre — a ADR-067 já é das plataformas personalizadas)

**1. O SteamDB não é fonte**
- não tem API e **proíbe raspagem** (FAQ deles);
- o próprio SteamDB orienta buscar os dados direto na Steam;
- **não** acesse o SteamDB de jeito nenhum, nem para testes.

**2. Preço atual na Steam: `store.steampowered.com/api/appdetails`**

Parâmetros: `appids={id}&cc=br&filters=price_overview,basic,platforms`.

Dá o preço em BRL (inicial, final e desconto), o tipo (`game`, `demo`, `dlc`, `music`…), se é grátis, os sistemas suportados, a desenvolvedora e a publicadora.

Cuidados:
- é **público e sem chave, mas não documentado oficialmente**;
- **uma app por requisição**;
- trate como fonte instável: cache, fila, limite conservador (ex.: no máximo ~1 requisição/s, com espera em 429) e falha calma;
- registre o risco na ADR.

**3. Menor preço histórico entre lojas: IsThereAnyDeal API oficial** (`docs.isthereanydeal.com`)

Fluxo:
- consulta pelo **appid da Steam** ou pelo título, que devolve o UUID do jogo no ITAD;
- depois, **"historically lowest prices"** e **"price overview"** com `country=BR`, que dão o preço atual mais baixo, a loja e o histórico.

Detalhes:
- chave gratuita, obtida registrando o app no ITAD, em segredo **`ITAD_API_KEY`**, só em Edge Function;
- limite padrão de ~1000 requisições a cada 5 min; cache obrigatório e respeito ao `Retry-After`;
- leia os termos do ITAD, cumpra e registre: atribuição "Preços: IsThereAnyDeal", sem afiliados e sem prejudicar o serviço;
- **nenhum link de afiliado** no app: só o link oficial da loja ou da página do ITAD.

**4. Perfil Steam (oficial, com a chave que já existe)**
- `IPlayerService/GetSteamLevel`: nível;
- `ISteamUser/GetPlayerSummaries`: `timecreated`, para a idade da conta;
- mostre "Steam · nível 10 · conta com 10 anos" no painel;
- só leitura, sem guardar avatar de terceiros.

**5. IGDB**, como complemento quando a Steam não tiver o jogo:
- `involved_companies` (desenvolvedora e publicadora);
- plataformas do jogo.

O catálogo é global, então guarde no catálogo e não por usuário.

## Etapas (uma branch e um PR por etapa; merge squash só com CI verde)

### 14A — Preços e dados de loja no catálogo (`feat/precos-fundacao`)

**Tabelas** (doc 04; ADR de preços):
- `price_observations` **global**, por jogo do catálogo, loja, país e moeda, com valor atual, valor cheio, desconto, `observed_at` e fonte;
- `price_lows` com o menor histórico (valor, loja e data, quando a fonte informar).

Ambas são **globais**: dado de loja, não dado pessoal. Leitura para `authenticated`; escrita só pela `service_role`.

**Edge Function `prices-refresh`:**
- atualiza sob demanda os jogos **da biblioteca e da wishlist de quem pede**, no máximo 1x por dia por jogo;
- fila, cota por usuário e retomada;
- sem rede no CI: respostas simuladas da Steam e do ITAD.

**Catálogo:**
- `app_type` (jogo, demo, DLC, programa, trilha), quando a Steam informar;
- desenvolvedora e publicadora;
- sistemas suportados (Windows, Mac, Linux);
- plataformas de console (do IGDB).

Preencha esses dados ao importar e ao atualizar.

**Demos e programas:** o dono não importou as demos (ex.: Dead as Disco Demo, 13 h). A partir de agora:
- demos e programas da Steam podem ser importados **marcados** ("Demo", "Programa");
- o tempo entra nas estatísticas **em linha separada** ("Em demos: 14 h"), fora do valor da biblioteca e do custo por hora;
- a revisão da importação oferece "Importar como demo" para essas entradas.

### 14B — Painel "Valor da biblioteca" (`feat/valor-biblioteca`)

Nova aba em **Estatísticas**, com filtro por loja/plataforma e "Todas":

**Números principais:**
- jogos, jogados e "% jogados";
- **horas**, separadas em pagos, grátis, demos e outros;
- **"Vale hoje"**: soma dos preços atuais;
- **"Pelo menor preço"**: soma dos menores históricos;
- **"Você pagou"**: soma de `game_purchases`, com a cobertura ("preço informado em 40 de 137 jogos");
- **preço médio**;
- **custo por hora** em três leituras: todos, só pagos e só jogados.

**Regra do custo por jogo**, nesta ordem:
1. o **preço que você pagou**, quando informado;
2. senão, o **menor preço histórico**, rotulado "estimado";
3. senão, o preço atual, rotulado "estimado".

Exemplo do dono: The Crew Motorfest aparece a R$ 259 no SteamDB, mas ele pagou ~R$ 22–29. Por isso o "você pagou" sempre vence, e falta um jeito rápido de informar.

**Informar preços em lote:**
- uma tela **"Quanto paguei?"** com a lista de jogos sem preço;
- edição rápida em linha;
- atalhos "grátis/presente".

**Tabela "Valeu a pena?":**
- colunas: jogo (clicável), loja, preço (pago ou estimado), horas, R$/h e nota;
- ordenável;
- grátis e demos sinalizados;
- abaixo de 1 h, mostra "pouco tempo jogado" (regra que já existe).

**Doc 18:** registre as regras numeradas novas. Nada de recalcular no cliente: RPC própria, reconstruível.

**Perfil (pedido do dono em 17/12):** o bloco "Estatísticas de 2026" do perfil (próprio e público) mostra horas só das sessões. Ele passa a usar a mesma leitura da aba Tempo (13D): no ano, "Tempo registrado" mais o **total por jogo** dos jogos jogados no ano, com o rótulo "total acumulado"; em "toda a vida", o total consolidado de todas as fontes. Isso vale com as mesmas regras do doc 18 e só para os jogos visíveis ao leitor.

### 14C — Wishlist com preços automáticos (`feat/wishlist-precos`)

Para cada item, mostre **automaticamente**:
- preço atual na Steam (BRL);
- **menor preço atual entre lojas** e a loja (ITAD);
- **menor preço histórico**, com a loja e a data.

Os campos manuais continuam disponíveis para sobrescrever.

**Faixa de preço:** o selo **"Na sua faixa!"** passa a usar o melhor preço atual automático. A lista ganha a ordenação "mais perto da faixa" e o filtro "em promoção".

**Atualização:**
- ao abrir a wishlist, no máximo 1x/dia por jogo, mais o botão "Atualizar preços";
- alerta por e-mail ou push **não** é desta fase; registre no backlog.

**Links:** só a página oficial da loja e a do ITAD, **sem afiliados**. Mostre a atribuição "Preços: IsThereAnyDeal · Steam".

### 14D — Página do jogo mais rica (`feat/jogo-detalhes`)

- **Desenvolvedora e publicadora.**
- **Onde roda:** Windows/Mac/Linux, mais PlayStation, Xbox e Nintendo, do catálogo.
- **Onde você tem:** os selos de loja que já existem, separados de "onde roda".
- Preço atual e menor histórico, com link oficial.
- Tipo (demo, programa), quando for o caso.

### 14E — Relatório (`docs/relatorio-fase-14`)

**`docs/relatorios/FASE-14.md`**, com:
- prints em desktop e mobile: painel com filtro por loja, tabela, "Quanto paguei?", wishlist com preços e página do jogo;
- migrations para o `db push`;
- Edge Functions para deploy;
- a seção **"O que o dono precisa fazer"**:
  - criar a conta e registrar o app no IsThereAnyDeal para pegar a chave;
  - `secrets set ITAD_API_KEY=...` com o nome explícito, **sem** `--env-file`;
  - deploy das funções;
  - ligar **"Require current password when updating"** em Authentication → Email, se ainda não estiver ligado (pendente da Fase 13);
  - `db push`.

Atualize o doc 08 (fontes de preço) e o doc 04. Marque a Fase 14 no roadmap com a data real, abra o PR e faça o merge.

Depois **pare**.

## Testes (resumo)

- **pgTAP:** grants e RLS das tabelas globais de preço (o cliente só lê; só a `service_role` escreve); RPCs do painel; regra do custo (pago > histórico > atual); demos fora do valor; isolamento entre usuários.
- **Integração:** `prices-refresh` com Steam e ITAD simulados, cobrindo cache de 1 dia, 429 com `Retry-After`, jogo sem preço e moeda BRL.
- **Vitest e Playwright:** painel, filtro por loja, "Quanto paguei?", wishlist com preços automáticos e o selo "Na sua faixa!", página do jogo.
