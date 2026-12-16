// Dados de demonstração — SÓ para o Supabase local (pnpm seed:demo).
//
// Cria o usuário demo (demo@guardioes.local / guardiao-demo-123) com a
// biblioteca real do dono do produto, para ver a interface com dados. Nunca é
// migration nem roda no CI; recusa qualquer URL que não seja local.
//
// O catálogo entra pela service role (papel de curadoria/importação); tudo que
// é do usuário entra pelas RPCs com a sessão dele, como no app (RLS aplicada).
// As fontes de tempo STEAM/EPIC simulam o que uma integração gravaria.
//
// Rodar de novo recria o usuário demo do zero.

import { execSync } from 'node:child_process';
import { randomBytes } from 'node:crypto';
import zlib from 'node:zlib';

import { createClient } from '@supabase/supabase-js';

const EMAIL = 'demo@guardioes.local';
const PASSWORD = 'guardiao-demo-123';
const USERNAME = 'guardiao_demo';
// Amiga fictícia, claramente de exemplo (Fase 9.1C): só existe no Supabase local.
const FRIEND_EMAIL = 'bruna.exemplo@guardioes.local';
const FRIEND_USERNAME = 'exemplo_bruna';
const FRIEND_NAME = 'Bruna (exemplo)';

const steamCover = (appId) =>
  `https://cdn.cloudflare.steamstatic.com/steam/apps/${appId}/library_600x900.jpg`;
const steamBanner = (appId) =>
  `https://cdn.cloudflare.steamstatic.com/steam/apps/${appId}/library_hero.jpg`;

/**
 * A biblioteca do dono (docs/PROMPT-FASE-4.md). `steam` = app id da capa;
 * sem ele, a capa gerada (fallback). `manual` = cadastro manual do usuário.
 */
const LIBRARY = [
  {
    title: 'Tom Clancy’s The Division 2',
    year: 2019,
    steam: 2221490,
    genre: 'shooter',
    status: 'PLAYING',
    featured: 1,
    platforms: ['steam'],
    hours: 212,
  },
  {
    title: 'SOS OPS!',
    year: 2025,
    manual: true,
    status: 'PLAYING',
    featured: 2,
    platforms: ['steam'],
  },
  {
    title: 'The Crew Motorfest',
    year: 2023,
    steam: 2698940,
    genre: 'racing',
    status: 'PLAYING',
    featured: 3,
    platforms: ['steam'],
  },
  {
    title: 'Green Hell',
    year: 2019,
    steam: 815370,
    genre: 'simulator',
    status: 'COMPLETED',
    completion: {
      on: '2024-06-12',
      precision: 'DAY',
      hours: 32,
      notes: 'Zerado no modo história, sem guia.',
    },
    platforms: ['steam'],
    rating: 9,
  },
  {
    title: 'Just Cause 3',
    year: 2015,
    steam: 225540,
    genre: 'shooter',
    status: 'COMPLETED',
    completion: { on: '2023-08-01', precision: 'MONTH', hours: 27, kind: 'MAIN_PLUS_EXTRAS' },
    platforms: ['steam', 'epic'],
    favorite: true,
    rating: 8,
    sources: { STEAM: 20, EPIC: 10 },
  },
  {
    title: 'Alan Wake',
    year: 2010,
    steam: 108710,
    genre: 'adventure',
    status: 'COMPLETED',
    completion: { on: '2012-01-01', precision: 'YEAR', hours: 14 },
    replays: [
      {
        on: '2024-03-01',
        precision: 'MONTH',
        hours: 11,
        mode: 'COOP_ONLINE',
        participants: ['Bruno'],
        notes: 'Rejogado com o Bruno, em chamada, antes do Alan Wake 2.',
      },
    ],
    platforms: ['steam'],
    favorite: true,
    rating: 9,
  },
  {
    title: 'Batman: Arkham Origins',
    year: 2013,
    steam: 209000,
    genre: 'hack-and-slash-beat-em-up',
    status: 'COMPLETED',
    completion: { on: null, precision: 'UNKNOWN' },
    platforms: ['steam'],
    rating: 7,
  },
  {
    title: 'Borderlands 2',
    year: 2012,
    steam: 49520,
    genre: 'shooter',
    status: 'ON_HOLD',
    holdReason: 'WAITING_GROUP',
    platforms: ['steam'],
  },
  {
    title: 'Counter-Strike 2',
    year: 2023,
    steam: 730,
    genre: 'shooter',
    status: 'PLAYING',
    tracking: 'OPEN_ENDED',
    platforms: ['steam'],
    hours: 640,
  },
  {
    title: 'Brawlhalla',
    year: 2017,
    steam: 291550,
    genre: 'fighting',
    status: 'PLAYING',
    tracking: 'OPEN_ENDED',
    platforms: ['steam'],
  },
  {
    title: 'Marvel Rivals',
    year: 2024,
    steam: 2767030,
    genre: 'shooter',
    status: 'PLAYING',
    tracking: 'OPEN_ENDED',
    platforms: ['steam'],
  },
  {
    title: 'Dying Light',
    year: 2015,
    steam: 239140,
    genre: 'adventure',
    status: 'BACKLOG',
    platforms: ['steam'],
  },
  {
    title: 'Injustice: Gods Among Us',
    year: 2013,
    steam: 242700,
    genre: 'fighting',
    status: 'BACKLOG',
    platforms: ['steam'],
  },
  {
    title: 'Left 4 Dead 2',
    year: 2009,
    steam: 550,
    genre: 'shooter',
    status: 'BACKLOG',
    platforms: ['steam'],
  },
  {
    title: 'Warhammer: Vermintide 2',
    year: 2018,
    steam: 552500,
    genre: 'hack-and-slash-beat-em-up',
    status: 'BACKLOG',
    platforms: ['steam'],
  },
  { title: 'skate.', year: 2025, manual: true, status: 'BACKLOG', platforms: ['steam'] },
  {
    title: 'Sniper Elite 5',
    year: 2022,
    steam: 1029690,
    genre: 'shooter',
    status: 'BACKLOG',
    platforms: ['steam'],
  },
];

