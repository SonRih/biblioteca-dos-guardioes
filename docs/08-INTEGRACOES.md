# 08 — Integrações

> ADRs: 004, 011, 016, 017, 034.

## Princípio

Integrações são fontes externas. O modelo interno é soberano. Integrações **sugerem**; o usuário decide.

## Manual

Funciona sem nenhuma integração, com as mesmas capacidades.

## Posse dos dados

| Dono | Dados |
|---|---|
| Usuário | biblioteca, status e histórico, sessões, conclusões, participantes, notas, avaliação, capturas, momentos, wishlist, coleções, visibilidade, preferências de inclusão de tempo |
| Catálogo | metadados, gêneros, plataformas, capas, refs externas, relações entre jogos |
| Integração | conta conectada, credenciais (Vault), staging da biblioteca externa, snapshots de tempo da fonte, conquistas do jogo vindas da fonte, sugestões, observações de preço |

## Fluxo

```text
Adaptador (Edge Function)
 → external_library_entries (staging)
 → matching (ref externa exata = vínculo; título = sugestão)
 → import_suggestions
 → aceite do usuário (individual ou em lote)
 → user_games / conclusões / etc. com origin = IMPORT ou SUGGESTION_ACCEPTED
```

Sem confirmação, a integração grava apenas **dados da fonte**: snapshots de tempo e conquistas do jogo.

Exemplos de sugestão: "A Steam indica que você desbloqueou a conquista final — marcar como concluído?"; "Encontramos 120 jogos novos — importar como Backlog?".

## Regras

- Nunca alterar status, conclusões, notas ou avaliações.
- Nunca inferir status por horas ou atividade recente.
- Importação nunca gera XP; medalhas podem considerar dados importados.
- Capturas nunca são importadas.
- Desconectar: credenciais apagadas, conta `DISCONNECTED`; dados pessoais intactos; staging removido ou mantido por escolha do usuário; `origin` preservado.

## IGDB

Busca e enriquecimento (Fase 4.5, ADR-041): capa, banner, plataformas, gêneros e lançamento com precisão. Cria itens de catálogo **sob demanda**. Não é requisito para abrir a biblioteca. Chaves de API apenas em Edge Functions.

| Peça | Onde |
|---|---|
| Porta `GameMetadataSource`, matching e casos de uso | `supabase/functions/_shared/catalog/` |
| Adaptador (token, limite, Zod, mapeamento) | `supabase/functions/_shared/igdb/` |
| Edge Functions | `catalog-search` (busca), `catalog-import` (importa um jogo), `connections-health` |
| App | porta `CatalogPort` + `src/infrastructure/supabase/catalog-adapter.ts` |

- **Busca:** grupos "Na sua biblioteca", "Catálogo" e "Do IGDB". Edições, DLCs e ports ficam recolhidos sob o jogo; remake e remaster são jogos próprios, com a referência ao original.
- **Importação:** só quando o usuário escolhe; idempotente pela referência (`UNIQUE(source, external_id)`). Liga remake, remaster, versão e edição ao que já está no catálogo. Não mexe na biblioteca.
- **Sugestão de vínculo:** para jogos manuais, só título normalizado idêntico; o ano desempata (RE4 2005 × 2023). O usuário confere capa, gêneros e ano lado a lado e confirma; a fusão é a de sempre (`merge_game`, reversível).
- **Falhas:** sem credencial, fora do ar ou no limite → a função responde `unavailable` e a UI explica com calma; catálogo e manual seguem. A Saúde das conexões mostra disponível / sem credencial / instável.
- **Atribuição:** "Dados de jogos: IGDB.com" nos resultados, na página do jogo e nas Configurações (termos do IGDB; uso comercial exigiria acordo).
- **Testes sem rede:** respostas reais gravadas (`scripts/record-igdb-fixtures.mjs`) e um IGDB simulado (`supabase/functions/tests/fake-igdb.ts`) para integração e E2E.
- **Demo:** `pnpm link:demo-igdb` (só local) vincula os jogos do seed ao IGDB com confirmação.

