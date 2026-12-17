/**
 * Cliente da Steam Web API (ADR-064). A chave (`STEAM_WEB_API_KEY`) só existe no servidor
 * e nunca é registrada em log. Respostas são validadas; falhas viram códigos estáveis.
 */

export type SteamErrorCode = 'unavailable' | 'rate_limited' | 'unauthorized';

export class SteamError extends Error {
  readonly code: SteamErrorCode;
  constructor(code: SteamErrorCode) {
    super(code);
    this.name = 'SteamError';
    this.code = code;
  }
}

export interface OwnedGame {
  appid: number;
  name: string;
  playtimeSeconds: number;
  /** Últimas 2 semanas (`playtime_2weeks`); 0 quando não jogou nesse período. */
  playtime2WeeksSeconds: number;
  lastPlayedAt: string | null;
}

export interface SteamPort {
  /** SteamID64 do nome personalizado, ou `null` se não existe. */
  resolveVanity(vanity: string): Promise<string | null>;
  /** Jogos da conta; `null` quando os detalhes de jogos estão privados. */
  ownedGames(steamId: string): Promise<OwnedGame[] | null>;
  /** Nível e data de criação da conta (só leitura; sem avatar nem nome). */
  playerInfo(steamId: string): Promise<SteamPlayerInfo>;
}

export interface SteamPlayerInfo {
  level: number | null;
  /** ISO 8601; `null` quando o perfil esconde a data. */
  createdAt: string | null;
}

export const STEAM_API_URL = 'https://api.steampowered.com';

const LOCAL_HOSTS = new Set(['127.0.0.1', 'localhost', 'host.docker.internal']);

/** Como o IGDB: http só em host local (Steam simulada no CI), nunca com a chave em texto aberto. */
export function resolveSteamEndpoint(override: string | undefined, fallback = STEAM_API_URL) {
  if (!override) {
    return fallback;
  }
  let url: URL;
  try {
    url = new URL(override);
  } catch {
    return fallback;
  }
  if (url.protocol === 'https:' || (url.protocol === 'http:' && LOCAL_HOSTS.has(url.hostname))) {
    return override.replace(/\/+$/, '');
  }
  return fallback;
}

export interface SteamClientOptions {
  apiUrl: string;
  key: string;
  fetch: typeof fetch;
  sleep: (ms: number) => Promise<void>;
  timeoutMs: number;
}

const MAX_RETRY_AFTER_MS = 2000;

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value);

export function parseOwnedGames(payload: unknown): OwnedGame[] | null {
  if (!isRecord(payload) || !isRecord(payload.response)) {
    throw new SteamError('unavailable');
  }
  const games = payload.response.games;
  if (games === undefined) {
    // Perfil com "detalhes de jogos" privados (ou conta sem jogos): a Steam devolve `{}`.
    return null;
  }
  if (!Array.isArray(games)) {
    throw new SteamError('unavailable');
  }
  const result: OwnedGame[] = [];
  const seen = new Set<number>();
  for (const item of games) {
    if (!isRecord(item) || typeof item.appid !== 'number' || !Number.isInteger(item.appid)) {
      continue;
    }
    if (item.appid <= 0 || seen.has(item.appid)) {
      continue;
    }
    seen.add(item.appid);
    const name = typeof item.name === 'string' ? item.name.trim().slice(0, 300) : '';
    const minutes =
      typeof item.playtime_forever === 'number' && Number.isFinite(item.playtime_forever)
        ? Math.min(Math.max(Math.floor(item.playtime_forever), 0), 6_000_000)
        : 0;
    const recent =
      typeof item.playtime_2weeks === 'number' && Number.isFinite(item.playtime_2weeks)
        ? Math.min(Math.max(Math.floor(item.playtime_2weeks), 0), 6_000_000)
        : 0;
    const last = typeof item.rtime_last_played === 'number' ? item.rtime_last_played : 0;
    result.push({
      appid: item.appid,
      name: name || `App ${String(item.appid)}`,
      playtimeSeconds: minutes * 60,
      playtime2WeeksSeconds: recent * 60,
      lastPlayedAt: last > 946684800 ? new Date(last * 1000).toISOString() : null,
    });
  }
  return result;
}

