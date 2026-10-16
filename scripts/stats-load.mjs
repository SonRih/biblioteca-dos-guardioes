// Carga e medição das estatísticas — SÓ para o Supabase local (pnpm stats:load).
//
// Cria o usuário carga@guardioes.local com uma biblioteca grande (centenas de
// jogos, milhares de sessões, conclusões, eventos de status e momentos entre
// 2016 e 2026) e mede o tempo das RPCs de estatística chamadas como ele, pelo
// PostgREST (rede local incluída). Imprime p50/p95 por RPC (doc 18 §7).
//
// Recusa qualquer URL que não seja local. Rodar de novo recria o usuário.

import { execSync } from 'node:child_process';
import { randomBytes } from 'node:crypto';

import { createClient } from '@supabase/supabase-js';

const EMAIL = 'carga@guardioes.local';
const PASSWORD = 'carga-estatisticas-123';
const GAMES = 400;
const SESSIONS = 8000;
const COMPLETIONS = 600;
const MOMENTS = 400;
const RUNS = 25;

function uuidv7(now = Date.now()) {
  const bytes = randomBytes(16);
  let time = BigInt(now);
  for (let index = 5; index >= 0; index--) {
    bytes[index] = Number(time & 0xffn);
    time >>= 8n;
  }
  bytes[6] = (bytes[6] & 0x0f) | 0x70;
  bytes[8] = (bytes[8] & 0x3f) | 0x80;
  const hex = bytes.toString('hex');
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
}

function must(result, what) {
  if (result.error) {
    throw new Error(`${what}: ${result.error.message ?? JSON.stringify(result.error)}`);
  }
  return result.data;
}

function localStatus() {
  const output = execSync('pnpm exec supabase status -o json', { encoding: 'utf8' });
  const status = JSON.parse(output.slice(output.indexOf('{')));
  const url = new URL(status.API_URL);
  if (!['127.0.0.1', 'localhost'].includes(url.hostname)) {
    throw new Error(`Recusado: ${url.origin} não é o Supabase local.`);
  }
  return { url: status.API_URL, anonKey: status.ANON_KEY, serviceKey: status.SERVICE_ROLE_KEY };
}

// Pseudoaleatório determinístico (resultados comparáveis entre execuções).
let seed = 42;
const random = () => {
  seed = (seed * 1103515245 + 12345) % 2147483648;
  return seed / 2147483648;
};
const pick = (list) => list[Math.floor(random() * list.length)];
const dayBetween = (fromYear, toYear) => {
  const from = Date.UTC(fromYear, 0, 1);
  const to = Math.min(Date.UTC(toYear, 11, 31), Date.now() - 86_400_000);
  return new Date(from + random() * (to - from)).toISOString().slice(0, 10);
};

async function insertBatches(admin, table, rows, what) {
  for (let index = 0; index < rows.length; index += 1000) {
    must(
      await admin.from(table).insert(rows.slice(index, index + 1000)),
      `${what} (${String(index)})`,
    );
  }
}

async function seedLoad(admin, userId) {
  const platforms = must(
    await admin.from('platforms').select('id').is('parent_id', null),
    'plataformas',
  ).map((p) => p.id);
  const genres = must(await admin.from('genres').select('id'), 'gêneros').map((g) => g.id);

  const games = Array.from({ length: GAMES }, (_, index) => ({
    id: uuidv7(),
    title: `Carga ${String(index + 1).padStart(3, '0')}`,
    first_release_on: `${String(1990 + Math.floor(random() * 36))}-01-01`,
    first_release_precision: 'YEAR',
  }));
  await insertBatches(admin, 'games', games, 'jogos');
  await insertBatches(
    admin,
    'game_genres',
    games
      .filter(() => random() > 0.1)
      .map((g) => ({ game_id: g.id, genre_id: pick(genres), is_primary: true })),
    'gêneros dos jogos',
  );

  const statuses = ['BACKLOG', 'PLAYING', 'COMPLETED', 'ON_HOLD', 'DROPPED'];
  const userGames = games.map((g) => {
    const status = pick(statuses);
    return {
      id: uuidv7(),
      user_id: userId,
      game_id: g.id,
      status: status === 'COMPLETED' ? 'PLAYING' : status,
      hold_reason: status === 'ON_HOLD' ? 'TAKING_BREAK' : null,
      tracking_mode: random() > 0.85 ? 'OPEN_ENDED' : 'STORY',
      visibility: 'PRIVATE',
    };
  });
  await insertBatches(admin, 'user_games', userGames, 'biblioteca');
  await insertBatches(
    admin,
    'user_game_platforms',
    userGames.map((ug) => ({
      id: uuidv7(),
      user_id: userId,
      user_game_id: ug.id,
      platform_id: pick(platforms),
    })),
    'plataformas da biblioteca',
  );

  await insertBatches(
    admin,
    'game_sessions',
    Array.from({ length: SESSIONS }, () => {
      const day = dayBetween(2016, 2026);
      const hour = Math.floor(random() * 24);
      return {
        id: uuidv7(),
        user_id: userId,
        user_game_id: pick(userGames).id,
        local_date: day,
        tz: 'America/Sao_Paulo',
        started_at: random() > 0.5 ? `${day}T${String(hour).padStart(2, '0')}:00:00-03:00` : null,
        duration_seconds: 600 + Math.floor(random() * 4 * 3600),
        platform_id: random() > 0.5 ? pick(platforms) : null,
        origin: random() > 0.9 ? 'IMPORT' : 'MANUAL',
      };
    }),
    'sessões',
  );

  const precisions = ['DAY', 'DAY', 'DAY', 'MONTH', 'YEAR', 'UNKNOWN'];
  await insertBatches(
    admin,
    'game_completions',
    Array.from({ length: COMPLETIONS }, () => {
      const precision = pick(precisions);
      const day = dayBetween(2010, 2026);
      return {
        id: uuidv7(),
        user_id: userId,
        user_game_id: pick(userGames).id,
        completed_on:
          precision === 'UNKNOWN'
            ? null
            : precision === 'DAY'
              ? day
              : precision === 'MONTH'
                ? `${day.slice(0, 7)}-01`
                : `${day.slice(0, 4)}-01-01`,
        date_precision: precision,
        mode: random() > 0.8 ? 'COOP_ONLINE' : 'SOLO',
        duration_seconds: random() > 0.4 ? 3600 * (5 + Math.floor(random() * 60)) : null,
        visibility: 'PRIVATE',
      };
    }),
    'conclusões',
  );

  await insertBatches(
    admin,
    'user_game_status_events',
    userGames.flatMap((ug) =>
      Array.from({ length: 4 }, () => ({
        id: uuidv7(),
        user_id: userId,
        user_game_id: ug.id,
        from_status: 'BACKLOG',
        to_status: pick(['PLAYING', 'ON_HOLD', 'BACKLOG', 'DROPPED']),
        hold_reason: null,
        local_date: dayBetween(2016, 2026),
        date_precision: 'DAY',
      })).map((event) => ({
        ...event,
        hold_reason: event.to_status === 'ON_HOLD' ? 'WAITING_GROUP' : null,
      })),
    ),
    'eventos de status',
  );

  await insertBatches(
    admin,
    'game_moments',
    Array.from({ length: MOMENTS }, () => ({
      id: uuidv7(),
      user_id: userId,
      user_game_id: pick(userGames).id,
      type: random() > 0.8 ? 'MILESTONE' : 'MOMENT',
      title: 'Momento de carga',
      occurred_on: dayBetween(2016, 2026),
      date_precision: 'DAY',
      visibility: 'PRIVATE',
    })),
    'momentos',
  );
  return {
    games: GAMES,
    sessions: SESSIONS,
    completions: COMPLETIONS,
    statusEvents: GAMES * 5,
    moments: MOMENTS,
  };
}

