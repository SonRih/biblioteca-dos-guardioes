// Biblioteca grande (Fase 14.3C) — SÓ para o Supabase local ou do CI (pnpm library:load).
//
// Cria o usuário biblioteca-grande@guardioes.local com 1.500 jogos importados, 300 conclusões, 50
// companheiros e 2.000 sessões; mede, como ele e pelo PostgREST, as RPCs das telas que crescem com a
// biblioteca (Biblioteca, Estatísticas, Revisar o que entrou, Zerados); e, se a Steam simulada estiver
// no ar, conecta o perfil de carga (1.474 apps) pela Edge Function `steam-sync` e mede o tempo total,
// a revisão da importação e o "importar tudo".
//
// Imprime tabelas em Markdown (p50/p95 e linhas devolvidas). Recusa qualquer URL que não seja local.
// Rodar de novo recria o usuário.

import { execSync } from 'node:child_process';
import { randomBytes } from 'node:crypto';

import { createClient } from '@supabase/supabase-js';

const EMAIL = 'biblioteca-grande@guardioes.local';
// Senha gerada a cada execução: o usuário é recriado e só este script entra com ela.
// Sufixo fixo garante letra e dígito (política de senha do Auth: letters_digits).
const PASSWORD = `${randomBytes(18).toString('base64url')}Aa1`;
const GAMES = 1500;
const COMPLETIONS = 300;
const COMPANIONS = 50;
const SESSIONS = 2000;
const RUNS = Number(process.env.LOAD_RUNS ?? 7);
const STEAM_BIG_ID = '76561198000000005';
const PAGE = 500;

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

let seed = 1474;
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
  for (let index = 0; index < rows.length; index += 500) {
    must(await admin.from(table).insert(rows.slice(index, index + 500)), `${what} (${index})`);
  }
}

