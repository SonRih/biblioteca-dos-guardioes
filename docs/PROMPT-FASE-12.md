# Fase 12 — Importação e integrações

A Fase 11.1 foi revisada e **aprovada**. Você está autorizado a executar a **Fase 12** do `docs/13-ROADMAP.md`, e somente ela. A fase segue:
- o **doc 17 §0**: uso pessoal primeiro;
- o **doc 08**: integrações;
- o **doc 04 §12**: modelo já planejado;
- as **ADRs 004, 011, 016 e 017**.

O dono não vai acompanhar em tempo real. Trabalhe de forma autônoma até o fim.

## Objetivo do dono

Parar de digitar a biblioteca à mão e saber **em que loja tem cada jogo** e **quanto tempo jogou em cada uma**. O PC é o foco: Steam, GOG e Epic. Também há PS5 e, às vezes, Xbox Series.

- A **Steam** entra pela **Steam Web API oficial**.
- **GOG, Epic e o resto** entram pelo **Playnite**, que já junta todas as lojas.
- O dono também tem uma **planilha antiga de jogos zerados** e quer trazê-la.

## Autorização e economia de uso

São as mesmas regras das fases anteriores:
- Diante de uma dúvida técnica, escolha a opção mais segura e alinhada às ADRs, registre-a e siga, sem o diálogo de perguntas.
- Faça edições pontuais, com commit e push a cada parte estável.
- **Migrations:** carimbo **maior que** `20261105090000`, com grants explícitos para todos os papéis, inclusive `service_role` (ADR-038, emenda 9.2). O dono faz o `db push`.
- **Segredos novos** (ex.: `STEAM_WEB_API_KEY`) só em Edge Functions. Liste no relatório o que o dono precisa configurar. **Nunca** os crie você mesmo, nunca os coloque no repositório e nunca os imprima.
- Nada contra a nuvem.

## Regras que não mudam (doc 08)

- **Integrações sugerem.** Nunca alteram status, conclusões, notas ou avaliações, e **nunca geram XP**.
  - Medalhas podem considerar dados importados, com `evidence`.
- **Jogo importado entra com o status que o dono escolher** na tela de importação (padrão: "Na fila").
  - "Concluído" no Playnite ou na Steam vira, no máximo, uma **sugestão** ("O Playnite marca X como concluído — registrar uma conclusão?").
- **Sem jogo duplicado:**
  - o mesmo jogo em duas lojas é **um** `user_game` com duas plataformas/lojas;
  - o vínculo vem pela ref externa exata (ex.: Steam appid → IGDB `external_games`);
  - título normalizado + ano é só **sugestão** (ADR-011).
- **Tempo por fonte** (ADR-016): snapshots por fonte; o total soma as fontes com o detalhamento abaixo.
  - O Playnite é **agregador**: fica fora do total quando houver a fonte específica (ex.: Steam).
  - O "tempo real" das sessões continua separado (Fase 11).
- **Importação idempotente:** reimportar o mesmo arquivo ou sincronizar de novo não duplica nada e só atualiza snapshots e staging.
- **Arquivos enviados são dados não confiáveis:** Zod, limites de tamanho e de linhas, texto puro e testes com arquivo malformado.
- **Desconectar** apaga credenciais e conta e mantém os dados pessoais e o `origin`.

## Etapas (uma branch e um PR por etapa; merge squash só com CI verde)

### 12A — Prateleira maior na landing (`fix/landing-prateleira`)

Correção pedida na revisão da 11.1: a prateleira de caixas de jogos ficou **pequena e simples** em relação ao espaço.

Mantendo as regras da 11.1B (arte própria, sem capas, títulos ou marcas reais):
- caixas **maiores e mais altas**, ocupando bem a coluna direita do herói no desktop;
- um pouco de profundidade (lombada visível, sombra e reflexo);
- brilho âmbar mais presente sob a prateleira;
- mais variedade de capas abstratas.

No mobile, a ilustração fica abaixo do texto e proporcional. Inclua o print antes e depois.

### 12B — Fundação das integrações (`feat/integracoes-fundacao`)

Registre a **ADR-061**: fluxo de importação, staging, matching e sugestões, a partir da ADR-017.

**Tabelas do doc 04 §12:**
- `integration_accounts`
- `integration_credentials`, sem grants ao cliente
- `external_library_entries`
- `import_suggestions`
- `playtime_snapshots.integration_account_id`

Defina `source` como enum: `STEAM`, `PLAYNITE`, `CSV`. GOG e Epic chegam como **loja de origem** dentro das entradas do Playnite.

**RLS e RPCs** só do próprio usuário, e tudo no `personal_data_registry` (export e exclusão).

**Matching em servidor:**
- ref externa exata vira vínculo;
- título + ano vira sugestão;
- sem par, a entrada fica "não encontrado", com opção de criar como jogo manual ou buscar no IGDB.

**Tela "Importar e conectar"** em Configurações, com atalho na Biblioteca:
- contas conectadas, com última sincronização e erro;
- resumo de cada importação: "312 jogos · 260 já ligados ao catálogo · 30 sugestões · 22 sem par";
- revisão em lote: aceitar tudo que tem vínculo exato, revisar as sugestões uma a uma e escolher o status inicial;
- desfazer a última importação, só para o que ela criou e o dono ainda não mexeu, ou explicar por que não dá.

**Biblioteca:**
- o jogo mostra os selos das **lojas onde está** (Steam, GOG, Epic, PlayStation…), alimentando o "Tenho esse jogo?" e o filtro por loja da Fase 11;
- a página do jogo mostra o tempo **por fonte** com o detalhamento (Steam 40 h · Playnite/Epic 10 h).

