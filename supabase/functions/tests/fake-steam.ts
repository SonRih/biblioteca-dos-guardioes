/**
 * Steam Web API simulada (ADR-064) para a integração e o E2E, sem rede nem chave real.
 *
 * - GET /ISteamUser/ResolveVanityURL/v0001/?key&vanityurl → "guardiao-fake" = SteamID 76561198000000001.
 * - GET /IPlayerService/GetOwnedGames/v0001/?key&steamid
 *     ...0001 → 3 jogos (um deles ligável ao catálogo: appid 1000001);
 *     ...0002 → perfil privado (`{"response":{}}`);
 *     ...0003 → 503 (instável); ...0004 → 429.
 * - Sem `key` ou com chave diferente de FAKE_STEAM_KEY → 403.
 *
 * Rodar à parte (Playwright/CI): `node supabase/functions/tests/fake-steam.ts`.
 */
import { createServer, type Server } from 'node:http';
import { pathToFileURL } from 'node:url';

export const FAKE_STEAM_PORT = 54398;
export const FAKE_STEAM_KEY = 'chave-falsa-da-steam';
export const FAKE_STEAM_ID = '76561198000000001';
export const FAKE_STEAM_PRIVATE_ID = '76561198000000002';
export const FAKE_STEAM_DOWN_ID = '76561198000000003';
export const FAKE_STEAM_LIMITED_ID = '76561198000000004';

const GAMES = [
  {
    appid: 1000001,
    name: 'Hades Simulado',
    playtime_forever: 600,
    playtime_2weeks: 120,
    rtime_last_played: 1_700_000_000,
  },
  { appid: 1000002, name: 'Jogo Steam Sem Par', playtime_forever: 120, rtime_last_played: 0 },
  { appid: 1000003, name: 'Outro Jogo Fictício', playtime_forever: 0 },
];

export function startFakeSteam(port = FAKE_STEAM_PORT, host = '127.0.0.1'): Promise<Server> {
  const server = createServer((request, response) => {
    const url = new URL(request.url ?? '/', 'http://fake');
    const send = (status: number, payload: unknown) => {
      response.writeHead(status, { 'content-type': 'application/json' });
      response.end(JSON.stringify(payload));
    };
    if (url.pathname === '/health') {
      send(200, { ok: true });
      return;
    }
    if (url.searchParams.get('key') !== FAKE_STEAM_KEY) {
      send(403, { error: 'forbidden' });
      return;
    }
    if (url.pathname === '/ISteamUser/ResolveVanityURL/v0001/') {
      send(
        200,
        url.searchParams.get('vanityurl') === 'guardiao-fake'
          ? { response: { success: 1, steamid: FAKE_STEAM_ID } }
          : { response: { success: 42, message: 'No match' } },
      );
      return;
    }
    if (url.pathname === '/IPlayerService/GetOwnedGames/v0001/') {
      const id = url.searchParams.get('steamid');
      if (id === FAKE_STEAM_ID) {
        send(200, { response: { game_count: GAMES.length, games: GAMES } });
      } else if (id === FAKE_STEAM_PRIVATE_ID) {
        send(200, { response: {} });
      } else if (id === FAKE_STEAM_DOWN_ID) {
        send(503, { error: 'down' });
      } else if (id === FAKE_STEAM_LIMITED_ID) {
        send(429, { error: 'slow down' });
      } else {
        send(200, { response: {} });
      }
      return;
    }
    send(404, { error: 'not found' });
  });
  return new Promise((resolve, reject) => {
    server.once('error', reject);
    server.listen(port, host, () => {
      resolve(server);
    });
  });
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  const host = process.env.FAKE_STEAM_HOST ?? '127.0.0.1';
  await startFakeSteam(FAKE_STEAM_PORT, host);
  console.log(`Steam simulada em http://${host}:${String(FAKE_STEAM_PORT)}`);
}