/** UUID v7 (ADR-020): 48 bits de tempo + aleatório, versão 7, variante RFC 4122. */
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

async function main() {
  const { url, anonKey, serviceKey } = localStatus();
  const options = { auth: { persistSession: false, autoRefreshToken: false } };
  const admin = createClient(url, serviceKey, options);

  // Usuário demo, do zero.
  const existing = must(await admin.auth.admin.listUsers({ perPage: 1000 }), 'listar usuários');
  for (const user of existing.users.filter((candidate) =>
    [EMAIL, FRIEND_EMAIL].includes(candidate.email),
  )) {
    // Mesmo passo 1 da exclusão de conta (ADR-019): participações em conclusões alheias viram
    // REMOVED antes de apagar o perfil (senão o CHECK de `completion_participants` recusa).
    must(
      await admin.rpc('prepare_account_deletion', { p_user_id: user.id }),
      'anonimizar participações',
    );
    must(await admin.auth.admin.deleteUser(user.id), 'apagar usuário demo antigo');
  }
  const { user } = must(
    await admin.auth.admin.createUser({
      email: EMAIL,
      password: PASSWORD,
      email_confirm: true,
      user_metadata: { username: USERNAME, display_name: 'Guardião Demo' },
    }),
    'criar usuário demo',
  );
  must(
    await admin
      .from('user_settings')
      .update({
        timezone: 'America/Sao_Paulo',
        onboarding_completed_at: new Date().toISOString(),
        // Como o onboarding sugere: amigos veem a biblioteca e as conclusões (Fase 9.1C).
        profile_visibility: 'FRIENDS',
        library_visibility: 'FRIENDS',
        stats_visibility: 'FRIENDS',
        achievements_visibility: 'FRIENDS',
        default_game_visibility: 'FRIENDS',
        default_completion_visibility: 'FRIENDS',
      })
      .eq('user_id', user.id),
    'concluir onboarding',
  );

  const client = createClient(url, anonKey, options);
  must(await client.auth.signInWithPassword({ email: EMAIL, password: PASSWORD }), 'entrar');

  const platforms = new Map(
    must(await admin.from('platforms').select('id, slug'), 'plataformas').map((p) => [
      p.slug,
      p.id,
    ]),
  );
  const genres = new Map(
    must(await admin.from('genres').select('id, slug'), 'gêneros').map((g) => [g.slug, g.id]),
  );

  let added = 0;
  const userGames = new Map();
  const completions = new Map();
  // Inserido de trás para a frente: o primeiro da lista fica como o mais recente.
  for (const entry of [...LIBRARY].reverse()) {
    const stamp = Date.now();
    let gameId;
    if (entry.manual) {
      gameId = uuidv7(stamp);
      must(
        await client.rpc('create_manual_game', {
          p_game_id: gameId,
          p_title: entry.title,
          p_first_release_on: `${String(entry.year)}-01-01`,
          p_first_release_precision: 'YEAR',
        }),
        `cadastrar ${entry.title}`,
      );
    } else {
      // Catálogo: reaproveita se já existir com o mesmo título (não duplicar).
      const found = must(
        await admin
          .from('games')
          .select('id')
          .is('owner_user_id', null)
          .eq('title', entry.title)
          .limit(1),
        `procurar ${entry.title}`,
      );
      gameId = found[0]?.id;
      if (!gameId) {
        gameId = must(
          await admin
            .from('games')
            .insert({
              title: entry.title,
              first_release_on: `${String(entry.year)}-01-01`,
              first_release_precision: 'YEAR',
              cover_url: steamCover(entry.steam),
              banner_url: steamBanner(entry.steam),
              tracking_hint: entry.tracking ?? 'STORY',
            })
            .select('id')
            .single(),
          `catalogar ${entry.title}`,
        ).id;
        must(
          await admin
            .from('game_genres')
            .insert({ game_id: gameId, genre_id: genres.get(entry.genre), is_primary: true }),
          `gênero de ${entry.title}`,
        );
      }
    }

    const userGameId = uuidv7(stamp);
    const completionId = entry.completion ? uuidv7(stamp) : null;
    must(
      await client.rpc('add_to_library', {
        p_user_game_id: userGameId,
        p_game_id: gameId,
        p_status: entry.status,
        p_hold_reason: entry.holdReason ?? null,
        p_tracking_mode: entry.tracking ?? 'STORY',
        p_platform_ids: entry.platforms.map((slug) => platforms.get(slug)),
        p_completion_id: completionId,
        p_completed_on: entry.completion?.on ?? null,
        p_completed_precision: entry.completion?.precision ?? 'UNKNOWN',
      }),
      `adicionar ${entry.title}`,
    );
    userGames.set(entry.title, userGameId);

    // Detalhes da conclusão (mesmo id: edição) e replays, como no app (save_completion).
    const steam = platforms.get('steam');
    for (const [index, item] of [entry.completion, ...(entry.replays ?? [])].entries()) {
      if (!item) {
        continue;
      }
      const id = index === 0 ? completionId : uuidv7(stamp + index);
      must(
        await client.rpc('save_completion', {
          p_completion_id: id,
          p_user_game_id: userGameId,
          p_date_precision: item.precision,
          p_completed_on: item.on,
          p_kind: item.kind ?? 'MAIN',
          p_mode: item.mode ?? 'SOLO',
          p_platform_id: steam,
          p_duration_seconds: item.hours ? item.hours * 3600 : null,
          p_notes: item.notes ?? null,
          p_participants: item.participants ?? [],
          p_mark_completed: false,
        }),
        `conclusão ${String(index + 1)} de ${entry.title}`,
      );
      completions.set(`${entry.title}#${String(index + 1)}`, id);
    }

    if (entry.featured) {
      must(
        await client.rpc('set_featured', { p_user_game_id: userGameId, p_slot: entry.featured }),
        `destacar ${entry.title}`,
      );
    }
    if (entry.favorite || entry.rating) {
      must(
        await client
          .from('user_games')
          .update({ favorite: Boolean(entry.favorite), rating: entry.rating ?? null })
          .eq('id', userGameId),
        `favorito/nota de ${entry.title}`,
      );
    }
    if (entry.hours) {
      must(
        await client.rpc('set_manual_playtime', {
          p_user_game_id: userGameId,
          p_snapshot_id: uuidv7(stamp),
          p_total_seconds: entry.hours * 3600,
        }),
        `tempo de ${entry.title}`,
      );
    }
    for (const [source, hours] of Object.entries(entry.sources ?? {})) {
      must(
        await admin.from('playtime_snapshots').insert({
          id: uuidv7(stamp),
          user_id: user.id,
          user_game_id: userGameId,
          source,
          total_seconds: hours * 3600,
          origin: 'IMPORT',
        }),
        `tempo ${source} de ${entry.title}`,
      );
    }
    added += 1;
  }

  const journey = await seedJourney(client, user.id, userGames, completions, platforms);
  const history = await seedHistory(client, userGames, platforms);
  console.log(`Histórico para as estatísticas: ${history}.`);
  const lists = await seedCollections(client, userGames);
  const wishes = await seedWishlist(client, admin, platforms);
  console.log(`Wishlist: ${wishes}.`);
  console.log(`Listas: ${lists}.`);
  console.log(
    `Social: ${await seedSocial(admin, url, anonKey, client, userGames, completions, platforms)}.`,
  );
  console.log(
    `Demo pronto: ${String(added)} jogos para ${EMAIL} (senha: ${PASSWORD}); jornada: ${journey}.`,
  );
}

