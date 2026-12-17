# ADR-064 — Sincronização com a Steam pela Web API

- **Status:** APROVADA
- **Data:** 2026-12-16
- **Decisão de origem:** Fase 12, Etapa 12E
- **Relacionadas:** ADR-011, ADR-016, ADR-017, ADR-030, ADR-041 (IGDB), ADR-061

## Decisão

1. **Conexão sem senha.** O dono informa SteamID64, link do perfil ou nome personalizado; só o SteamID64 é guardado (`integration_accounts.external_account_id`). A Steam não tem credencial por usuário: `integration_credentials` não é usada para a Steam.
2. **Edge Function `steam-sync`** (JWT; ações `connect` e `sync`). Chamada externa e segredo vivem só aqui (ADR-024): `STEAM_WEB_API_KEY` (secret da função; nunca no repositório, no app ou em log) e `STEAM_API_URL` (só CI/E2E, https ou host local). As RPCs do dono rodam com o JWT do usuário; a service role só registra saúde, cota e liga referências do catálogo.
3. **Dados lidos:** `ResolveVanityURL` e `GetOwnedGames` (`include_appinfo`, `include_played_free_games`). Lote de 500 por `import_stage_entries`; tempo vira o snapshot `STEAM` (um por jogo e dia). `GetRecentlyPlayedGames` não é usado: o tempo total já vem do `GetOwnedGames`.
4. **Matching por appid** via IGDB `external_games` (fonte 1, Steam) → jogo do catálogo já importado → referência `STEAM` gravada por `catalog_link_external_refs` (só service role, só jogos de catálogo, appid numérico, 200 por chamada, idempotente). Sem criar jogos em massa; sem IGDB, o fluxo segue com sugestão/sem par.
5. **Falhas esperadas** voltam em 200 com `{status:'error', code}`: `invalid_profile`, `profile_not_found`, `profile_private`, `unavailable`, `rate_limited`, `not_configured`, `not_connected`. A conta fica `ERROR` com o código; nada bloqueia o app (ADR-017).
6. **Limites:** cota de 6 leituras por usuário a cada 10 min (`consume_catalog_quota`); uma nova tentativa com espera curta em 429/5xx; timeout de 10 s; resposta validada.
7. **Saúde:** `connections-health` passa a trazer `STEAM` (`available`/`unconfigured`/`unstable`).
8. **Privacidade e termos:** política de privacidade informa o uso de dados da Steam; leitura só a pedido do dono; botão de desconectar com apagar dados não importados. Sincronização diária automática adiada (dependeria de pg_cron + segredo por usuário e do termo "a pedido do usuário").
9. **Testes sem rede:** Steam simulada (`supabase/functions/tests/fake-steam.ts`), IGDB simulado com `external_games`, Vitest do cliente/caso de uso e integração + E2E no CI.
10. **Não validado contra a Steam real:** os caminhos `/ISteamUser/ResolveVanityURL/v0001/` e `/IPlayerService/GetOwnedGames/v0001/` em `api.steampowered.com` seguem a documentação pública; o dono deve conferir com a chave real.

## Emenda — Fase 13D (2026-12-17): tempo recente e sincronização ao abrir o app

11. **Dados lidos por sincronização:** além do total (`playtime_forever`), a função grava `last_played_at` (de `rtime_last_played`) e `playtime_2weeks` (`import_set_recent_playtime`, em lotes de 500). Cada sincronização atualiza o snapshot do total; a diferença entre snapshots é tempo jogado no intervalo (doc 18, regras 4 e 20).
12. **"Sincronizar a Steam ao abrir o app (no máximo 1x por dia)":** opção do próprio usuário, **desligada por padrão** (`integration_accounts.sync_on_open`, RPC `set_sync_on_open`, só conta STEAM do dono). Quando ligada, o app a dispara **ao ser aberto pelo usuário**, no máximo a cada 24 h e só com conexão; é o mesmo ato "a pedido do usuário" dos termos, só que sem o clique. Não há agendador no servidor (continua adiado). Falhas ficam quietas e a tela da Steam mostra o estado.
13. **Jogos comprados depois** só aparecem após sincronizar; a tela diz isso.
14. **Jogos novos vão para a revisão** e, depois de cada sincronização (manual ou ao abrir), o app procura no IGDB os que têm appid (`import-link`, ADR-065), em lotes sequenciais. Só liga ao catálogo: nada entra na biblioteca sem aceite, e nenhum XP é gerado por item.
15. **Conclusão:** nada vira conclusão sozinho. Ao registrar uma conclusão de um jogo com tempo de loja, o formulário apenas **sugere** "Usar 48 h (total da Steam) como duração?".
