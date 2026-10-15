# ADR-041 — Integração com o IGDB (busca e importação sob demanda)

- **Status:** APROVADA
- **Data:** 2026-10-15
- **Decisão de origem:** Fase 4.5 (antecipação do IGDB autorizada pelo dono em `docs/PROMPT-FASE-4.5.md`); decisões técnicas dentro do escopo autorizado
- **Relacionadas:** ADR-003, ADR-004, ADR-011, ADR-017, ADR-026, ADR-030, ADR-038, ADR-040

## Contexto

O dono antecipou a integração com o IGDB (antes na Fase 11): os testes reais de cadastro precisam de busca automática, capas, banners, gêneros, plataformas e datas. As regras não mudam: o modo manual continua completo (ADR-003), o IGDB enriquece mas não é dono dos dados (ADR-004), ID externo nunca é identidade e o catálogo só é escrito pelo servidor (ADR-011), integrações sugerem e o usuário decide (ADR-017). Faltava decidir autenticação, limites, cache, campos, mapeamento de taxonomia, imagens, atribuição e onde fica cada peça.

## Decisão

### 1. Onde fica cada peça (ADR-026)

| Peça | Local | Por quê |
|---|---|---|
| Porta `GameMetadataSource` e tipos do catálogo | `supabase/functions/_shared/catalog/types.ts` | A fonte usa segredos e só roda no servidor; o deploy das funções empacota só `supabase/functions` (ADR-039 §8). Módulo sem dependências. |
| Matching (normalização, ranqueamento, agrupamento, sugestão de vínculo) | `_shared/catalog/matching.ts` | Regra pura, testada pelo Vitest com respostas reais gravadas |
| Casos de uso (buscar; importar na 4.5B) | `_shared/catalog/*.ts` | Dependências injetadas (fonte, cache, cota, banco), testáveis sem rede |
| Adaptador IGDB | `_shared/igdb/` (cliente HTTP, schemas Zod, mapeamento, limite de taxa) | Lógica externa isolada; o resto do sistema só vê a porta |
| Fiação real (Vault, RPCs, variáveis) | `_shared/catalog-runtime.ts` | Único ponto que liga o caso de uso ao Supabase |
| No app | porta `CatalogPort` em `src/domain/ports` + adaptador que chama as Edge Functions (4.5B) | O navegador nunca fala com o IGDB |

### 2. Autenticação e segredos
- Token de app da Twitch por *client credentials* (`POST id.twitch.tv/oauth2/token`), com o segredo **no corpo** do pedido (nunca na URL).
- `IGDB_CLIENT_ID` e `IGDB_CLIENT_SECRET` só nos secrets das Edge Functions (local: `supabase/.env.local`, não versionado).
- O token (≈60 dias) fica em memória na instância e no **Vault** (`integration_app_token_igdb`, JSON com token e expiração), por `public.integration_app_token`/`save_integration_app_token`, só da service role. É renovado 1 h antes de expirar e quando o IGDB responde 401 (uma vez por chamada).
- Token, segredo e respostas do provedor não vão para log, erro nem resposta ao app. Logs levam só códigos internos (`timeout`, `upstream_5xx`…).
- Credencial ausente → a busca externa fica indisponível (`unconfigured`); credencial recusada pela Twitch → idem.

### 3. Limites, falhas e cache
- **IGDB:** até 4 req/s e 8 abertas, por instância da função (fila de no máximo 3 s). Entre instâncias, o 429 do IGDB é respeitado: espera `Retry-After` (teto de 2 s) e tenta uma vez.
- **Prazo:** 8 s por chamada, incluindo a leitura do corpo.
- **Falhas:** 5xx, timeout, rede, 429 repetido e resposta malformada viram `unstable`. A função responde **200** com `{ status: 'unavailable', reason }`, e o app explica com calma e segue com catálogo + manual.
- **Por usuário** (`consume_catalog_quota`, janela de 1 min): 40 buscas e 20 importações. Acima disso, 429 `rate_limited`. Os eventos guardam só usuário, ação e instante, ficam no máximo 1 dia (`private.catalog_rate_events`, CASCADE com a conta) e não entram na exportação: são log operacional anti-abuso.
- **Cache:** respostas da fonte por termo normalizado por **10 min** (`private.catalog_search_cache`, sem dado de usuário; TTL máximo de 1 h e payload de até 512 kB). O que depende do usuário (já no catálogo/biblioteca) é calculado a cada busca, fora do cache.
- **Saúde da conexão:** `private.integration_health` guarda último sucesso, última falha e um código interno, sem nada do provedor.

### 4. Campos usados
- **Busca:** `name, first_release_date, game_type, version_title, version_parent.name, parent_game.name, cover.image_id, platforms, genres, game_modes, release_dates.date, release_dates.date_format`.
- **Importação:** os mesmos, mais `artworks.image_id`, `screenshots.image_id`, `remakes`, `remasters`, `url`.
- **Fora da busca:** `game_type` 5 (mod), 12 (fork), 13 (pacote/skins) e 14 (atualização).
- O termo vai entre aspas na consulta Apicalypse, sem aspas, barra invertida, ponto e vírgula nem caracteres de controle. O id externo é validado (`^[1-9]\d{0,11}$`) antes de entrar na consulta.
- **Toda resposta é validada com Zod.** Estrutura inesperada é rejeitada; enfeites inválidos (imagem, link) são descartados sem derrubar o jogo.

