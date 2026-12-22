/**
 * Steam Web API simulada (ADR-064) para a integração e o E2E, sem rede nem chave real.
 *
 * - GET /ISteamUser/ResolveVanityURL/v0001/?key&vanityurl → "guardiao-fake" = SteamID 76561198000000001.
 * - GET /IPlayerService/GetOwnedGames/v0001/?key&steamid
 *     ...0001 → 3 jogos (um deles ligável ao catálogo: appid 1000001);
 *     ...0002 → perfil privado (`{"response":{}}`);
 *     ...0003 → 503 (instável); ...0004 → 429;
 *     ...0005 → biblioteca grande: 1.474 jogos (cenário de carga da Fase 14.3C).
 * - Sem `key` ou com chave diferente de FAKE_STEAM_KEY → 403.
 *
 * - Loja da Steam (ADR-069): GET /api/appdetails?appids=ID&cc=br (sem chave, como a real).
 *     1000001 → jogo com desconto (R$ 29,99 de R$ 59,99); 1000002 → demo grátis; 1000003 → sem preço;
 *     1000009 → não encontrado; 1000010 → 429 sempre; 1000012 → 503. GET /stats conta as chamadas por app.
 * - IsThereAnyDeal simulado em /itad (chave FAKE_ITAD_KEY): lookup por appid/título e overview em lote
 *     (preço atual, loja e menor histórico). appid 1000020 → 429 com Retry-After longo.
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
export const FAKE_ITAD_KEY = 'chave-falsa-do-itad';
/** Biblioteca grande (14.3C): o tamanho da Steam real do amigo do dono. */
export const FAKE_STEAM_BIG_ID = '76561198000000005';
export const FAKE_STEAM_BIG_COUNT = 1474;

/** 1.474 jogos determinísticos (appid 2000000+), com tempo e última vez jogado variados. */
const BIG_GAMES = Array.from({ length: FAKE_STEAM_BIG_COUNT }, (_, index) => ({
  appid: 2_000_000 + index,
  name: `Jogo de Carga ${String(index + 1).padStart(4, '0')}`,
  playtime_forever: (index * 37) % 9000,
  ...(index % 5 === 0 ? { playtime_2weeks: 60 } : {}),
  rtime_last_played: index % 3 === 0 ? 0 : 1_600_000_000 + index * 3600,
}));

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

const STORE_APPS: Record<string, unknown> = {
  '1000001': {
    success: true,
    data: {
      type: 'game',
      name: 'Hades Simulado',
      is_free: false,
      developers: ['Estúdio Simulado'],
      publishers: ['Editora Simulada'],
      platforms: { windows: true, mac: false, linux: true },
      price_overview: {
        currency: 'BRL',
        initial: 5999,
        final: 2999,
        discount_percent: 50,
        final_formatted: 'R$ 29,99',
      },
    },
  },
  '1000002': {
    success: true,
    data: {
      type: 'demo',
      name: 'Jogo Steam Sem Par Demo',
      is_free: true,
      developers: ['Estúdio Demo'],
      publishers: ['Estúdio Demo'],
      platforms: { windows: true, mac: false, linux: false },
    },
  },
  '1000003': {
    success: true,
    data: {
      type: 'game',
      name: 'Outro Jogo Fictício',
      is_free: false,
      platforms: { windows: true },
    },
  },
  '1000009': { success: false },
};

const ITAD_GAMES: Record<string, { id: string; slug: string; title: string }> = {
  '1000001': { id: 'itad-0001', slug: 'hades-simulado', title: 'Hades Simulado' },
  '1000002': { id: 'itad-0002', slug: 'jogo-steam-sem-par', title: 'Jogo Steam Sem Par' },
};
const ITAD_BY_TITLE: Record<string, { id: string; slug: string }> = {
  'jogo sem steam': { id: 'itad-0003', slug: 'jogo-sem-steam' },
};
const ITAD_OVERVIEW: Record<string, unknown> = {
  'itad-0001': {
    id: 'itad-0001',
    current: {
      shop: { id: 35, name: 'GOG' },
      price: { amount: 24.5, amountInt: 2450, currency: 'BRL' },
      regular: { amount: 59.99, amountInt: 5999, currency: 'BRL' },
      cut: 59,
      url: 'https://www.gog.com/game/hades_simulado',
    },
    lowest: {
      shop: { id: 61, name: 'Steam' },
      price: { amount: 19.9, amountInt: 1990, currency: 'BRL' },
      regular: { amount: 59.99, amountInt: 5999, currency: 'BRL' },
      cut: 67,
      timestamp: '2024-06-27T12:00:00+02:00',
    },
    urls: { game: 'https://isthereanydeal.com/game/hades-simulado/info/' },
  },
  'itad-0002': { id: 'itad-0002', current: null, lowest: null },
  'itad-0003': {
    id: 'itad-0003',
    current: {
      shop: { id: 16, name: 'Epic Game Store' },
      price: { amount: 49.9, amountInt: 4990, currency: 'BRL' },
      regular: { amount: 49.9, amountInt: 4990, currency: 'BRL' },
      cut: 0,
      url: 'https://store.epicgames.com/p/jogo-sem-steam',
    },
    lowest: {
      shop: { id: 16, name: 'Epic Game Store' },
      price: { amount: 24.95, amountInt: 2495, currency: 'BRL' },
      timestamp: '2025-11-28T10:00:00+01:00',
    },
  },
};