/**
 * PNG gerado aqui mesmo (sem material de terceiros): degradê com faixas, no
 * tom de cada jogo. Codificador mínimo: RGB 8 bits, filtro 0, zlib.
 */
function makePng(width, height, [r1, g1, b1], [r2, g2, b2], seed) {
  const row = width * 3 + 1;
  const raw = Buffer.alloc(row * height);
  for (let y = 0; y < height; y++) {
    raw[y * row] = 0;
    for (let x = 0; x < width; x++) {
      const t = (x / width + y / height) / 2;
      const band = Math.sin((x + y * 0.6 + seed * 37) / 23) > 0.92 ? 40 : 0;
      const offset = y * row + 1 + x * 3;
      raw[offset] = Math.min(255, Math.round(r1 + (r2 - r1) * t) + band);
      raw[offset + 1] = Math.min(255, Math.round(g1 + (g2 - g1) * t) + band);
      raw[offset + 2] = Math.min(255, Math.round(b1 + (b2 - b1) * t) + band);
    }
  }
  const chunk = (type, data) => {
    const length = Buffer.alloc(4);
    length.writeUInt32BE(data.length);
    const body = Buffer.concat([Buffer.from(type, 'ascii'), data]);
    const crc = Buffer.alloc(4);
    crc.writeUInt32BE(zlib.crc32(body));
    return Buffer.concat([length, body, crc]);
  };
  const header = Buffer.alloc(13);
  header.writeUInt32BE(width, 0);
  header.writeUInt32BE(height, 4);
  header[8] = 8; // bits por canal
  header[9] = 2; // RGB
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    chunk('IHDR', header),
    chunk('IDAT', zlib.deflateSync(raw, { level: 9 })),
    chunk('IEND', Buffer.alloc(0)),
  ]);
}

