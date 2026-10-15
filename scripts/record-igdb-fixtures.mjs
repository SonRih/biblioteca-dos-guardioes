// Grava respostas reais do IGDB como fixtures dos testes (ADR-041), sem rede no CI.
//
// Só local: lê IGDB_CLIENT_ID/IGDB_CLIENT_SECRET de supabase/.env.local e grava
// em supabase/functions/tests/fixtures/igdb/. Os arquivos guardam só as
// respostas da API (nunca o token nem as credenciais). Usa as mesmas consultas
// do adaptador (supabase/functions/_shared/igdb/fields.ts).
//
//   node scripts/record-igdb-fixtures.mjs
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';

import { gameQuery, searchQuery } from '../supabase/functions/_shared/igdb/fields.ts';

const OUT = 'supabase/functions/tests/fixtures/igdb';

/** Buscas usadas nos testes de matching e no IGDB simulado do E2E. */
const SEARCHES = [
  'Resident Evil 4',
  'The Crew',
  'The Crew Motorfest',
  'Batman: Arkham Origins',
  'Just Cause 3',
  'Pokemon',
];

/** Jogos importados nos testes (RE4 2005 e 2023, Just Cause 3, Arkham Origins; Motorfest e Blackgate no E2E). */
const GAMES = ['974', '132181', '8187', '2003', '234256', '7689'];

function readEnv(path) {
  const env = {};
  for (const line of readFileSync(path, 'utf8').split(/\r?\n/)) {
    const index = line.indexOf('=');
    if (index > 0 && !line.trimStart().startsWith('#')) {
      env[line.slice(0, index).trim()] = line.slice(index + 1).trim();
    }
  }
  return env;
}

function slug(term) {
  return term
    .normalize('NFD')
    .replace(/\p{M}/gu, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');
}

const env = readEnv('supabase/.env.local');
const clientId = env.IGDB_CLIENT_ID;
const clientSecret = env.IGDB_CLIENT_SECRET;
if (!clientId || !clientSecret) {
  console.error('Defina IGDB_CLIENT_ID e IGDB_CLIENT_SECRET em supabase/.env.local.');
  process.exit(1);
}

const tokenResponse = await fetch('https://id.twitch.tv/oauth2/token', {
  method: 'POST',
  headers: { 'content-type': 'application/x-www-form-urlencoded' },
  body: new URLSearchParams({
    client_id: clientId,
    client_secret: clientSecret,
    grant_type: 'client_credentials',
  }),
});
if (!tokenResponse.ok) {
  console.error(`Token recusado (HTTP ${tokenResponse.status}). Confira as credenciais.`);
  process.exit(1);
}
const { access_token: token } = await tokenResponse.json();

async function query(body) {
  // Respeita o limite do IGDB (4 req/s).
  await new Promise((resolve) => setTimeout(resolve, 300));
  const response = await fetch('https://api.igdb.com/v4/games', {
    method: 'POST',
    headers: {
      'client-id': clientId,
      authorization: `Bearer ${token}`,
      accept: 'application/json',
    },
    body,
  });
  if (!response.ok) {
    throw new Error(`IGDB respondeu HTTP ${response.status}`);
  }
  return response.json();
}

mkdirSync(OUT, { recursive: true });
for (const term of SEARCHES) {
  const games = await query(searchQuery(term));
  writeFileSync(`${OUT}/search-${slug(term)}.json`, `${JSON.stringify(games, null, 2)}\n`);
  console.log(`busca "${term}": ${games.length} jogos`);
}
for (const id of GAMES) {
  const games = await query(gameQuery(id));
  writeFileSync(`${OUT}/game-${id}.json`, `${JSON.stringify(games, null, 2)}\n`);
  console.log(`jogo ${id}: ${games[0]?.name ?? 'não encontrado'}`);
}
