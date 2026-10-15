# Relatório — Fase 4.5: Catálogo com IGDB (antecipada)

> Concluída em 2026-10-15. Escopo: `docs/PROMPT-FASE-4.5.md`. Decisões: ADR-041. Nada foi feito no Supabase em nuvem nem na Vercel: as migrations e as três Edge Functions novas entram no primeiro deploy, que é do dono (`docs/19-DEPLOY.md`).

## Entregas

| Etapa | PR | CI |
|---|---|---|
| 4.5A — adaptador e busca | [#18](https://github.com/SonRih/biblioteca-dos-guardioes/pull/18) | verde (4 jobs) |
| 4.5B — importação sob demanda e UX | [#19](https://github.com/SonRih/biblioteca-dos-guardioes/pull/19) | verde (4 jobs, E2E incluído) |
| 4.5C — qualidade e dados | [#20](https://github.com/SonRih/biblioteca-dos-guardioes/pull/20) | verde (4 jobs) |

## Telas

Prints com o **IGDB real** (credenciais do dono em `supabase/.env.local`) e o demo vinculado (`pnpm seed:demo && pnpm link:demo-igdb`). Gerados com `E2E_SCREENSHOTS=1 DEMO_PRINTS=1 pnpm exec playwright test e2e/prints.spec.ts -g "Fase 4.5"`, em desktop (1280 px) e mobile (Pixel 7).

| Tela | Desktop | Mobile |
|---|---|---|
| Busca com resultados do IGDB (RE4 2005, remake 2023 e remaster; edições recolhidas) | ![Busca](img/40-busca-igdb-desktop.png) | ![Busca](img/40-busca-igdb-mobile.png) |
| Biblioteca com capas vindas do IGDB (os dois manuais com capa gerada) | ![Biblioteca](img/41-biblioteca-capas-igdb-desktop.png) | ![Biblioteca](img/41-biblioteca-capas-igdb-mobile.png) |
| Sugestão de vínculo no jogo manual (*skate.*) | ![Sugestão](img/42-vinculo-sugerido-desktop.png) | ![Sugestão](img/42-vinculo-sugerido-mobile.png) |
| O que muda ao vincular (capa, gêneros, ano) | ![Comparação](img/43-vinculo-comparacao-desktop.png) | ![Comparação](img/43-vinculo-comparacao-mobile.png) |
| Configurações → Saúde das conexões | ![Saúde](img/44-saude-das-conexoes-desktop.png) | ![Saúde](img/44-saude-das-conexoes-mobile.png) |

## O que entrou

### 4.5A — Adaptador e busca
- **ADR-041.** Cobre:
  - autenticação client credentials da Twitch;
  - token em memória e no **Vault**, renovado 1 h antes de expirar e em 401;
  - limite de 4 req/s e 8 abertas, com espera única em 429;
  - campos usados e mapeamento de tipo, data com precisão, gêneros e plataformas;
  - imagens `images.igdb.com` em tamanhos fixos;
  - atribuição exigida pelos termos.
- **Porta `GameMetadataSource`** e matching no servidor (`supabase/functions/_shared/catalog`). O **adaptador IGDB** fica isolado em `_shared/igdb`, e toda resposta externa passa por Zod.
- **`catalog-search`** (JWT):
  - candidatos normalizados, com edições, DLCs e ports agrupados sob o jogo;
  - remake e remaster como jogos próprios, com o original indicado;
  - marca o que já está no catálogo ou na biblioteca de quem busca.
  - Cota de 40 buscas/min por usuário e cache de 10 min por termo normalizado.
  - Fora do ar ou sem credencial: responde `unavailable`, sem detalhes do provedor.
- **Taxonomia:** família **PC** e as 24 plataformas do IGDB como filhas das famílias. Os formulários continuam com as famílias.

### 4.5B — Importação sob demanda e UX
- **`catalog-import`:**
  - cria o jogo no catálogo só quando o usuário escolhe;
  - grava referência, gêneros (o principal primeiro), plataformas, data, capa e banner;
  - é idempotente pela referência, inclusive com duas importações ao mesmo tempo;
  - liga remake, remaster, versão e edição ao que já está no catálogo.
- **Adicionar jogo:**
  - grupos "Na sua biblioteca" (com "Abrir"), "Catálogo" e "Do IGDB";
  - capa, ano, plataformas e tipo em cada resultado;
  - escolher do IGDB importa e segue o fluxo normal;
  - "Não encontrei — cadastrar manualmente" continua lá.
- **Vínculo sugerido** na página do jogo manual: "Encontramos este jogo no IGDB — vincular?".
  - Mostra lado a lado capa, gêneros e ano.
  - Confirmar usa a fusão existente (`merge_game`, auditada e reversível). Nunca é automático.
- **Atribuição:** "Dados de jogos: IGDB.com" na busca, na página do jogo (link para a página dele no IGDB) e nas Configurações.
- **Saúde das conexões** (`connections-health`): disponível / sem credencial / instável.
- **Correção da 4A:** `search_games` ordenava pela coluna `related` em vez de `score`.

### 4.5C — Qualidade e dados
- **`pnpm link:demo-igdb`** (só local): vincula os 15 jogos de catálogo do demo ao IGDB real, por id conhecido ou busca com confirmação.
- **Matching com casos difíceis**, sobre respostas reais gravadas:
  - RE4 2005 × 2023, desempatado pelo ano;
  - The Crew × Motorfest;
  - Arkham Origins × Blackgate, com o port mobile homônimo ignorado;
  - acentos e pontuação;
  - edições, DLCs e temporadas agrupados.
- **Paridade da normalização** entre banco e servidor. O teste novo achou `®` virando "(R)" no banco; corrigido por migration.
- **Busca:** jogo do IGDB já no catálogo vira cabeçalho das edições que ainda não estão.

## Decisões tomadas sem perguntar (opção mais segura, registradas na ADR-041)
- **Porta e matching no servidor**, não em `src/domain`: só o servidor usa os segredos, e o deploy empacota só `supabase/functions`. O app tem a porta `CatalogPort`.
- **Token de app no Vault** (além da memória), para não pedir token novo a cada partida a frio. O segredo vai no corpo do pedido à Twitch, nunca na URL.
- **Cota e cache no banco** (`private`, só service role): a memória da instância não é compartilhada. A cota guarda usuário e instante por no máximo 1 dia, como log anti-abuso; não entra na exportação e some com a conta.
- **Família PC nova:** PC não é loja, e a maioria dos jogos do dono é de PC. Celular e VR ficam sem mapeamento por ora.
- **Dica de modo** só para jogos claramente online (MMO, battle royale, multijogador sem campanha). Na dúvida, nenhuma.
- **Data sem registro de lançamento correspondente:** só o ano. Não afirmar um dia que a fonte não garante.
- **Resumo (`summary`) do IGDB não é importado:** vem em inglês e não foi pedido. Fica para decidir junto com a localização.
- **IGDB simulado no CI e no E2E** (`fake-igdb.ts`), apontado por `IGDB_API_URL`/`IGDB_TOKEN_URL`. Fora de https, só hosts locais são aceitos. O E2E usa um jogo sintético por execução, para poder se repetir.

## Instabilidade do CI investigada (PR #17)
- **Causa:** em `lgpd.test.tsx`, `signOut('local')` roda num `useEffect` da página de despedida. O teste conferia a chamada assim que o título aparecia; sob carga, o efeito ainda não tinha rodado. Agora espera com `waitFor`.
- **Mesma família, achada nesta fase:** o primeiro `findBy` de cada arquivo estourava 1 s enquanto a rota carregada sob demanda era transformada com a suíte em paralelo. Prazo dos utilitários assíncronos: 5 s (`src/shared/testing/setup.ts`).
- Três execuções seguidas da suíte completa ficaram verdes.

## Bugs encontrados pelos testes desta fase
- Relações iam à RPC em camelCase (`externalId`), e o banco lê `external_id`: nenhuma relação era criada. Pego pela integração.
- `search_games` ordenada pela coluna errada (desde a 4A).
- `®`/`©` viravam "r"/"c" na normalização do banco.

## Migrations

- `20261015120000_catalogo_igdb.sql` (4.5A)
- `20261016090000_catalogo_importar.sql` (4.5B): recria `search_games` com a mesma assinatura.
- `20261016120000_normalizacao_simbolos.sql` (4.5C): recria `private.normalize_title` com a mesma assinatura e recalcula só as linhas afetadas.

## Variáveis de ambiente

| Variável | Onde | Valor |
|---|---|---|
| `IGDB_CLIENT_ID`, `IGDB_CLIENT_SECRET` | secrets das Edge Functions; local em `supabase/.env.local` | do app da Twitch (dono) |
| `IGDB_API_URL`, `IGDB_TOKEN_URL` | só CI/desenvolvimento | vazias em staging/produção |

## Testes

| Suite | Total | Novos nesta fase |
|---|---|---|
| pgTAP | 634 | `130_catalogo_igdb`, `140_catalogo_importar`, `150_normalizacao_paridade` (taxonomia, grants, cache, cota, Vault, saúde, lookup A×B, importação idempotente, busca por relevância, paridade) |
| Vitest | 296 | matching com respostas reais; cliente IGDB (sucesso, vazio, 401, 429, 5xx, timeout, malformado, credencial recusada); casos de uso de busca e importação; UI de três grupos, vínculo sugerido, degradação sem IGDB e Saúde das conexões |
| Integração (Edge Functions) | 30 | `catalog-search` e `catalog-import`/`connections-health` contra o IGDB simulado |
| Playwright | 5 testes × desktop e mobile (1 novo) | buscar → escolher do IGDB → adicionar → biblioteca com capa → página do jogo com atribuição |

Validado também à mão contra o IGDB real: busca, vínculo e o script do demo.

## Pendências e riscos

- **Dono:**
  - primeiro deploy (três migrations, `catalog-search`, `catalog-import`, `connections-health`, secrets do IGDB);
  - revisão jurídica dos termos e da privacidade, que agora citam um provedor externo;
  - pendências herdadas: segredos, Google e SMTP.
- **Termos do IGDB:** uso gratuito não comercial, com atribuição. Antes de qualquer monetização, é preciso acordo com a Twitch.
- **Técnicas:**
  - o limite de 4 req/s é por instância da função; com uso maior, avaliar uma fila central;
  - plataformas de celular e VR não são mapeadas;
  - o resumo do IGDB não é importado;
  - as capas continuam por URL externa (ADR-040); copiar para o Storage fica para depois;
  - o pacote inicial está em 492 kB, perto do aviso de 500 kB: separar o vendor se crescer.
- **Prints:** exigem `pnpm seed:demo`, `pnpm link:demo-igdb` e as funções servidas com as credenciais reais. Não rodam no CI.