/** Dia local (America/Sao_Paulo) de `daysAgo` dias atrás. */
function localDay(daysAgo) {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: 'America/Sao_Paulo',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(new Date(Date.now() - daysAgo * 86_400_000));
}

/**
 * Jornada crível para os prints (Fase 5): sessões recentes, momentos e marcos,
 * conquistas manuais e capturas. Tudo pela sessão do usuário (RLS e grants).
 */
async function seedJourney(client, userId, userGames, completions, platforms) {
  const steam = platforms.get('steam');
  const id = () => uuidv7();
  const counts = { sessões: 0, momentos: 0, conquistas: 0, capturas: 0 };

  const sessions = [
    ['Tom Clancy’s The Division 2', 1, 2 * 3600, 'Incursão com a squad; faltou o último chefe.'],
    ['Tom Clancy’s The Division 2', 3, 90 * 60, 'Farm de exóticos.'],
    ['Tom Clancy’s The Division 2', 6, 3 * 3600, null],
    ['SOS OPS!', 2, 45 * 60, 'Primeira partida com a galera.'],
    ['SOS OPS!', 5, 70 * 60, null],
    ['Counter-Strike 2', 1, 100 * 60, 'Premier à noite.'],
  ];
  for (const [title, daysAgo, seconds, note] of sessions) {
    must(
      await client.from('game_sessions').insert({
        id: id(),
        user_game_id: userGames.get(title),
        local_date: localDay(daysAgo),
        tz: 'America/Sao_Paulo',
        duration_seconds: seconds,
        platform_id: steam,
        note,
      }),
      `sessão de ${title}`,
    );
    counts.sessões += 1;
  }

  const moments = [
    [
      'Alan Wake',
      'MOMENT',
      'O farol de Bright Falls',
      'A cena do farol na tempestade, de novo, agora em dupla.',
      '2024-03-01',
      'MONTH',
      'Alan Wake#2',
    ],
    [
      'Alan Wake',
      'MOMENT',
      'Primeira vez em Bright Falls',
      null,
      '2012-01-01',
      'YEAR',
      'Alan Wake#1',
    ],
    [
      'Green Hell',
      'FUNNY',
      'Comi a fruta errada',
      'Envenenado no primeiro dia. Clássico.',
      '2024-05-20',
      'DAY',
      null,
    ],
    [
      'Counter-Strike 2',
      'MILESTONE',
      'Cheguei a 15.000 no Premier',
      null,
      localDay(9).slice(0, 7) + '-01',
      'MONTH',
      null,
    ],
    [
      'Counter-Strike 2',
      'MILESTONE',
      '1.000 partidas competitivas',
      null,
      '2025-01-01',
      'YEAR',
      null,
    ],
    [
      'Batman: Arkham Origins',
      'MOMENT',
      'A luta contra o Exterminador',
      null,
      null,
      'UNKNOWN',
      null,
    ],
  ];
  const momentIds = new Map();
  for (const [title, type, momentTitle, body, on, precision, completionKey] of moments) {
    const momentId = id();
    must(
      await client.from('game_moments').insert({
        id: momentId,
        user_game_id: userGames.get(title),
        type,
        title: momentTitle,
        body,
        occurred_on: on,
        date_precision: precision,
        completion_id: completionKey ? completions.get(completionKey) : null,
      }),
      `momento de ${title}`,
    );
    momentIds.set(momentTitle, momentId);
    counts.momentos += 1;
  }

  const achievements = [
    [
      'Alan Wake',
      'Caçador de garrafas',
      'Todas as garrafas térmicas do episódio 1.',
      '2012-01-01',
      'YEAR',
    ],
    ['Green Hell', 'Sobrevivente', 'Terminei a história sem morrer de fome.', '2024-06-12', 'DAY'],
    ['Just Cause 3', 'Demolidor', null, '2023-08-01', 'MONTH'],
  ];
  for (const [title, name, description, on, precision] of achievements) {
    must(
      await client.from('user_game_achievements').insert({
        id: id(),
        user_game_id: userGames.get(title),
        custom_name: name,
        description,
        unlocked_on: on,
        date_precision: precision,
      }),
      `conquista de ${title}`,
    );
    counts.conquistas += 1;
  }

  // Capturas geradas localmente; sem miniatura (has_thumbnail = false), a
  // galeria usa o original — o app gera miniaturas só nos envios pela interface.
  const captures = [
    [
      'Alan Wake',
      'O farol, na segunda vez',
      [18, 32, 58],
      [212, 168, 92],
      '2024-03-01',
      'MONTH',
      { completion: 'Alan Wake#2' },
    ],
    [
      'Alan Wake',
      null,
      [12, 18, 30],
      [70, 110, 150],
      '2012-01-01',
      'YEAR',
      { moment: 'Primeira vez em Bright Falls' },
    ],
    [
      'Green Hell',
      'Abrigo no meio da selva',
      [16, 48, 20],
      [150, 190, 90],
      '2024-06-10',
      'DAY',
      { completion: 'Green Hell#1' },
    ],
    [
      'Just Cause 3',
      'Ponte pelos ares',
      [80, 30, 10],
      [250, 170, 60],
      '2023-08-01',
      'MONTH',
      { completion: 'Just Cause 3#1' },
    ],
    [
      'Counter-Strike 2',
      '15.000 no Premier',
      [20, 24, 40],
      [240, 166, 58],
      localDay(9).slice(0, 7) + '-01',
      'MONTH',
      { moment: 'Cheguei a 15.000 no Premier' },
    ],
  ];
  for (const [index, [title, caption, from, to, on, precision, link]] of captures.entries()) {
    const captureId = id();
    const png = makePng(960, 540, from, to, index);
    const path = `${userId}/captures/${captureId}.png`;
    must(
      await client.storage
        .from('captures')
        .upload(path, png, { contentType: 'image/png', upsert: false }),
      `arquivo da captura de ${title}`,
    );
    must(
      await client.from('captures').insert({
        id: captureId,
        user_game_id: userGames.get(title),
        mime_type: 'image/png',
        size_bytes: png.length,
        width: 960,
        height: 540,
        caption,
        taken_on: on,
        date_precision: precision,
        completion_id: link.completion ? completions.get(link.completion) : null,
        moment_id: link.moment ? momentIds.get(link.moment) : null,
      }),
      `captura de ${title}`,
    );
    counts.capturas += 1;
  }

  return Object.entries(counts)
    .map(([name, count]) => `${String(count)} ${name}`)
    .join(', ');
}