export class SteamClient implements SteamPort {
  private readonly options: SteamClientOptions;

  constructor(options: SteamClientOptions) {
    this.options = options;
  }

  private async get(path: string, params: Record<string, string>): Promise<unknown> {
    const url = new URL(`${this.options.apiUrl}${path}`);
    url.searchParams.set('key', this.options.key);
    for (const [name, value] of Object.entries(params)) {
      url.searchParams.set(name, value);
    }
    let retried = false;
    for (;;) {
      let response: Response;
      try {
        response = await this.options.fetch(url, {
          headers: { accept: 'application/json' },
          signal: AbortSignal.timeout(this.options.timeoutMs),
        });
      } catch {
        throw new SteamError('unavailable');
      }
      if ((response.status === 429 || response.status >= 500) && !retried) {
        // Uma nova tentativa com espera curta (backoff limitado); depois desiste.
        retried = true;
        const after = Number(response.headers.get('retry-after'));
        await this.options.sleep(
          Number.isFinite(after) && after > 0 ? Math.min(after * 1000, MAX_RETRY_AFTER_MS) : 500,
        );
        continue;
      }
      if (response.status === 429) {
        throw new SteamError('rate_limited');
      }
      if (response.status === 401 || response.status === 403) {
        throw new SteamError('unauthorized');
      }
      if (!response.ok) {
        throw new SteamError('unavailable');
      }
      try {
        return (await response.json()) as unknown;
      } catch {
        throw new SteamError('unavailable');
      }
    }
  }

  async resolveVanity(vanity: string): Promise<string | null> {
    const payload = await this.get('/ISteamUser/ResolveVanityURL/v0001/', { vanityurl: vanity });
    if (!isRecord(payload) || !isRecord(payload.response)) {
      throw new SteamError('unavailable');
    }
    const { success, steamid } = payload.response;
    if (success === 1 && typeof steamid === 'string' && /^7656119\d{10}$/.test(steamid)) {
      return steamid;
    }
    if (success === 42) {
      return null;
    }
    throw new SteamError('unavailable');
  }

  async ownedGames(steamId: string): Promise<OwnedGame[] | null> {
    const payload = await this.get('/IPlayerService/GetOwnedGames/v0001/', {
      steamid: steamId,
      include_appinfo: '1',
      include_played_free_games: '1',
      format: 'json',
    });
    return parseOwnedGames(payload);
  }

  async playerInfo(steamId: string): Promise<SteamPlayerInfo> {
    const [level, summary] = await Promise.all([
      this.get('/IPlayerService/GetSteamLevel/v1/', { steamid: steamId }),
      this.get('/ISteamUser/GetPlayerSummaries/v0002/', { steamids: steamId }),
    ]);
    return parsePlayerInfo(level, summary);
  }
}

export function parsePlayerInfo(levelPayload: unknown, summaryPayload: unknown): SteamPlayerInfo {
  let level: number | null = null;
  if (isRecord(levelPayload) && isRecord(levelPayload.response)) {
    const value = levelPayload.response.player_level;
    level =
      typeof value === 'number' && Number.isInteger(value) && value >= 0 && value <= 10000
        ? value
        : null;
  }
  let createdAt: string | null = null;
  if (isRecord(summaryPayload) && isRecord(summaryPayload.response)) {
    const players: unknown = summaryPayload.response.players;
    const player: unknown = Array.isArray(players) ? (players[0] as unknown) : null;
    const stamp = isRecord(player) ? player.timecreated : null;
    // Entre 2003 (a Steam nasceu) e agora.
    if (typeof stamp === 'number' && stamp > 1_041_379_200 && stamp * 1000 <= Date.now()) {
      createdAt = new Date(stamp * 1000).toISOString();
    }
  }
  return { level, createdAt };
}