### 5. Mapeamento para a taxonomia própria
- **Tipo:**
  - `game_type` 0 → jogo principal;
  - 8 → remake; 9 → remaster;
  - 1, 6, 7 → DLC; 2, 4 → expansão;
  - 3 → coletânea; 10 → edição; 11 → port.
  - Com `version_parent` (GOTY, Deluxe…), é **edição**, salvo remake/remaster.
- **Data:** a precisão vem do registro de lançamento que coincide com `first_release_date` (`date_format` 0 dia, 1 mês, 2 e trimestres ano, 7 desconhecida). Sem registro, só o ano. Normalizada como o banco exige (doc 04 §2.4).
- **Gêneros:** pelo `genres.igdb_id` já semeado (23 do IGDB). Ids sem correspondência são ignorados.
- **Plataformas:**
  - as do IGDB entram como **filhas das famílias** (doc 04 §4), com `igdb_id`;
  - nova família **PC** (Windows, Mac, Linux): PC não é loja;
  - PlayStation (PS1–PS5, Vita, PSP), Xbox (original, 360, One, Series), Nintendo (NES–Switch 2, DS/3DS);
  - plataformas sem correspondência (ex.: celular, VR) são ignoradas.
  - Formulários continuam mostrando só as famílias; as filhas aparecem nos dados do catálogo, na ordem da taxonomia.
- **Dica de modo (ADR-015):** só sugere "contínuo" quando é claramente online (MMO, battle royale, ou multijogador sem campanha solo). Na dúvida, nenhuma.

### 6. Imagens
- URLs do CDN oficial `https://images.igdb.com/igdb/image/upload/t_<tamanho>/<image_id>.jpg`; `image_id` validado (`[a-z0-9]`).
- Tamanhos: busca `cover_small_2x` (180×256); catálogo `cover_big_2x` (528×748); banner `1080p` (arte; sem arte, captura de tela).
- Seguem a ADR-040: `img-src https:`, sem Referer, fallback de capa gerada.

### 7. Matching (ADR-011 item 4)
- Normalização igual à `private.normalize_title`.
- **Busca:** semelhança por palavras (cobertura do termo e do título, última palavra como prefixo), peso por tipo e ano opcional.
- **Agrupamento:** edições, DLCs, expansões, coletâneas e ports ficam sob o jogo de origem quando ele está nos resultados (um nível). Remakes e remasters ficam no primeiro nível, com a referência ao original.
- **Sugestão de vínculo** para jogo manual: só título normalizado **idêntico**, só jogo principal, remake ou remaster.
  - O ano, quando conhecido, desempata (RE4 2005 × 2023); ano diferente de todos → nada.
  - Sem ano, mostra as opções e o usuário escolhe.
  - Nunca automático: o vínculo usa a fusão existente (`merge_game`), confirmada e reversível.

### 8. Atribuição e termos
- O IGDB é gratuito para uso não comercial com atribuição. O app mostra "Dados de jogos: IGDB.com" (com link) nos resultados do IGDB e nas páginas de jogos vindos dele, e nas Configurações.
- Uso comercial exigiria acordo com a Twitch: reavaliar antes de qualquer monetização.

### 9. Testes sem rede
- Respostas reais gravadas por `scripts/record-igdb-fixtures.mjs` (só local, sem credenciais nos arquivos) em `supabase/functions/tests/fixtures/igdb/`.
- Unidade (Vitest): `fetch` simulado (sucesso, vazio, 401, 429, 5xx, timeout, malformado).
- Integração e E2E: um **IGDB simulado** (`supabase/functions/tests/fake-igdb.ts`) servindo as mesmas respostas.
  - `IGDB_API_URL`/`IGDB_TOKEN_URL` apontam para ele só no CI e no desenvolvimento.
  - Fora de https, só hosts locais são aceitos: um valor errado nunca manda o token sem TLS para a internet.

## Alternativas consideradas

| Alternativa | Por que não |
|---|---|
| Chamar o IGDB pelo navegador | exporia o Client ID e o token; CORS do IGDB não permite |
| Porta e matching em `src/domain` importados pelas funções | o deploy empacota só `supabase/functions`; duplicar viraria duas verdades |
| Token só em memória | cada partida a frio pediria um token novo à Twitch |
| Token em tabela comum | segredo fora do Vault (ADR-030) |
| Cache e cota só em memória da instância | instâncias não compartilham; o limite por usuário seria contornável |
| Importar o IGDB inteiro ou listas populares | viola ADR-011 item 7 (sob demanda) |
| Plataformas do IGDB como famílias novas | poluiria os formulários (dezenas de opções) e a análise por família |

## Consequências

- A Fase 11 perde o IGDB; ficam Steam, GOG, Epic, Playnite e preços.
- Staging/produção: definir `IGDB_CLIENT_ID` e `IGDB_CLIENT_SECRET` nos secrets das funções (doc 19). Sem eles, o app funciona com catálogo + manual.
- Instâncias diferentes não coordenam o limite de 4 req/s; com uso maior, avaliar uma fila central.
- A família PC aparece nos formulários (escolha válida para quem não quer dizer a loja).