async function seedLoad(admin, userId) {
  const platforms = must(
    await admin.from('platforms').select('id').is('owner_user_id', null),
    'plataformas',
  ).map((p) => p.id);
  const genres = must(await admin.from('genres').select('id'), 'gêneros').map((g) => g.id);

  const games = Array.from({ length: GAMES }, (_, index) => ({
    id: uuidv7(),
    title: `Biblioteca Grande ${String(index + 1).padStart(4, '0')} ${pick(['Knight', 'Legend', 'Saga', 'Quest', 'Tales'])}`,
    first_release_on: `${String(1990 + Math.floor(random() * 36))}-01-01`,
    first_release_precision: 'YEAR',
  }));
  await insertBatches(admin, 'games', games, 'jogos');
  await insertBatches(
    admin,
    'game_genres',
    games.map((g) => ({ game_id: g.id, genre_id: pick(genres), is_primary: true })),
    'gêneros',
  );
  const statuses = ['BACKLOG', 'BACKLOG', 'BACKLOG', 'PLAYING', 'ON_HOLD', 'DROPPED'];
  const userGames = games.map((g) => {
    const status = pick(statuses);
    return {
      id: uuidv7(),
      user_id: userId,
      game_id: g.id,
      status,
      hold_reason: status === 'ON_HOLD' ? 'TAKING_BREAK' : null,
      visibility: 'PRIVATE',
      origin: 'IMPORT',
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
    Array.from({ length: SESSIONS }, () => ({
      id: uuidv7(),
      user_id: userId,
      user_game_id: pick(userGames).id,
      local_date: dayBetween(2019, 2026),
      tz: 'America/Sao_Paulo',
      duration_seconds: 600 + Math.floor(random() * 3 * 3600),
      origin: 'MANUAL',
    })),
    'sessões',
  );
  const companions = Array.from({ length: COMPANIONS }, (_, index) => ({
    id: uuidv7(),
    user_id: userId,
    name: `Companheiro ${String(index + 1).padStart(2, '0')}`,
  }));
  await insertBatches(admin, 'companions', companions, 'companheiros');
  const completions = Array.from({ length: COMPLETIONS }, () => {
    const day = dayBetween(2018, 2026);
    return {
      id: uuidv7(),
      user_id: userId,
      user_game_id: pick(userGames).id,
      completed_on: day,
      date_precision: 'DAY',
      mode: random() > 0.6 ? 'COOP_ONLINE' : 'SOLO',
      duration_seconds: random() > 0.3 ? 3600 * (2 + Math.floor(random() * 60)) : null,
      rating: random() > 0.3 ? 1 + Math.floor(random() * 10) : null,
      visibility: 'PRIVATE',
      origin: 'IMPORT',
    };
  });
  await insertBatches(admin, 'game_completions', completions, 'conclusões');
  await insertBatches(
    admin,
    'completion_participants',
    completions
      .filter((c) => c.mode !== 'SOLO')
      .map((c) => ({
        id: uuidv7(),
        user_id: userId,
        completion_id: c.id,
        kind: 'GUEST',
        display_name: pick(companions).name,
      })),
    'participantes',
  );
}

function percentile(times, p) {
  const sorted = [...times].sort((a, b) => a - b);
  return Math.round(sorted[Math.min(sorted.length - 1, Math.ceil(p * sorted.length) - 1)]);
}

/** Cada chamada devolve `{ rows }` (quantas linhas a tela recebeu) ou lança. */
async function timed(name, call, runs = RUNS) {
  const first = await call(); // aquecimento
  const times = [];
  for (let run = 0; run < runs; run++) {
    const start = performance.now();
    await call();
    times.push(performance.now() - start);
  }
  return { name, p50: percentile(times, 0.5), p95: percentile(times, 0.95), rows: first.rows };
}

const count = (data) =>
  Array.isArray(data) ? data.length : data && typeof data === 'object' ? '1 objeto' : '—';

/** A biblioteca inteira, como a tela pede: uma chamada (antes) ou páginas de 500 (depois). */
async function wholeLibrary(client) {
  const first = await client.rpc('my_library', { p_limit: PAGE });
  if (first.error) {
    // Antes da 14.3C: my_library() sem parâmetros, uma chamada só.
    const all = must(await client.rpc('my_library'), 'my_library');
    return { rows: all.length, requests: 1 };
  }
  let rows = first.data.length;
  let requests = 1;
  let last = first.data.at(-1);
  while (last && requests < 20) {
    const page = must(
      await client.rpc('my_library', {
        p_limit: PAGE,
        p_after_created_at: last.created_at,
        p_after_id: last.user_game_id,
      }),
      'my_library (página)',
    );
    requests += 1;
    rows += page.length;
    last = page.length === PAGE ? page.at(-1) : undefined;
  }
  return { rows, requests };
}

async function measure(client, userId) {
  const year = new Date().getUTCFullYear();
  const rpc = (name, args) => async () => ({
    rows: count(must(await client.rpc(name, args), name)),
  });
  const results = [];
  let library;
  results.push(
    await timed('Biblioteca: a biblioteca inteira (my_library)', async () => {
      library = await wholeLibrary(client);
      return { rows: `${library.rows} em ${library.requests} pedido(s)` };
    }),
  );
  results.push(
    await timed(
      'Biblioteca: busca "grande 07" (search_games)',
      rpc('search_games', { p_query: 'grande 07' }),
    ),
  );
  results.push(
    await timed('Revisar o que entrou (review_items, 1ª página)', async () => {
      const data = must(
        await client.rpc('review_items', { p_filter: 'all', p_limit: 500, p_offset: 0 }),
        'review_items',
      );
      return { rows: `${data.items?.length ?? '?'} de ${data.total ?? '?'}` };
    }),
  );
  results.push(
    await timed('Zerados (game_completions do dono)', async () => {
      const data = must(
        await client
          .from('game_completions')
          .select(
            'id, user_game_id, completed_on, user_game:user_games!inner(id, game:games(title))',
          )
          .eq('user_id', userId)
          .is('deleted_at', null)
          .limit(5000),
        'zerados',
      );
      return { rows: data.length };
    }),
  );
  const stats = {
    'Estatísticas: panorama (vida)': ['stats_overview', {}],
    'Estatísticas: tempo (mês, ano)': [
      'stats_playtime',
      { p_bucket: 'month', p_from: `${year}-01-01`, p_to: `${year}-12-31` },
    ],
    'Estatísticas: conclusões (ano, vida)': ['stats_completions', { p_bucket: 'year' }],
    'Estatísticas: plataformas das conclusões': [
      'stats_completions_platforms',
      { p_detail: 'specific' },
    ],
    'Estatísticas: distribuição (gênero × jogos)': [
      'stats_distribution',
      { p_dimension: 'genre', p_measure: 'games' },
    ],
    'Estatísticas: mais jogados': ['stats_rankings', { p_kind: 'top_games_by_time' }],
    'Estatísticas: mais rejogados': ['stats_rankings', { p_kind: 'most_replayed' }],
    'Estatísticas: backlog e pausas': ['stats_backlog', {}],
    'Estatísticas: mapa de atividade (ano)': ['activity_heatmap', { p_year: year }],
    'Estatísticas: marcos': ['journey_milestones', {}],
    'Estatísticas: retrospectiva do ano': ['year_recap', { p_year: year }],
    'Estatísticas: valor da biblioteca': ['stats_library_value', {}],
    'Estatísticas: lista de um número (total)': ['stats_completion_games', { p_group: 'total' }],
    'Salão dos Heróis (list_companions)': ['list_companions', {}],
  };
  for (const [label, [name, args]] of Object.entries(stats)) {
    results.push(await timed(label, rpc(name, args)));
  }
  return results;
}

async function measureSteam(url, client, session) {
  const health = await fetch('http://127.0.0.1:54398/health').catch(() => null);
  if (!health?.ok) {
    return [
      { name: 'steam-sync (1.474 apps)', p50: '—', p95: '—', rows: 'Steam simulada fora do ar' },
    ];
  }
  const call = async (body) => {
    const start = performance.now();
    const response = await fetch(`${url}/functions/v1/steam-sync`, {
      method: 'POST',
      headers: {
        authorization: `Bearer ${session.access_token}`,
        'content-type': 'application/json',
      },
      body: JSON.stringify(body),
    });
    const json = await response.json().catch(() => ({}));
    return { ms: Math.round(performance.now() - start), status: response.status, json };
  };
  const results = [];
  const connect = await call({ action: 'connect', profile: STEAM_BIG_ID });
  const account = must(
    await client.from('integration_accounts').select('id').eq('source', 'STEAM').single(),
    'conta steam',
  );
  const summary = must(
    await client.rpc('import_summary', { p_account_id: account.id }),
    'import_summary',
  );
  results.push({
    name: 'steam-sync connect + leitura (1.474 apps, 1ª vez)',
    p50: connect.ms,
    p95: connect.ms,
    rows: `HTTP ${connect.status} · ${connect.json.status ?? '?'} · ${JSON.stringify(summary?.total ?? summary?.counts ?? '').slice(0, 60)}`,
  });
  const again = await call({ action: 'sync' });
  results.push({
    name: 'steam-sync sync (de novo, 1.474 apps)',
    p50: again.ms,
    p95: again.ms,
    rows: `HTTP ${again.status} · ${again.json.status ?? '?'}${again.json.code ? ` (${again.json.code})` : ''}`,
  });
  results.push(
    await timed('Importação: revisão (import_review, 1ª página de 100)', async () => {
      const data = must(
        await client.rpc('import_review', {
          p_account_id: account.id,
          p_filter: 'unmatched',
          p_limit: 100,
          p_offset: 0,
        }),
        'import_review',
      );
      return { rows: data.length };
    }),
  );
  const start = performance.now();
  const accepted = await client.rpc('import_accept', {
    p_account_id: account.id,
    p_status: 'BACKLOG',
  });
  results.push({
    name: 'Importação: importar tudo (import_accept, 1.474)',
    p50: Math.round(performance.now() - start),
    p95: '—',
    rows: accepted.error
      ? `erro: ${accepted.error.message}`
      : `${accepted.data?.created ?? '?'} criados`,
  });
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
      user_metadata: { username: 'carga_biblioteca', display_name: 'Carga' },
    }),
    'criar usuário de carga',
  );
  const seeded = performance.now();
  await seedLoad(admin, user.id);
  console.log(
    `Seed: ${GAMES} jogos, ${COMPLETIONS} conclusões, ${COMPANIONS} companheiros, ${SESSIONS} sessões em ${Math.round(performance.now() - seeded)} ms`,
  );

  const client = createClient(url, anonKey, options);
  const { session } = must(
    await client.auth.signInWithPassword({ email: EMAIL, password: PASSWORD }),
    'entrar',
  );
  const results = [
    ...(await measure(client, user.id)),
    ...(await measureSteam(url, client, session)),
  ];

  console.log(
    `\n### Biblioteca grande — ${process.env.LOAD_LABEL ?? 'medição'} (${RUNS} rodadas)\n`,
  );
  console.log('| Tela / RPC | p50 (ms) | p95 (ms) | Linhas devolvidas |');
  console.log('|---|---|---|---|');
  for (const row of results) {
    console.log(`| ${row.name} | ${String(row.p50)} | ${String(row.p95)} | ${String(row.rows)} |`);
  }
}

main().catch((error) => {
  console.error(error instanceof Error ? error.message : error);
  process.exitCode = 1;
});