## Importar e conectar (Fase 12, ADR-061)

Tela em **Configurações → Importar e conectar** (atalho na Biblioteca). Regras:

- **Fontes só sugerem.** Importar cria jogos com o status que o dono escolhe na tela (Na fila, Jogando, Em pausa, Abandonado; nunca Concluído), privados, com `origin = IMPORT`, sem XP. "Concluído" e favorito da fonte viram sugestões que o dono aceita ou dispensa.
- **Sem duplicar.** Ref externa exata (Steam appid, GOG) liga ao catálogo; título + ano é só sugestão ("É esse jogo"); sem par pode virar jogo manual ou ser ignorado. O mesmo jogo em duas lojas é um jogo com duas plataformas.
- **Reimportar é seguro:** atualiza tempo e não duplica.
- **Resumo** ("312 jogos · 260 já ligados ao catálogo · 30 sugestões · 22 sem par"), revisão por abas e **desfazer a última importação** (só o que o dono ainda não mexeu; vai para a lixeira por 30 dias).
- **Tempo por fonte:** cada fonte tem seu tempo; o Playnite agrega as lojas e fica fora do total quando existe fonte específica. A página do jogo mostra o detalhe por loja ("Playnite · Steam 10 h · Epic 1 h"). O tempo real das sessões continua separado.
- **Desconectar** apaga credenciais; jogos, tempos, conclusões e `origin` permanecem.

### Playnite (ADR-062)

Exportação: o **script do próprio Playnite** (menu principal → Extensões → *Interactive SDK PowerShell*), que usa só a API oficial (`$PlayniteApi.Database.Games`); nunca lemos os arquivos internos do Playnite. O script (mostrado na própria tela) gera `playnite-biblioteca.json` na Área de Trabalho com: id, nome, loja (plugin e fonte), id do jogo na loja (Steam appid), plataformas, tempo jogado (segundos), última atividade, status de conclusão (só sugestão), favorito (só sugestão) e ano.

**Passo a passo para o dono:** 1) abrir o Playnite no modo Desktop; 2) Menu → Extensões → Interactive SDK PowerShell; 3) colar o script da tela e dar Enter; 4) escolher `playnite-biblioteca.json` em *Importar e conectar*; 5) enviar, revisar e importar.

Limites: arquivo até 8 MB e 20 000 jogos; enviado em lotes de 200 (o servidor aceita até 500 por chamada). O arquivo é lido no navegador, validado (Zod; linhas inválidas são ignoradas e listadas) e **descartado** (não vai ao Storage). Cada loja do Playnite vira uma plataforma do jogo (Steam, Epic, GOG, Xbox, Ubisoft Connect, EA app, Battle.net, itch.io, Amazon Games, Humble; as demais viram "Outra loja").

### Planilha de zerados em CSV (ADR-063)

Em **Importar e conectar → Planilha de zerados**: escolha o CSV (vírgula, ponto e vírgula ou tab) ou cole as linhas com o cabeçalho. O app sugere a coluna de cada informação (jogo, data, plataforma, modo, nota, observação) e você pode trocar. Só o jogo é obrigatório.

- **Datas** aceitas: `15/03/2023`, `2023-03-15`, `05/2022`, `mai/2022`, `maio de 2022`, `2022`; vazio = sem data. A precisão é preservada (dia, mês ou ano) e nada é inventado. Data impossível ou futura, nota fora de 1 a 10 e linha sem nome ficam de fora e são listadas.
- **Prévia linha a linha** (nada é gravado antes da confirmação): *Na sua biblioteca* (mesmo título normalizado), *Sugestão do catálogo* (você marca "é esse jogo"), *Não encontrado* (você escolhe adicionar como **Concluído**, declarado na tela) e *Já registrada* (mesmo jogo, data, precisão e tipo; não repete, inclusive conclusões manuais).
- Conclusões entram com `origin = IMPORT`, tipo principal, visíveis só como o jogo (privado, para jogos novos); **sem XP, sem feed, sem medalhas**. Jogo que você já tinha mantém o status.
- Reimportar a mesma planilha não duplica. Limites: 2 MB e 5 000 linhas; lotes de 200 (servidor: 500). **Desfazer a última importação** leva os jogos e conclusões criados, se você não mexeu neles.

