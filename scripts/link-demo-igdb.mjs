// Vincula os jogos do seed de demonstração ao IGDB — SÓ para o Supabase local.
//
// Depois de `pnpm seed:demo`, os jogos de catálogo do demo têm capas da Steam e
// nenhuma referência externa. Este script procura cada um no IGDB (por id
// conhecido ou busca com o mesmo matching do app: título idêntico, o ano
// desempata) e, com a sua confirmação, grava a referência e os dados reais
// (capa, banner, data com precisão, gêneros e plataformas) no próprio jogo,
// como uma curadoria faria. Jogos manuais do demo não são tocados (servem para
// mostrar a sugestão de vínculo no app).
//
// Credenciais do IGDB: supabase/.env.local (nunca impressas). Recusa qualquer
// Supabase que não seja o local.
//
//   pnpm link:demo-igdb          pergunta jogo a jogo
//   pnpm link:demo-igdb --yes    aceita sozinho só quando há exatamente uma sugestão
import { execSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { createInterface } from 'node:readline/promises';

import { createClient } from '@supabase/supabase-js';

import { linkSuggestions } from '../supabase/functions/_shared/catalog/matching.ts';
import { gameQuery, searchQuery } from '../supabase/functions/_shared/igdb/fields.ts';
import { toCandidate, toGame } from '../supabase/functions/_shared/igdb/mapper.ts';

/** Ids do IGDB já conferidos para a biblioteca do dono (o resto vem da busca). */
const KNOWN = {
  'Just Cause 3': '8187',
  'Batman: Arkham Origins': '2003',
  'The Crew Motorfest': '234256',
  'Green Hell': '101461',
  'Borderlands 2': '1011',
};

const AUTO = process.argv.includes('--yes');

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

function localStatus() {
  const output = execSync('pnpm exec supabase status -o json', { encoding: 'utf8' });
  const status = JSON.parse(output.slice(output.indexOf('{')));
  const url = new URL(status.API_URL);
  if (!['127.0.0.1', 'localhost'].includes(url.hostname)) {
    throw new Error(`Recusado: ${url.origin} não é o Supabase local.`);
  }
  return { url: status.API_URL, serviceKey: status.SERVICE_ROLE_KEY };
}

function must(result, what) {
  if (result.error) {
    throw new Error(`${what}: ${result.error.message ?? JSON.stringify(result.error)}`);
  }
  return result.data;
}

/** O mínimo para confiar na resposta (o app valida tudo com Zod; aqui é ferramenta local). */
function games(raw) {
  if (!Array.isArray(raw)) {
    throw new Error('resposta inesperada do IGDB');
  }
  return raw.filter(
    (game) => Number.isInteger(game?.id) && typeof game?.name === 'string' && game.name.trim(),
  );
}

async function igdbClient() {
  const env = readEnv('supabase/.env.local');
  const clientId = env.IGDB_CLIENT_ID;
  const clientSecret = env.IGDB_CLIENT_SECRET;
  if (!clientId || !clientSecret) {
    throw new Error('Defina IGDB_CLIENT_ID e IGDB_CLIENT_SECRET em supabase/.env.local.');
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
    throw new Error(`Token recusado (HTTP ${tokenResponse.status}). Confira as credenciais.`);
  }
  const { access_token: token } = await tokenResponse.json();
  return async (body) => {
    // Limite do IGDB: 4 req/s.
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
    return games(await response.json());
  };
}

async function main() {
  const { url, serviceKey } = localStatus();
  const admin = createClient(url, serviceKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  const query = await igdbClient();
  const ask = AUTO ? null : createInterface({ input: process.stdin, output: process.stdout });

  // Jogos de catálogo do demo ainda sem referência do IGDB.
  const demo = must(
    await admin.auth.admin.listUsers({ perPage: 1000 }),
    'listar usuários',
  ).users.find((user) => user.email === 'demo@guardioes.local');
  if (!demo) {
    throw new Error('Rode pnpm seed:demo antes.');
  }
  const rows = must(
    await admin
      .from('user_games')
      .select(
        'game:games(id, title, owner_user_id, first_release_on, refs:game_external_refs(source))',
      )
      .eq('user_id', demo.id)
      .is('deleted_at', null),
    'ler a biblioteca do demo',
  );
  const targets = rows
    .map((row) => row.game)
    .filter(
      (game) => game.owner_user_id === null && !game.refs.some((ref) => ref.source === 'IGDB'),
    );

  const dimensions = {
    platforms: new Map(
      must(
        await admin.from('platforms').select('id, igdb_id').not('igdb_id', 'is', null),
        'plataformas',
      ).map((row) => [row.igdb_id, row.id]),
    ),
    genres: new Map(
      must(
        await admin.from('genres').select('id, igdb_id').not('igdb_id', 'is', null),
        'gêneros',
      ).map((row) => [row.igdb_id, row.id]),
    ),
  };

  let linked = 0;
  for (const game of targets) {
    const year = game.first_release_on ? Number(game.first_release_on.slice(0, 4)) : undefined;
    let externalId = KNOWN[game.title];
    if (!externalId) {
      const candidates = (await query(searchQuery(game.title))).map(toCandidate);
      const suggestions = linkSuggestions(game.title, candidates, year);
      if (suggestions.length === 0) {
        console.log(`– ${game.title}: nada idêntico no IGDB; fica como está.`);
        continue;
      }
      if (suggestions.length > 1 && AUTO) {
        console.log(`– ${game.title}: ${suggestions.length} opções; rode sem --yes para escolher.`);
        continue;
      }
      const options = suggestions
        .map((candidate, index) => {
          const when = candidate.firstRelease.date?.slice(0, 4) ?? '?';
          return `${String(index + 1)}) ${candidate.title} (${when}, ${candidate.kind}, IGDB ${candidate.externalId})`;
        })
        .join('  ');
      if (AUTO) {
        externalId = suggestions[0].externalId;
        console.log(`✓ ${game.title} → ${options}`);
      } else {
        const answer = (
          await ask.question(`${game.title}: ${options}  [número / Enter pula] `)
        ).trim();
        const chosen = suggestions[Number(answer) - 1];
        if (!chosen) {
          console.log('  pulado.');
          continue;
        }
        externalId = chosen.externalId;
      }
    }

    const [raw] = await query(gameQuery(externalId));
    if (!raw) {
      console.log(`– ${game.title}: IGDB ${externalId} não encontrado.`);
      continue;
    }
    const igdb = toGame(raw);
    const taken = must(
      await admin
        .from('game_external_refs')
        .select('game_id')
        .eq('source', 'IGDB')
        .eq('external_id', externalId),
      'conferir referência',
    );
    if (taken.length > 0) {
      console.log(`– ${game.title}: IGDB ${externalId} já está em outro jogo do catálogo.`);
      continue;
    }

    must(
      await admin
        .from('games')
        .update({
          first_release_on: igdb.firstRelease.date,
          first_release_precision: igdb.firstRelease.precision,
          ...(igdb.coverUrl ? { cover_url: igdb.coverUrl } : {}),
          ...(igdb.bannerUrl ? { banner_url: igdb.bannerUrl } : {}),
        })
        .eq('id', game.id),
      `atualizar ${game.title}`,
    );
    must(
      await admin
        .from('game_external_refs')
        .insert({ game_id: game.id, source: 'IGDB', external_id: externalId, url: igdb.url }),
      `referência de ${game.title}`,
    );
    const genreIds = [
      ...new Set(igdb.genreExternalIds.flatMap((id) => dimensions.genres.get(id) ?? [])),
    ];
    if (genreIds.length > 0) {
      must(await admin.from('game_genres').delete().eq('game_id', game.id), 'limpar gêneros');
      must(
        await admin.from('game_genres').insert(
          genreIds.map((genreId, index) => ({
            game_id: game.id,
            genre_id: genreId,
            is_primary: index === 0,
          })),
        ),
        `gêneros de ${game.title}`,
      );
    }
    const platformIds = [
      ...new Set(igdb.platformExternalIds.flatMap((id) => dimensions.platforms.get(id) ?? [])),
    ];
    if (platformIds.length > 0) {
      must(
        await admin.from('game_platforms').delete().eq('game_id', game.id),
        'limpar plataformas',
      );
      must(
        await admin
          .from('game_platforms')
          .insert(platformIds.map((platformId) => ({ game_id: game.id, platform_id: platformId }))),
        `plataformas de ${game.title}`,
      );
    }
    linked += 1;
    console.log(`  ${game.title} ← IGDB ${externalId} (${igdb.firstRelease.date ?? 'sem data'})`);
  }

  ask?.close();
  console.log(`Pronto: ${String(linked)} de ${String(targets.length)} jogos vinculados ao IGDB.`);
}

main().catch((error) => {
  console.error(error instanceof Error ? error.message : error);
  process.exitCode = 1;
});
