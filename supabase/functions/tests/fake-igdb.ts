/**
 * IGDB e Twitch simulados (ADR-041) para a integração e o E2E, sem rede nem
 * credenciais reais: servem as respostas gravadas em fixtures/igdb.
 *
 * - POST /oauth2/token → token falso (exige client_id e client_secret).
 * - POST /v4/games → exige Client-ID e o token falso; `search "<termo>"` serve
 *   `search-<termo>.json`, `where id = N` serve `game-N.json` (sem arquivo: []).
 * - O termo "falha" responde 503 (fonte instável).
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
          if (slug(term) === 'falha') {
            send(503, '{"message":"unavailable"}');
            return;
          }
          send(200, fixture(`search-${slug(term)}`));
          return;
        }
        const id = /where id = (\d+)/.exec(body)?.[1];
        send(200, id ? fixture(`game-${id}`) : '[]');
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