async function measure(client) {
  const year = new Date().getUTCFullYear();
  const calls = {
    'stats_overview (ano)': () =>
      client.rpc('stats_overview', { p_from: `${year}-01-01`, p_to: `${year}-12-31` }),
    'stats_overview (vida)': () => client.rpc('stats_overview', {}),
    'stats_playtime (mês, ano)': () =>
      client.rpc('stats_playtime', {
        p_bucket: 'month',
        p_from: `${year}-01-01`,
        p_to: `${year}-12-31`,
      }),
    'stats_playtime (ano, vida)': () => client.rpc('stats_playtime', { p_bucket: 'year' }),
    'stats_completions (mês, vida)': () => client.rpc('stats_completions', { p_bucket: 'month' }),
    'stats_distribution (gênero × tempo)': () =>
      client.rpc('stats_distribution', { p_dimension: 'genre', p_measure: 'playtime' }),
    'stats_distribution (plataforma × jogos)': () =>
      client.rpc('stats_distribution', { p_dimension: 'platform', p_measure: 'games' }),
    'stats_rankings (top jogos, vida)': () =>
      client.rpc('stats_rankings', { p_kind: 'top_games_by_time' }),
    'stats_backlog (24 meses)': () => client.rpc('stats_backlog', {}),
    'activity_heatmap (ano)': () => client.rpc('activity_heatmap', { p_year: year }),
    journey_milestones: () => client.rpc('journey_milestones', {}),
    'year_recap (ano)': () => client.rpc('year_recap', { p_year: year }),
  };
  const results = [];
  for (const [name, call] of Object.entries(calls)) {
    must(await call(), name); // aquecimento
    const times = [];
    for (let run = 0; run < RUNS; run++) {
      const start = performance.now();
      must(await call(), name);
      times.push(performance.now() - start);
    }
    times.sort((a, b) => a - b);
    const at = (p) => times[Math.min(times.length - 1, Math.ceil(p * times.length) - 1)];
    results.push({ rpc: name, p50: Math.round(at(0.5)), p95: Math.round(at(0.95)) });
  }
  return results;
}

async function main() {
  const { url, anonKey, serviceKey } = localStatus();
  const options = { auth: { persistSession: false, autoRefreshToken: false } };
  const admin = createClient(url, serviceKey, options);

  const existing = must(await admin.auth.admin.listUsers({ perPage: 1000 }), 'listar usuários');
  for (const user of existing.users.filter((candidate) => candidate.email === EMAIL)) {
    must(await admin.auth.admin.deleteUser(user.id), 'apagar usuário de carga antigo');
  }
  const { user } = must(
    await admin.auth.admin.createUser({
      email: EMAIL,
      password: PASSWORD,
      email_confirm: true,
      user_metadata: { username: 'carga_stats', display_name: 'Carga' },
    }),
    'criar usuário de carga',
  );
  const volume = await seedLoad(admin, user.id);

  const client = createClient(url, anonKey, options);
  must(await client.auth.signInWithPassword({ email: EMAIL, password: PASSWORD }), 'entrar');
  const results = await measure(client);

  console.log(`Volume: ${JSON.stringify(volume)}`);
  console.log('| RPC | p50 (ms) | p95 (ms) |');
  console.log('|---|---|---|');
  for (const row of results) {
    console.log(`| ${row.rpc} | ${String(row.p50)} | ${String(row.p95)} |`);
  }
}

main().catch((error) => {
  console.error(error instanceof Error ? error.message : error);
  process.exitCode = 1;
});
