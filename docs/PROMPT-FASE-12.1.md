# Fase 12.1 — Importação que liga os jogos de verdade

A Fase 12 foi revisada e **aprovada** com uma ressalva que impede o uso real. Esta fase corrige essa ressalva antes de o dono importar a biblioteca dele.

## O problema

O matching só liga ao catálogo os jogos **que já foram importados do IGDB antes**. Na biblioteca real do dono, com centenas de jogos na Steam, GOG e Epic e um catálogo quase vazio, quase tudo cai em **"sem par"**. O print `141` mostra isso: "31 jogos · 1 já ligado · 1 sugestão · 29 sem par". A saída atual é "criar como jogo manual", que gera jogos sem capa, sem gêneros e sem ano. Para o objetivo do dono (doc 17 §0), isso não serve.

## Autorização e economia de uso

São as mesmas regras das fases anteriores:
- Diante de uma dúvida técnica, escolha a opção mais segura e alinhada às ADRs, registre-a e siga, sem o diálogo de perguntas.
- Faça edições pontuais, com commit e push a cada parte estável.
- **Migrations:** carimbo **maior que** `20261108090000`, com grants explícitos, inclusive `service_role`. O dono faz o `db push`.
- Nada contra a nuvem.
- Relatórios e roadmap usam a data real.

## Etapas (uma branch e um PR por etapa; merge squash só com CI verde)

### 12.1A — Catálogo sob demanda, em lote, a pedido do dono (`feat/import-ligar-igdb`)

Emende a **ADR-061 e a ADR-064**. O "sem criar jogos em massa" da ADR-041 continua valendo para a busca. Aqui o dono pede explicitamente que os **jogos da biblioteca dele** sejam trazidos do IGDB. Isso é "sob demanda", só que em lote. Registre a distinção.

**Na revisão da importação**, um botão **"Procurar no IGDB os N jogos sem par"** com progresso ("120 de 290…"):

**1. Com Steam appid** (entradas da Steam e entradas do Playnite vindas da Steam):
- resolva pelo IGDB `external_games` (Steam);
- **importe o jogo para o catálogo** pelo mesmo caminho do `catalog-import`: capa, gêneros, plataformas e ano; idempotente por `UNIQUE(source, external_id)`; liga remake, edição etc. como hoje;
- grave a ref `STEAM`;
- isso é **vínculo exato** e vai para "Já ligados".

**2. Sem appid** (GOG, Epic, Ubisoft, EA, manuais do Playnite e linhas do CSV de zerados):
- busque no IGDB por título normalizado, priorizando o ano e a plataforma PC quando houver;
- o melhor resultado vira **sugestão**, mostrada lado a lado: capa, título e ano da fonte × capa, título e ano do IGDB;
- se houver ids de GOG ou Epic nas `external_games` do IGDB e na exportação do Playnite, use-os como **vínculo exato**, igual à Steam.

**3. Aceite:**
- uma a uma ("É este" / "Não é" / "Buscar outro");
- ou **"Aceitar as sugestões de alta confiança"**: título normalizado idêntico **e** ano igual, com contagem antes de confirmar;
- aceitar uma sugestão importa o jogo para o catálogo naquele momento.

**4. O que sobrar** continua em "sem par", com **"Buscar no IGDB"** manual (a busca que já existe) ou "criar como jogo manual".

**5. Limites e robustez:**
- respeite o limite do IGDB (fila no servidor, lotes, espera, retomada se a página fechar ou a função cair);
- **sem** chamadas paralelas descontroladas;
- cota por usuário;
- falha do IGDB → mensagem calma e "tentar de novo depois", sem perder o que já foi ligado.

**6. Também no CSV de zerados (12D):** linhas "não encontrado" ganham a mesma busca e sugestão no IGDB.

**7. Jogos já criados como manuais em importações anteriores:** ofereça "Procurar no IGDB" para eles também. A ligação usa a fusão existente (`merge_game`, reversível) e não duplica.

**Testes:**
- integração com o IGDB simulado:
  - appid → catálogo;
  - título + ano → sugestão;
  - lote retomado após falha;
  - idempotência (rodar duas vezes não duplica jogos no catálogo);
  - cota;
  - isolamento entre usuários;
- pgTAP para qualquer RPC ou tabela nova;
- Vitest da revisão: progresso, lado a lado e aceite em lote de alta confiança;
- Playwright: arquivo fictício do Playnite → "Procurar no IGDB" → a maioria vira "Já ligados" com capa → importar → Biblioteca com capas e selos de loja.

**Print** do resumo **antes e depois** (ex.: "31 jogos · 1 ligado · 29 sem par" → "31 jogos · 26 ligados · 3 sugestões · 2 sem par").

### 12.1B — Textos desatualizados (`fix/textos-integracoes`)

- **Landing:** o "O que já funciona" ainda diz "A importação do Playnite e da Steam ainda vem". Atualize: importação do Playnite (GOG, Epic e outras lojas), sincronização com a Steam e planilha de zerados já existem.
- **Varredura:** procure outros textos que prometam ou neguem integrações de forma desatualizada (landing, termos, privacidade, Configurações, estados vazios) e corrija.

## Ao terminar a fase

1. Escreva `docs/relatorios/FASE-12.1.md`, com prints, decisões e as migrations para o `db push`.
2. Se alguma Edge Function nova ou alterada precisar de deploy, diga qual e o comando.
3. Marque a Fase 12.1 no roadmap com a data real.
4. Abra o PR e faça o merge.

Depois **pare**.
