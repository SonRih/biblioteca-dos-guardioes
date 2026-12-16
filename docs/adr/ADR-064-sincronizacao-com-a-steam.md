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
