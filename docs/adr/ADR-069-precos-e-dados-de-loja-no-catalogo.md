# ADR-069 — Preços e dados de loja no catálogo

- **Status:** APROVADA
- **Data:** 2026-12-17
- **Decisão de origem:** Fase 14 (decisões do dono, `docs/PROMPT-FASE-14.md`), Etapa 14A
- **Relacionadas:** ADR-016 (tempo por fonte), ADR-017 e ADR-026 (adaptadores e portas), ADR-034, ADR-048 e ADR-053 (wishlist e compras), ADR-064 (Steam), doc 04, doc 08, doc 18

## Contexto

O dono quer, dentro do app, o que hoje vê no SteamDB: quanto a biblioteca vale, quanto pagou, custo por hora, horas por loja e "valeu a pena?"; e, na wishlist, preço atual e menor preço histórico automáticos.

## Decisão

### Fontes (nenhuma é requisito do uso básico)
1. **O SteamDB não é fonte.** Não tem API, proíbe raspagem (FAQ deles) e orienta buscar na Steam. O app e os testes **nunca** o acessam.
2. **Preço atual e dados de loja: `store.steampowered.com/api/appdetails`** (`appids`, `cc=br`, `filters=price_overview,basic,platforms`). Público e sem chave, mas **não documentado oficialmente**: pode mudar ou limitar sem aviso. Mitigação: uma app por requisição, intervalo mínimo de ~1,1 s, espera única em 429 (respeitando `Retry-After`, no máximo 3 s) e depois "limitado"; resposta validada (estrutura inesperada = fonte instável); falha calma (o jogo não é marcado como consultado); cache de 1 dia; o app funciona sem isso.
3. **Menor preço atual entre lojas e menor histórico: IsThereAnyDeal API oficial.** `games/lookup` (appid da Steam ou título) e `games/overview` (`country=BR`). Chave gratuita (`ITAD_API_KEY`), **só em Edge Function** e nunca em log. Cache obrigatório; `Retry-After` respeitado (acima de 3 s não insiste). **Atribuição** "Preços: IsThereAnyDeal" onde há preço; **nenhum link de afiliado**: só o link oficial da loja ou a página do ITAD. **Pendência de verificação:** o ambiente automatizado não conseguiu ler `docs.isthereanydeal.com` (HTTP 403), então os nomes dos campos seguem a documentação conhecida e **devem ser validados com a chave real**; o parser é estrito (falha vira "fonte instável", nunca dado errado) e os termos de uso devem ser relidos ao registrar o app.
4. **Perfil Steam** (chave oficial que já existe): `GetSteamLevel` e `GetPlayerSummaries.timecreated`, só leitura: "Steam · nível 10 · conta com 10 anos". Sem avatar nem nome de terceiros.
5. **IGDB** completa desenvolvedora/publicadora (`involved_companies`) quando a Steam não tem o jogo; plataformas de console já vêm de `game_platforms`.

### Modelo (doc 04)
6. Dado de loja é **global**, do jogo do catálogo, e não dado pessoal:
   - `game_store_data` (desenvolvedora, publicadora, sistemas, ids e datas da última consulta por fonte);
   - `price_observations` (última leitura por jogo, fonte, loja e país; o histórico fica no ITAD);
   - `price_lows` (menor histórico por jogo e país, com loja e data quando a fonte informa);
   - `games.app_type` (`GAME`, `DEMO`, `PROGRAM`, `DLC`, `SOUNDTRACK`, `OTHER`).
   Leitura para `authenticated`; **escrita só pela `service_role`**, por `prices_apply` (valida tipos, valores, links e lojas; só jogos do catálogo). RLS: só jogos do catálogo; jogo manual nunca tem preço de catálogo.
7. **O preço pago continua privado** em `game_purchases` (ADR-053) e nunca se mistura com preço de loja. Campos manuais da wishlist nunca são sobrescritos por integração.

### Atualização (`prices-refresh`)
8. A fila é **do usuário que pede** (RPC `prices_refresh_targets`, com o JWT dele): jogos da wishlist (primeiro) e da biblioteca, só do catálogo; no máximo **1x por dia por jogo** (o botão "Atualizar preços" aceita 1 hora). Lotes de até 20, cota de 12 lotes por hora, **retomada** por `remaining`. A gravação é global e idempotente.
9. Quem não tem referência da Steam não consulta a Steam; o ITAD acha por título (correspondência estrita; sem par vira `NOT_FOUND`, cacheado).

### Demos e programas
10. A Steam informa o tipo. O título só **sugere** (`demo`, `playtest`, `soundtrack`, `dedicated server`…) em `external_library_entries.app_type`; **nada vira demo sozinho**. Na revisão, "Importar como demo/programa" cria o jogo manual marcado. O tempo dessas entradas entra nas estatísticas **em linha separada**, fora do valor da biblioteca e do custo por hora (doc 18, Fase 14B).

## Riscos
- `appdetails` é não documentado: pode mudar o formato ou bloquear; o app segue sem preço automático (campos manuais continuam).
- Limites e termos do ITAD podem mudar; a chave é do dono do produto.
- Preço de catálogo é por jogo, não por edição/região do usuário: serve de referência ("estimado"), nunca substitui o que o dono pagou.

## Fora do escopo
Alerta de preço por e-mail/push (backlog), afiliados, outras moedas (BRL por enquanto; `country` já é coluna).