### Planilha de zerados completa (Fase 14.1A, ADR-070)

- **Colunas novas** (reconhecidas pelo cabeçalho): **Tempo para zerar** (`6h20`, `6:20`, `10h00m`, `30h`, `8,5`), **Tipo** (`100%` → completo, história, extras, desafio) e **Com quem** (nomes por vírgula, "e" ou `+`; viram participantes por nome). **Nota** aceita `7,5`. Há uma planilha de exemplo para baixar na tela.
- **A prévia diz o que vai acontecer:** jogo que já está na biblioteca e não está Concluído ganha **"Marcar como Concluído"** (marcado por padrão; aviso se estiver Abandonado ou Em pausa); a nota vai para "Sua avaliação" só se estiver vazia.
- **Reimportar completa:** conclusão já registrada vira "Já registrada — completar dados" e só recebe o que está **vazio**; nunca sobrescreve o que você editou; repetir não muda mais nada.
- **Não encontrados:** a prévia já procura no IGDB; cada linha tem "Buscar no IGDB" e "Criar como jogo manual" fica por último.

### Planilhas reais (Fase 14.3A, ADR-075)

Feita para a exportação do Google Planilhas de quem anota à mão há anos (uma linha por zeramento, replays repetem o jogo):

- **Datas** `dd/mm/aa` e `mm/aa`: até o ano atual vira 20aa, depois 19aa. Datas futuras continuam recusadas.
- **Caixas de seleção** (`TRUE/FALSE`, `VERDADEIRO/FALSO`, sim/não, x, ✓): a coluna é reconhecida pelo conteúdo e nunca vira "Com quem", "Tipo", "Dificuldade" ou "Observação". "Foi 100%? (caixa)" marca o tipo 100%; "Foi co-op? (caixa)" sugere co-op online (editável na prévia).
- **`[feat. Ana, Beto]`**, `(feat. Ana e Beto)` ou `ft. Ana` no tipo ou na observação viram companheiros; o trecho sai do tipo.
- **Tipo sem falsos 100%:** "Complete o Modo Carreira" e "Termine o modo história" são História; 100% só com "100%", "completo", platina/🏆 ou a caixa; `[+ …]` ou "extras" são História + extras.
- **Console específico** (`PS2`, `X360`, `DSi` → DS, `Series X`, `Switch 2`…). Sem par (`GBA`, `Arcade`), a prévia oferece criar a plataforma personalizada com esse nome ou deixar "Outra".
- **Título** sem emoji ou símbolo nas pontas (🔁, ✓, ★); o original aparece na prévia.
- **Ano de lançamento** ("Lanç.", "Lançamento", "Release") ajuda a achar o jogo certo; "Ano de lançamento" nunca vira data.
- **Dificuldade** ("Dificuldade", "Difficulty") vai para a conclusão; reimportar completa a vazia sem sobrescrever.
- **Outras colunas** (Publisher, Review…) podem ir para a observação ("Publisher: Creepy Jar"), se você marcar.
- **Replays:** o mesmo jogo em várias linhas vira um jogo com várias conclusões, mesmo em lotes diferentes; decidir o jogo de uma linha vale para as outras; o IGDB é consultado uma vez por jogo. Mesma data e precisão é "repetida na planilha" e fica de fora.
- **Prévia de 300 linhas:** resumo por situação ("280 prontas · 12 sugestões para conferir · 8 com problema"), problemas no topo com o motivo, filtros, "Confirmar as N sugestões do catálogo" e 100 linhas por vez. Correções em lote continuam em "Revisar o que entrou".

### Procurar no IGDB os jogos sem par (Fase 12.1, ADR-065)