### 12C — Playnite (`feat/import-playnite`)

**Formato de exportação:**
- pesquise o formato mais simples e estável que o Playnite oferece hoje: recurso nativo ou extensão conhecida de exportação para CSV/JSON;
- escolha um, registre na ADR e escreva no doc 08 o **passo a passo para o dono** exportar, com nomes de menu;
- se precisar de extensão, diga qual e de onde instalar, só de fonte oficial (o site/addons do Playnite);
- **não** leia os arquivos internos do banco do Playnite.

**Campos:**
- nome;
- loja/biblioteca de origem (Steam, Epic, GOG, Xbox, Ubisoft, EA, "manual/outro"…);
- plataforma;
- ids externos (ex.: Steam appid);
- tempo jogado;
- última vez jogado;
- status de conclusão do Playnite (só para gerar **sugestão**);
- favorito (sugestão).

**Processamento:**
- **Envio do arquivo:** o arquivo **não** vai para o Storage. Ele é lido no navegador, validado com Zod, enviado em lotes por RPC/Edge Function e descartado. Limite de tamanho e de quantidade documentados.
- **Lojas:** cada loja vira **plataforma/loja do jogo**. GOG e Epic passam a existir na biblioteca por aqui.
- **Fixtures:** monte uma exportação de exemplo **fictícia** com dezenas de jogos, misturando Steam, Epic, GOG e manuais, um jogo em duas lojas e linhas malformadas. **Não** use a biblioteca real do dono.

### 12D — Planilha de zerados (`feat/import-zerados-csv`)

**Importação CSV** (ou colar do Google Sheets) da planilha de zerados do dono:
- **Mapeamento de colunas na tela:** jogo, data (completa, mês/ano ou só ano), plataforma, modo, nota, observação.
- **Pré-visualização linha a linha:** jogo encontrado, ou sugestão, ou "não encontrado"; data interpretada com a precisão certa.
- **Gravação:** as conclusões são criadas **só depois da confirmação do dono**, com `origin = IMPORT` e **sem XP**.
  - Quando o jogo ainda não está na biblioteca, ele entra junto, com status Concluído **declarado pelo dono nesta tela**.
- **Repetição:**
  - reimportar não duplica conclusões: a mesma linha, com o mesmo jogo, data e tipo, é reconhecida;
  - a mesma conclusão que já existe à mão aparece como "já registrada".
- **Fixture fictícia** para os testes.

### 12E — Steam (`feat/steam-sync`)

**Conectar:**
- o dono informa o **SteamID64 ou a URL do perfil**; a URL personalizada é resolvida pela API (`ResolveVanityURL`);
- não há login por senha;
- explique na tela que os "detalhes de jogos" do perfil precisam estar **públicos** e mostre um erro claro quando não estiverem.

**Edge Function `steam-sync`:**
- usa `IPlayerService/GetOwnedGames` (com nomes de apps e tempo total) e `GetRecentlyPlayedGames`;
- a chave fica no segredo `STEAM_WEB_API_KEY`;
- tem limite por usuário e backoff;
- grava em `external_library_entries` e em `playtime_snapshots` (fonte STEAM, um por dia);
- matching por appid via IGDB `external_games`;
- tudo passa pela mesma revisão da 12B.

**Sincronização:**
- botão **"Sincronizar agora"** e a data da última sincronização;
- sincronização automática diária é **opcional** e fica registrada como futura, a não ser que seja trivial e segura com o `pg_cron` existente.

**Saúde das conexões:** a Steam aparece como disponível, sem credencial ou instável.

**Testes sem rede:**
- respostas gravadas ou simuladas da Steam;
- nenhuma chamada real no CI.

**Termos:** confira os termos da Steam Web API, registre o que eles exigem (atribuição e limites) e cumpra.

## Testes

**pgTAP:**
- RLS e grants de todas as tabelas novas: dono, outro usuário, anônimo e `service_role` explícito;
- `integration_credentials` sem acesso do cliente;
- idempotência da reimportação;
- jogo em duas lojas vira um `user_game`;
- importação sem XP e sem mudar status;
- desconectar mantém os dados;
- export e exclusão incluem os dados novos;
- snapshot `002`.

**Vitest:**
- parsers do Playnite e do CSV, com linhas malformadas, datas parciais e lojas desconhecidas;
- telas de revisão;
- selos de loja;
- tempo por fonte com o agregador excluído.

**Playwright:**
- importar a exportação fictícia do Playnite, revisar, aceitar e ver os selos e o "Tenho esse jogo?" mostrando GOG/Epic;
- importar o CSV fictício de zerados e ver os Zerados atualizados sem XP;
- conectar a Steam simulada, sincronizar e ver o tempo da Steam na página do jogo.

## Ao terminar cada etapa

Resumo curto: link do PR, o que entrou e status do CI.

## Ao terminar a fase

1. Escreva `docs/relatorios/FASE-12.md`, com prints (desktop e mobile) da tela de importação, da revisão, dos selos de loja, do tempo por fonte e da conexão Steam.
2. Inclua uma seção **"O que o dono precisa fazer"**, em linguagem simples:
   - criar a chave em `steamcommunity.com/dev/apikey`, com o domínio do site;
   - `secrets set` da chave;
   - `db push` das migrations, com os nomes;
   - deploy das Edge Functions novas, com o comando;
   - deixar públicos os detalhes de jogos do perfil Steam;
   - exportar do Playnite (passo a passo).
3. Atualize o doc 08 e o doc 04 §12 com o que foi construído.
4. Marque a Fase 12 no roadmap com a data real.
5. Abra o PR e faça o merge.

Depois **pare**.
