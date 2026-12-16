/**
 * IGDB e Twitch simulados (ADR-041) para a integração e o E2E, sem rede nem
 * credenciais reais: servem as respostas gravadas em fixtures/igdb.
 *
 * - POST /oauth2/token → token falso (exige client_id e client_secret).
 * - POST /v4/games → exige Client-ID e o token falso; `search "<termo>"` serve
 *   `search-<termo>.json`, `where id = N` serve `game-N.json` (sem arquivo: []).
 * - O termo "falha" (ou terminado em "falha") responde 503 (fonte instável).
 * - fixtures/igdb/ficticios.json: jogos fictícios da importação (Fase 12.1), achados por título
 *   (`search`), por id (`where id`) e por loja (`external_games`: campos `steam` e `gog`).
 * - "Teste E2E <n>" responde um jogo sintético de id <n> (E2E repetível: cada
 *   execução importa um jogo que ainda não está no catálogo).
 *
 * Rodar à parte (Playwright): `node supabase/functions/tests/fake-igdb.ts`.
 * As Edge Functions apontam para ele com IGDB_API_URL/IGDB_TOKEN_URL.
 */
import { existsSync, readFileSync } from 'node:fs';
import { createServer, type Server } from 'node:http';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';

export const FAKE_IGDB_PORT = 54399;
export const FAKE_IGDB_TOKEN = 'token-falso-do-igdb';

const FIXTURES = join(process.cwd(), 'supabase/functions/tests/fixtures/igdb');

function slug(term: string): string {
  return term
    .normalize('NFD')
    .replace(/\p{M}/gu, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');
}

/** Jogo sintético no formato do IGDB (ids a partir de 900000000). */
export function syntheticGame(id: number): unknown {
  const released = Date.UTC(2024, 4, 17) / 1000;
  return {
    id,
    name: `Teste E2E ${String(id)}`,
    first_release_date: released,
    game_type: 0,
    cover: { image_id: `e2e${String(id)}` },
    artworks: [{ image_id: `e2ear${String(id)}` }],
    platforms: [6, 167],
    genres: [31],
    game_modes: [1],
    release_dates: [{ date: released, date_format: 0 }],
    url: `https://www.igdb.com/games/teste-e2e-${String(id)}`,
  };
}

interface FictionalGame {
  id: number;
  name: string;
  year: number;
  steam?: string;
  gog?: string;
}

function fictionalGames(): FictionalGame[] {
  const raw = fixture('ficticios');
  return raw === '[]' ? [] : (JSON.parse(raw) as FictionalGame[]);
}

/** Jogo fictício no formato do IGDB (lançado em 1º de janeiro do ano informado). */
function fictionalToIgdb(game: FictionalGame): unknown {
  const released = Date.UTC(game.year, 0, 1) / 1000;
  return {
    id: game.id,
    name: game.name,
    first_release_date: released,
    game_type: 0,
    cover: { image_id: `fic${String(game.id)}` },
    artworks: [{ image_id: `ficar${String(game.id)}` }],
    platforms: [6],
    genres: [31],
    game_modes: [1],
    release_dates: [{ date: released, date_format: 0 }],
    url: `https://www.igdb.com/games/ficticio-${String(game.id)}`,
  };
}

const SYNTHETIC = /^teste-e2e-(9\d{8})$/;

function fixture(name: string): string {
  const path = join(FIXTURES, `${name}.json`);
  return existsSync(path) ? readFileSync(path, 'utf8') : '[]';
}

export function startFakeIgdb(port = FAKE_IGDB_PORT, host = '127.0.0.1'): Promise<Server> {
  const server = createServer((request, response) => {
    let body = '';
    request.on('data', (chunk: Buffer) => {
      body += chunk.toString('utf8');
    });
    request.on('end', () => {
      const send = (status: number, payload: string) => {
        response.writeHead(status, { 'content-type': 'application/json' });
        response.end(payload);
      };
      if (request.method === 'GET' && request.url === '/health') {
        send(200, '{"ok":true}');
        return;
      }
      if (request.method === 'POST' && request.url === '/oauth2/token') {
        const form = new URLSearchParams(body);
        if (!form.get('client_id') || !form.get('client_secret')) {
          send(400, '{"message":"missing client"}');
          return;
        }
        send(
          200,
          JSON.stringify({
            access_token: FAKE_IGDB_TOKEN,
            expires_in: 5_000_000,
            token_type: 'bearer',
          }),
        );
        return;
      }
      if (request.method === 'POST' && request.url === '/v4/games') {
        if (
          !request.headers['client-id'] ||
          request.headers.authorization !== `Bearer ${FAKE_IGDB_TOKEN}`
        ) {
          send(401, '{"message":"Authorization Failure"}');
          return;
        }
        const term = /search "([^"]*)"/.exec(body)?.[1];
        if (term !== undefined) {
          if (slug(term) === 'falha' || slug(term).endsWith('-falha')) {
            send(503, '{"message":"unavailable"}');
            return;
          }
          const synthetic = SYNTHETIC.exec(slug(term))?.[1];
          const fictional = fictionalGames().filter((game) => slug(game.name) === slug(term));
          send(
            200,
            synthetic
              ? JSON.stringify([syntheticGame(Number(synthetic))])
              : fictional.length > 0
                ? JSON.stringify(fictional.map(fictionalToIgdb))
                : fixture(`search-${slug(term)}`),
          );
          return;
        }
        const id = /where id = (\d+)/.exec(body)?.[1];
        if (id && /^9\d{8}$/.test(id)) {
          send(200, JSON.stringify([syntheticGame(Number(id))]));
          return;
        }
        const fictional = fictionalGames().find((game) => String(game.id) === id);
        send(
          200,
          fictional
            ? JSON.stringify([fictionalToIgdb(fictional)])
            : id
              ? fixture(`game-${id}`)
              : '[]',
        );
        return;
      }
      if (request.method === 'POST' && request.url === '/v4/external_games') {
        if (
          !request.headers['client-id'] ||
          request.headers.authorization !== `Bearer ${FAKE_IGDB_TOKEN}`
        ) {
          send(401, '{"message":"Authorization Failure"}');
          return;
        }
        // appid da Steam → id do IGDB (fixtures/igdb/external-games.json).
        const map = JSON.parse(
          fixture('external-games') === '[]' ? '{}' : fixture('external-games'),
        ) as Record<string, number>;
        // Steam (fonte 1) e GOG (fonte 5) dos jogos fictícios.
        const source = /external_game_source = (\d+)/.exec(body)?.[1];
        for (const game of fictionalGames()) {
          const uid = source === '5' ? game.gog : game.steam;
          if (uid) {
            map[uid] = game.id;
          }
        }
        const uids = [...body.matchAll(/"(\d+)"/g)].map((match) => match[1] ?? '');
        send(
          200,
          JSON.stringify(
            uids.flatMap((uid) =>
              map[uid] === undefined ? [] : [{ id: Number(uid), uid, game: map[uid] }],
            ),
          ),
        );
        return;
      }
      send(404, '{"message":"not found"}');
    });
  });
  return new Promise((resolve, reject) => {
    server.once('error', reject);
    server.listen(port, host, () => {
      resolve(server);
    });
  });
}

// Execução direta (Playwright webServer / CI).
if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  // No CI (Linux), o contêiner das funções chega pelo gateway do Docker: ouvir em todas as interfaces.
  const host = process.env.FAKE_IGDB_HOST ?? '127.0.0.1';
  await startFakeIgdb(FAKE_IGDB_PORT, host);
  console.log(`IGDB simulado em http://${host}:${String(FAKE_IGDB_PORT)}`);
}