Na revisão, o botão **"Procurar no IGDB os N jogos sem par"** (com progresso "120 de 290…" e "Pausar") traz do IGDB os jogos **da biblioteca do dono**, em lotes, a pedido dele. A regra "sem importar o IGDB em massa" (ADR-041) continua valendo para a busca; aqui é "sob demanda" em lote, só para o que o dono pediu.

- **Com appid da Steam ou id do GOG** (entradas da Steam e do Playnite): o IGDB `external_games` resolve o jogo, que é importado para o catálogo pelo mesmo caminho do `catalog-import` (capa, gêneros, plataformas, ano, relações; idempotente) e ligado por referência exata. Vai para **Já ligados**. O id da Epic do Playnite não casa com o do IGDB e não é usado como vínculo exato.
- **Sem id de loja** (Epic, Ubisoft, EA, manuais do Playnite): busca por título normalizado, priorizando ano e PC. O melhor resultado vira **sugestão**, lado a lado (a fonte não traz capa: usamos a capa gerada do título; do IGDB, a capa, o título e o ano). O jogo só entra no catálogo quando o dono aceita.
- **Aceite:** "É este", "Não é" ou "Buscar outro" (busca à mão), um a um; ou **"Aceitar as sugestões de alta confiança"** (título normalizado idêntico e ano igual), com a contagem mostrada antes de confirmar. Aceitar liga a entrada; importar para a biblioteca continua sendo o passo seguinte, com o status que o dono escolhe.
- **Sem par** continua com "Buscar no IGDB" à mão ou "Criar como jogo manual".
- **Planilha de zerados:** linhas "não encontradas" ganham "Procurar no IGDB"; escolher uma sugestão importa o jogo e a linha entra como Concluído declarado pelo dono.
- **Jogos já criados à mão** (Importar e conectar → "Jogos criados à mão"): "Procurar no IGDB" sugere o vínculo; "É este" usa a fusão existente (reversível, sem duplicar).
- **Robustez:** Edge Function `import-link` (lotes de 15, um de cada vez, o IGDB aceita ~4 requisições/s); 100 chamadas por usuário a cada 10 min; se a página fechar ou o IGDB cair, o que já foi resolvido fica salvo e é só continuar. Mensagem calma: "O IGDB não respondeu agora… tente de novo em alguns minutos."
- **Sempre sugestão:** nada aqui muda status, conclusões, notas ou XP.

### Steam (ADR-064)

Em **Importar e conectar → Steam**: informe o SteamID64, o link do perfil ou o nome personalizado. Não há login com senha da Steam. A Edge Function `steam-sync` (JWT obrigatório) usa a **Steam Web API oficial** com a chave `STEAM_WEB_API_KEY`, que existe só nos secrets das funções.

- **Perfil público:** a Steam só devolve os jogos se os "Detalhes de jogos" do perfil estiverem públicos. Se estiverem privados, a tela explica o caminho (Perfil → Editar perfil → Configurações de privacidade). Pode voltar a privado depois de sincronizar.
- **O que é lido:** `ResolveVanityURL` (nome → SteamID64) e `GetOwnedGames` (com nome e jogos gratuitos jogados): appid, nome, minutos jogados e última vez jogada. O tempo vira o snapshot `STEAM` (um por jogo e por dia).
- **Matching:** o appid é consultado em `external_games` do IGDB (fonte Steam) e ligado, por referência exata, a jogos que **já estão no catálogo**; o resto fica como sugestão ou "sem par". Para trazer do IGDB os jogos que faltam, o dono usa "Procurar no IGDB" na revisão (ADR-065). Sem IGDB, a revisão continua funcionando.
- **Revisão:** a mesma da 12B (status escolhido, desfazer, sugestões). A Steam nunca altera status, conclusões, notas ou XP.
- **Limites e backoff:** 6 leituras por usuário a cada 10 minutos; uma nova tentativa em 429/5xx com espera curta; depois erro claro. Saúde das conexões mostra Steam *Funcionando*, *Sem credencial* ou *Instável*.
- **Sincronização diária automática:** fica para depois (a leitura é a pedido do dono, "Sincronizar agora"; o termo da Steam exige que os dados sejam lidos "a pedido do usuário").
- **Termos da Steam Web API** (lidos em 2026-12-16; a página diz "última atualização julho de 2010", confirmar no formulário da chave): limite de 100 000 chamadas por dia para a chave; a chave é pessoal, confidencial e não pode ser compartilhada nem ir ao cliente; os dados são para uso pessoal do usuário final, lidos a pedido dele; é preciso informar o usuário sobre o que se guarda (política de privacidade atualizada) e tratar os dados conforme ela; não sugerir afiliação com a Valve (a tela diz que não há); sem exigência de atribuição visual no texto dos termos, e o documento de "Network Branding Requirements" que ele cita não estava na página. Descadastrar: "Desconectar" apaga as credenciais (a Steam não tem credencial) e, marcando a opção, os jogos ainda não importados.