/**
 * Amiga fictícia "Bruna (exemplo)" (Fase 9.1C): amizade aceita, uma conclusão recente dela e
 * o replay real do Alan Wake em co-op com ela marcada e confirmada. Alimenta o feed, o Amigos e o
 * Hall com participantes nos prints. Tudo pelas RPCs, com a sessão de cada pessoa.
 */
async function seedSocial(admin, url, anonKey, client, userGames, completions, platforms) {
  const options = { auth: { persistSession: false, autoRefreshToken: false } };
  const password = randomBytes(18).toString('base64url');
  const { user: friend } = must(
    await admin.auth.admin.createUser({
      email: FRIEND_EMAIL,
      password,
      email_confirm: true,
      user_metadata: { username: FRIEND_USERNAME, display_name: FRIEND_NAME },
    }),
    'criar amiga de exemplo',
  );
  must(
    await admin
      .from('user_settings')
      .update({
        timezone: 'America/Sao_Paulo',
        onboarding_completed_at: new Date().toISOString(),
        profile_visibility: 'FRIENDS',
        library_visibility: 'FRIENDS',
        default_game_visibility: 'FRIENDS',
        default_completion_visibility: 'FRIENDS',
      })
      .eq('user_id', friend.id),
    'configurar amiga',
  );
  const friendClient = createClient(url, anonKey, options);
  must(
    await friendClient.auth.signInWithPassword({ email: FRIEND_EMAIL, password }),
    'entrar como amiga',
  );

  // Amizade: o demo pede, Bruna aceita.
  must(await client.rpc('request_friendship', { p_username: FRIEND_USERNAME }), 'pedir amizade');
  const request = must(
    await admin.from('friendships').select('id').eq('addressee_id', friend.id).single(),
    'achar o pedido',
  );
  must(
    await friendClient.rpc('respond_friendship', { p_friendship_id: request.id, p_accept: true }),
    'aceitar amizade',
  );

  // Conclusão recente da Bruna (jogo do catálogo que o demo também tem).
  const catalog = must(
    await admin
      .from('games')
      .select('id')
      .is('owner_user_id', null)
      .eq('title', 'Brawlhalla')
      .limit(1),
    'jogo do catálogo',
  );
  const friendGame = uuidv7();
  must(
    await admin.from('user_games').insert({
      id: friendGame,
      user_id: friend.id,
      game_id: catalog[0].id,
      server_seq: 0,
      visibility: 'FRIENDS',
      status: 'PLAYING',
    }),
    'jogo da amiga',
  );
  must(
    await friendClient.rpc('save_completion', {
      p_completion_id: uuidv7(),
      p_user_game_id: friendGame,
      p_date_precision: 'DAY',
      p_completed_on: localDay(1),
      p_mode: 'COOP_ONLINE',
      p_visibility: 'FRIENDS',
    }),
    'conclusão da amiga',
  );

  // O demo não inventa conclusões para o dono (docs 15 e 17): a Bruna é marcada no replay REAL do
  // Alan Wake em co-op (já existente, com o Bruno por nome) e confirma a participação.
  const replayId = completions.get('Alan Wake#2');
  const replay = LIBRARY.find((entry) => entry.title === 'Alan Wake')?.replays?.[0];
  if (!replayId || !replay) {
    throw new Error('replay do Alan Wake não encontrado no demo');
  }
  must(
    await client.rpc('save_completion', {
      p_completion_id: replayId,
      p_user_game_id: userGames.get('Alan Wake'),
      p_date_precision: replay.precision,
      p_completed_on: replay.on,
      p_mode: replay.mode,
      p_platform_id: platforms.get('steam'),
      p_duration_seconds: replay.hours * 3600,
      p_notes: replay.notes,
      p_participants: replay.participants,
      p_mark_completed: false,
      p_friend_ids: [friend.id],
    }),
    'marcar a amiga no replay do Alan Wake',
  );
  const invites = must(await friendClient.rpc('my_participation_invites'), 'convites');
  for (const invite of invites) {
    must(
      await friendClient.rpc('respond_participation', {
        p_participant_id: invite.participant_id,
        p_accept: true,
      }),
      'confirmar participação',
    );
  }
  return `${FRIEND_NAME} (@${FRIEND_USERNAME}) é amiga (de exemplo), concluiu um jogo ontem e confirmou a participação no replay do Alan Wake em co-op`;
}

