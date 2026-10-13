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

import { createClient } from '@supabase/supabase-js';

const EMAIL = 'demo@guardioes.local';
const PASSWORD = 'guardiao-demo-123';
const USERNAME = 'guardiao_demo';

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
    completed: 2024,
    platforms: ['steam'],
    rating: 9,
  },
  {
    title: 'Just Cause 3',
    year: 2015,
    steam: 225540,
    genre: 'shooter',
    status: 'COMPLETED',
    completed: 2023,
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
    completed: null,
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
    completed: null,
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
  for (const user of existing.users.filter((candidate) => candidate.email === EMAIL)) {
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
      .update({ timezone: 'America/Sao_Paulo', onboarding_completed_at: new Date().toISOString() })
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
    const completed = entry.status === 'COMPLETED';
    must(
      await client.rpc('add_to_library', {
        p_user_game_id: userGameId,
        p_game_id: gameId,
        p_status: entry.status,
        p_hold_reason: entry.holdReason ?? null,
        p_tracking_mode: entry.tracking ?? 'STORY',
        p_platform_ids: entry.platforms.map((slug) => platforms.get(slug)),
        p_completion_id: completed ? uuidv7(stamp) : null,
        p_completed_on: completed && entry.completed ? `${String(entry.completed)}-01-01` : null,
        p_completed_precision: completed && entry.completed ? 'YEAR' : 'UNKNOWN',
      }),
      `adicionar ${entry.title}`,
    );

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
    if (entry.featured === 1) {
      // Última sessão do jogo principal: ontem à noite, 2 h.
      const end = new Date(Date.now() - 86_400_000);
      end.setUTCHours(1, 30, 0, 0);
      const start = new Date(end.getTime() - 2 * 3600_000);
      must(
        await client.from('game_sessions').insert({
          id: uuidv7(stamp),
          user_game_id: userGameId,
          local_date: new Date(end.getTime() - 3 * 3600_000).toISOString().slice(0, 10),
          tz: 'America/Sao_Paulo',
          started_at: start.toISOString(),
          ended_at: end.toISOString(),
          duration_seconds: 2 * 3600,
        }),
        `sessão de ${entry.title}`,
      );
    }
    added += 1;
  }

  console.log(`Demo pronto: ${String(added)} jogos para ${EMAIL} (senha: ${PASSWORD}).`);
}

main().catch((error) => {
  console.error(error instanceof Error ? error.message : error);
  process.exitCode = 1;
});