### Importação guiada (Fase 13E)

- **Assistente de 5 passos** na tela Importar: escolher a fonte → conectar/enviar → procurando → revisar só o que precisa → pronto. Sem fontes, mostra cartões (Steam, Playnite, planilha, "jogos de fora"); com fontes, o modo detalhado continua disponível ("Mostrar todas as opções de uma vez").
- **Onboarding, passo 4:** Steam em um clique (conectar, procurar no IGDB, "Entrar todos como 'Na fila'?"). Aceita antes as sugestões de alta confiança (título idêntico e ano igual); o resto continua na revisão. É o mesmo caminho da tela Importar: a Steam só sugere, nada vira concluído e nada gera XP.
- **Página `/ajuda/importar`** ("Como importar sua biblioteca") com capturas do próprio app (`public/ajuda/`, geradas por `E2E_AJUDA=1 pnpm exec playwright test ajuda-capturas --project=desktop`), ligada ao onboarding, à tela Importar e à ajuda; "?" contextual (`HelpTip`) nos pontos de dúvida.

### Vincular um jogo manual ao catálogo e ao IGDB (Fase 14.1B)

- Na página de um jogo cadastrado à mão, **Vincular ao catálogo** usa o mesmo motor de "Adicionar jogo": grupos "Na sua biblioteca", "Catálogo" e "Do IGDB" (com edições e extras). O campo abre **preenchido com o título** e já mostra resultados.
- **Busca ampla** (`searchVariants`, só neste fluxo): se o título digitado não acha nada, tenta, nesta ordem e uma por vez, no máximo 4 variações explícitas: o texto original; sem ™/®/©, acentos e pontuação (mantém o hífen); sem o "Marvel's" do início; e só o título principal, sem subtítulo. Não há busca aproximada nem adivinhação.
- Escolher um resultado do IGDB abre a confirmação lado a lado (capa, gêneros e ano); ao confirmar, o jogo é importado para o catálogo e a fusão existente (`merge_game`, reversível, sem perder sessões, conclusões, notas ou capturas) liga os dois. Nada é vinculado sem esse clique.
- Na **Biblioteca**, o aviso "N jogos cadastrados à mão podem ter capa e dados oficiais" abre o painel da 12.1 e já procura no IGDB; cada vínculo continua exigindo "É este".

## Futuras fontes

| Fonte | Pode fornecer |
|---|---|
| Steam, GOG, Epic | biblioteca, tempo por fonte, conquistas do jogo |
| Playnite | biblioteca e tempo (fonte agregadora; excluída do total quando houver fonte específica) |
| Preços | menor preço histórico e preço atual (ADR-034) |

### Preços e dados de loja (Fase 14, ADR-069)

**O SteamDB não é fonte**: não tem API, proíbe raspagem e orienta buscar direto na Steam. O app nunca o acessa. As fontes são:

| Dado | Fonte | Como |
|---|---|---|
| Preço atual em BRL, tipo (jogo, demo, DLC, trilha, programa), grátis, Windows/Mac/Linux, desenvolvedora e publicadora | **Steam, `store.steampowered.com/api/appdetails`** (`cc=br`, `filters=price_overview,basic,platforms`) | público, sem chave, **não documentado oficialmente**: uma app por requisição, no máximo ~1/s, espera em 429, resposta validada, falha calma |
| Menor preço atual entre lojas e menor preço histórico (loja e data) | **IsThereAnyDeal API oficial** (`ITAD_API_KEY`, só em Edge Function) | `games/lookup` pelo appid da Steam (ou pelo título) e `games/overview` com `country=BR`; ~1000 req/5 min, respeita `Retry-After` |
| Nível e idade da conta Steam | **Steam Web API oficial** (`GetSteamLevel`, `GetPlayerSummaries`) | com a chave que já existe; só leitura, sem avatar de terceiros |
| Desenvolvedora/publicadora e plataformas (consoles) quando a Steam não tem o jogo | **IGDB** (`involved_companies`) e `game_platforms` | complemento; o catálogo é global |

- **Edge Function `prices-refresh`** (JWT): atualiza os jogos **da biblioteca e da wishlist de quem pede**, no máximo **1x por dia por jogo** (o botão "Atualizar preços" aceita 1 hora), em lotes de até 20, com cota de 12 lotes por hora e **retomada** (`remaining`). A Steam e o ITAD só falam com o servidor; sem `ITAD_API_KEY`, só a Steam atualiza.
- **Cache e falhas:** quem foi consultado hoje sai da fila (inclusive "não encontrado" e "sem preço", para não repetir). Falha transitória (429/5xx) não marca o jogo como consultado: a retomada pega depois.
- **Atribuição e termos do ITAD:** o app mostra "Preços: IsThereAnyDeal · Steam" onde exibe preços; **sem links de afiliado**: só o link oficial da loja ou a página do ITAD. Os termos devem ser relidos ao registrar o app (a documentação não pôde ser lida pelo ambiente automatizado; ver ADR-069).
- **Dados globais:** `price_observations`, `price_lows` e `game_store_data` pertencem ao jogo do catálogo; cliente só lê, só a `service_role` escreve (`prices_apply`). Jogos manuais não têm preço de catálogo.
- **Demos e programas** da Steam podem ser importados **marcados** ("Importar como demo/programa" na revisão); o tempo entra à parte e fica fora do valor da biblioteca e do custo por hora.
- **Onde os preços aparecem (Fase 14):** aba **Valor da biblioteca** em Estatísticas (por loja, com a regra de custo de 4 camadas do doc 18 regras 22–27) e página **Quanto paguei?** para informar o que falta; **Wishlist** (melhor preço com loja e desconto, menor histórico, "Na sua faixa!" pelo preço automático, filtro "Em promoção", atualização ao abrir e botão); **página do jogo** ("Sobre o jogo": desenvolvedora, publicadora, onde roda, preço atual e menor histórico com link oficial). Todas leem `catalog_prices`/`stats_library_value`; só a função `prices-refresh` escreve.
- Os campos manuais da wishlist e o preço pago (`game_purchases`) nunca são sobrescritos por integração. Alerta de preço por e-mail/push fica no backlog.

## Adaptadores e portas

Cada integração tem adaptador próprio em `src/infrastructure` (cliente) e/ou `supabase/functions` (servidor), implementando portas do domínio: `GameMetadataSource`, `LibrarySource`, `PlaytimeSource`, `PriceSource`. Não espalhar lógica de API por componentes React.

## Matching

Identificar que fontes diferentes representam o mesmo jogo sem confiar só no título: ref externa → título normalizado + ano + plataforma (sugestão) → decisão do usuário (ADR-011).

## Falhas

Se uma API externa estiver indisponível:
- o aplicativo continua funcionando;
- o cache continua servindo;
- a sincronização pode ser reprocessada com backoff e limite (sem loops);
- falhas ficam visíveis em **Configurações → Saúde das conexões** (status, última sincronização, último erro).