export function startFakeSteam(port = FAKE_STEAM_PORT, host = '127.0.0.1'): Promise<Server> {
  const storeCalls: Record<string, number> = {};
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
    if (url.pathname === '/stats') {
      send(200, storeCalls);
      return;
    }
    if (url.pathname === '/api/appdetails') {
      const appid = url.searchParams.get('appids') ?? '';
      storeCalls[appid] = (storeCalls[appid] ?? 0) + 1;
      if (appid === '1000010') {
        response.writeHead(429, { 'content-type': 'application/json', 'retry-after': '0' });
        response.end('{}');
      } else if (appid === '1000012') {
        send(503, { error: 'down' });
      } else {
        send(200, { [appid]: STORE_APPS[appid] ?? { success: false } });
      }
      return;
    }
    if (url.pathname.startsWith('/itad/')) {
      if (url.searchParams.get('key') !== FAKE_ITAD_KEY) {
        send(401, { error: 'unauthorized' });
        return;
      }
      if (url.pathname === '/itad/games/lookup/v1') {
        const appid = url.searchParams.get('appid');
        if (appid === '1000020') {
          response.writeHead(429, { 'content-type': 'application/json', 'retry-after': '120' });
          response.end('{}');
          return;
        }
        const byApp = appid ? ITAD_GAMES[appid] : undefined;
        const byTitle = ITAD_BY_TITLE[(url.searchParams.get('title') ?? '').toLowerCase()];
        const found = byApp ?? byTitle;
        send(200, found ? { found: true, game: found } : { found: false });
        return;
      }
      if (url.pathname === '/itad/games/overview/v2' && request.method === 'POST') {
        let raw = '';
        request.on('data', (chunk: Buffer) => {
          raw += chunk.toString();
        });
        request.on('end', () => {
          let ids: unknown;
          try {
            ids = JSON.parse(raw);
          } catch {
            ids = null;
          }
          if (!Array.isArray(ids) || url.searchParams.get('country') !== 'BR') {
            send(400, { error: 'bad request' });
            return;
          }
          send(200, {
            prices: ids.flatMap((id) =>
              typeof id === 'string' && ITAD_OVERVIEW[id] ? [ITAD_OVERVIEW[id]] : [],
            ),
            bundles: [],
          });
        });
        return;
      }
      send(404, { error: 'not found' });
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
    if (url.pathname === '/IPlayerService/GetSteamLevel/v1/') {
      send(200, {
        response: {
          player_level: [FAKE_STEAM_ID, FAKE_STEAM_BIG_ID].includes(
            url.searchParams.get('steamid') ?? '',
          )
            ? 10
            : 0,
        },
      });
      return;
    }
    if (url.pathname === '/ISteamUser/GetPlayerSummaries/v0002/') {
      send(200, {
        response: {
          players:
            url.searchParams.get('steamids') === FAKE_STEAM_ID
              ? [{ steamid: FAKE_STEAM_ID, timecreated: 1_388_534_400 }]
              : [],
        },
      });
      return;
    }
    if (url.pathname === '/IPlayerService/GetOwnedGames/v0001/') {
      const id = url.searchParams.get('steamid');
      if (id === FAKE_STEAM_ID) {
        send(200, { response: { game_count: GAMES.length, games: GAMES } });
      } else if (id === FAKE_STEAM_BIG_ID) {
        send(200, { response: { game_count: BIG_GAMES.length, games: BIG_GAMES } });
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
  return listenWithRetry(server, port, host);
}

/**
 * Porta em uso (a execução anterior ainda não liberou, ou uma conexão de saída pegou a porta como
 * efêmera): espera e tenta de novo, até ~30 s, em vez de falhar o job (14.3C).
 */
export async function listenWithRetry(server: Server, port: number, host: string): Promise<Server> {
  for (let attempt = 1; ; attempt += 1) {
    try {
      await new Promise<void>((resolve, reject) => {
        server.once('error', reject);
        server.listen(port, host, () => {
          server.off('error', reject);
          resolve();
        });
      });
      return server;
    } catch (error) {
      const code = (error as NodeJS.ErrnoException).code;
      if (code !== 'EADDRINUSE' || attempt >= 30) throw error;
      console.warn(`porta ${String(port)} em uso; nova tentativa em 1 s (${String(attempt)}/30)`);
      await new Promise((resolve) => setTimeout(resolve, 1000));
    }
  }
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  const host = process.env.FAKE_STEAM_HOST ?? '127.0.0.1';
  await startFakeSteam(FAKE_STEAM_PORT, host);
  console.log(`Steam simulada em http://${host}:${String(FAKE_STEAM_PORT)}`);
}