main().catch((error) => {
  console.error(error instanceof Error ? error.message : error);
  process.exitCode = 1;
});

/** Gerador determinístico (mulberry32): o demo sai igual a cada `seed:demo`. */
function seeded(seed) {
  let a = seed;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Quando cada jogo foi jogado (só os jogados de fato): [título, plataforma, de, até, peso]. */
const PLAY_WINDOWS = [
  ['Tom Clancy’s The Division 2', 'steam', '2024-01-01', null, 3],
  ['Counter-Strike 2', 'steam', '2024-01-01', null, 2],
  ['Green Hell', 'steam', '2024-04-10', '2024-06-12', 5],
  ['Marvel Rivals', 'steam', '2025-01-05', null, 1],
  ['Brawlhalla', 'steam', '2025-06-01', null, 1],
  ['The Crew Motorfest', 'steam', '2026-03-01', null, 2],
];

/**
 * Sessões de 2024 até dez dias atrás, só nos jogos que o dono jogou de fato
 * (doc 15/17), com horário de início na maioria. Nada de conclusão, pausa ou
 * abandono inventado: o volume de estatística fica no usuário de carga
 * (`pnpm stats:load`), não no demo dos prints.
 */
async function seedHistory(client, userGames, platforms) {
  const random = seeded(2026);
  const sessions = [];
  const last = localDay(10);
  for (let day = new Date('2024-01-02T12:00:00Z'); ; day = new Date(day.getTime() + 86_400_000)) {
    const date = day.toISOString().slice(0, 10);
    if (date > last) {
      break;
    }
    const weekend = day.getUTCDay() === 0 || day.getUTCDay() === 6;
    if (random() > (weekend ? 0.45 : 0.22)) {
      continue;
    }
    const open = PLAY_WINDOWS.filter(([, , from, to]) => date >= from && (!to || date <= to));
    const total = open.reduce((sum, window) => sum + window[4], 0);
    let roll = random() * total;
    const [title, platform] = open.find((window) => (roll -= window[4]) < 0) ?? open[0];
    const seconds = (30 + Math.floor(random() * (weekend ? 240 : 150))) * 60;
    const withStart = random() < 0.8;
    const hour = weekend ? 10 + Math.floor(random() * 12) : 19 + Math.floor(random() * 4);
    const started = new Date(
      `${date}T${String(hour).padStart(2, '0')}:${random() < 0.5 ? '00' : '30'}:00-03:00`,
    );
    sessions.push({
      id: uuidv7(started.getTime()),
      user_game_id: userGames.get(title),
      local_date: date,
      tz: 'America/Sao_Paulo',
      started_at: withStart ? started.toISOString() : null,
      ended_at: withStart ? new Date(started.getTime() + seconds * 1000).toISOString() : null,
      duration_seconds: seconds,
      platform_id: platforms.get(platform),
    });
  }
  for (let index = 0; index < sessions.length; index += 500) {
    must(
      await client.from('game_sessions').insert(sessions.slice(index, index + 500)),
      'sessões do histórico',
    );
  }

  return `${String(sessions.length)} sessões`;
}

/**
 * Listas do demo (Fase 7A): só organização, pelo caminho do app (RLS e RPCs).
 * Não mudam status nem criam conclusões (ADR-012).
 */
async function seedCollections(client, userGames) {
  const lists = [
    {
      name: 'No radar',
      description: 'Jogos que chamaram minha atenção.',
      games: ['Sniper Elite 5', 'Dying Light', 'Injustice: Gods Among Us', 'skate.'],
    },
    {
      name: 'Jogos para jogar com a squad',
      description: 'Co-op e partidas com a galera.',
      games: [
        'Tom Clancy’s The Division 2',
        'Borderlands 2',
        'Left 4 Dead 2',
        'Warhammer: Vermintide 2',
        'SOS OPS!',
      ],
    },
    { name: 'Me salve', description: null, games: ['Counter-Strike 2', 'Brawlhalla'] },
  ];
  for (const [index, list] of lists.entries()) {
    const collectionId = uuidv7();
    must(
      await client.from('collections').insert({
        id: collectionId,
        name: list.name,
        description: list.description,
        sort_order: index,
      }),
      `lista ${list.name}`,
    );
    for (const title of list.games) {
      must(
        await client.rpc('add_to_collection', {
          p_entry_id: uuidv7(),
          p_collection_id: collectionId,
          p_user_game_id: userGames.get(title),
        }),
        `${title} em ${list.name}`,
      );
    }
  }
  return String(lists.length);
}

/**
 * Wishlist do demo (Fase 7B): jogos de catálogo fora da biblioteca, preços
 * manuais (ADR-034). Um na faixa, um fora dela e um ainda sem lançamento.
 */
async function seedWishlist(client, admin, platforms) {
  const wishes = [
    {
      title: 'Hollow Knight: Silksong',
      steam: 1030300,
      release: ['2025-09-04', 'DAY'],
      item: {
        priority: 1,
        accept_price_min: 40,
        accept_price_max: 60,
        current_price_amount: 54.99,
      },
    },
    {
      title: 'Hades II',
      steam: 1145350,
      release: ['2025-09-25', 'DAY'],
      item: {
        priority: 2,
        accept_price_max: 50,
        current_price_amount: 88.99,
        lowest_price_amount: 61.19,
        lowest_price_on: '2025-11-27',
        lowest_price_store: 'Steam',
      },
    },
    {
      title: 'The Witcher 4',
      steam: null,
      release: ['2027-01-01', 'YEAR'],
      item: { priority: 1, accept_price_max: 150, note: 'Esperar as primeiras análises.' },
    },
  ];
  for (const wish of wishes) {
    const found = must(
      await admin
        .from('games')
        .select('id')
        .is('owner_user_id', null)
        .eq('title', wish.title)
        .limit(1),
      `procurar ${wish.title}`,
    );
    const gameId =
      found[0]?.id ??
      must(
        await admin
          .from('games')
          .insert({
            title: wish.title,
            first_release_on: wish.release[0],
            first_release_precision: wish.release[1],
            cover_url: wish.steam ? steamCover(wish.steam) : null,
            tracking_hint: 'STORY',
          })
          .select('id')
          .single(),
        `catalogar ${wish.title}`,
      ).id;
    must(
      await client.from('wishlist_items').insert({
        id: uuidv7(),
        game_id: gameId,
        platform_id: platforms.get('steam'),
        current_price_checked_at: wish.item.current_price_amount ? new Date().toISOString() : null,
        ...wish.item,
      }),
      `wishlist ${wish.title}`,
    );
  }
  return String(wishes.length);
}
