/**
 * Caso de uso da sincronização com a Steam (ADR-064). Só sugere: grava entradas de staging e
 * tempo por fonte pelas RPCs do dono; nunca toca em status, conclusões, notas ou XP.
 */
import { SteamError, type OwnedGame, type SteamPort } from './client.ts';
import { parseSteamProfile } from './profile.ts';

export type SteamFailure =
  | 'invalid_profile'
  | 'profile_not_found'
  | 'profile_private'
  | 'unavailable'
  | 'rate_limited'
  | 'not_configured'
  | 'not_connected';

export class SteamRequestError extends Error {
  readonly code: SteamFailure;
  constructor(code: SteamFailure) {
    super(code);
    this.name = 'SteamRequestError';
    this.code = code;
  }
}

export interface StagedSteamEntry {
  id: string;
  title: string;
  store: 'steam';
  ref_source: 'STEAM';
  ref_id: string;
  playtime_seconds: string;
  last_played_at: string | null;
  /** Sugestão do tipo (demo, programa…) pelo título; o dono confirma na revisão. */
  app_type?: 'DEMO' | 'PROGRAM' | 'SOUNDTRACK';
}

export interface SteamSyncDeps {
  /** `null` = sem chave neste ambiente. */
  steam: SteamPort | null;
  allow(): Promise<boolean>;
  /** Conta Steam do usuário, se já conectada. */
  account(): Promise<{ id: string; steamId: string } | null>;
  connect(steamId: string): Promise<{ id: string }>;
  recordError(accountId: string, code: string): Promise<void>;
  stage(accountId: string, entries: StagedSteamEntry[]): Promise<unknown>;
  /** Tempo das últimas 2 semanas de cada jogo do lote (id = appid). */
  stageRecent?(accountId: string, items: { id: string; seconds: number }[]): Promise<void>;
  /** Liga appids a jogos do catálogo por referência externa exata (via IGDB `external_games`). */
  linkCatalog(appids: string[]): Promise<void>;
  /** Nível e idade da conta (só leitura). */
  saveProfile?(accountId: string, level: number | null, createdAt: string | null): Promise<void>;
  recordHealth(ok: boolean, code?: string): Promise<void>;
}

export const STAGE_BATCH = 500;

/** Tempo das últimas 2 semanas por appid, para `import_set_recent_playtime`. */
export function toRecentItems(games: OwnedGame[]): { id: string; seconds: number }[] {
  return games.map((game) => ({ id: String(game.appid), seconds: game.playtime2WeeksSeconds }));
}

/** O título sugere demo, programa ou trilha? Só sugestão: nada muda sem o dono (ADR-069). */
export function appTypeHint(title: string): StagedSteamEntry['app_type'] {
  if (/\b(demo|playtest)\b/i.test(title)) {
    return 'DEMO';
  }
  if (/\b(soundtrack|ost)\b/i.test(title)) {
    return 'SOUNDTRACK';
  }
  if (/\b(dedicated server|sdk|benchmark)\b/i.test(title)) {
    return 'PROGRAM';
  }
  return undefined;
}

export function toEntries(games: OwnedGame[]): StagedSteamEntry[] {
  return games.map((game) => ({
    id: String(game.appid),
    title: game.name,
    store: 'steam',
    ref_source: 'STEAM',
    ref_id: String(game.appid),
    playtime_seconds: String(game.playtimeSeconds),
    last_played_at: game.lastPlayedAt,
    ...(appTypeHint(game.name) ? { app_type: appTypeHint(game.name) } : {}),
  }));
}

async function guarded<T>(deps: SteamSyncDeps, call: () => Promise<T>): Promise<T> {
  try {
    const value = await call();
    await deps.recordHealth(true);
    return value;
  } catch (error) {
    if (error instanceof SteamError) {
      await deps.recordHealth(false, error.code);
      throw new SteamRequestError(error.code === 'rate_limited' ? 'rate_limited' : 'unavailable');
    }
    throw error;
  }
}

/** Conectar: resolve o perfil, cria a conta (sem senha, só o SteamID64) e já lê a biblioteca. */
export async function connectSteam(deps: SteamSyncDeps, profile: unknown) {
  if (!deps.steam) {
    throw new SteamRequestError('not_configured');
  }
  const ref = parseSteamProfile(profile);
  if (!ref) {
    throw new SteamRequestError('invalid_profile');
  }
  if (!(await deps.allow())) {
    throw new SteamRequestError('rate_limited');
  }
  const steam = deps.steam;
  const steamId =
    ref.kind === 'id' ? ref.steamId : await guarded(deps, () => steam.resolveVanity(ref.vanity));
  if (!steamId) {
    throw new SteamRequestError('profile_not_found');
  }
  const account = await deps.connect(steamId);
  return readLibrary(deps, steam, account.id, steamId);
}

/** Sincronizar agora: relê a biblioteca da conta já conectada. */
export async function syncSteam(deps: SteamSyncDeps) {
  if (!deps.steam) {
    throw new SteamRequestError('not_configured');
  }
  const account = await deps.account();
  if (!account) {
    throw new SteamRequestError('not_connected');
  }
  if (!(await deps.allow())) {
    throw new SteamRequestError('rate_limited');
  }
  return readLibrary(deps, deps.steam, account.id, account.steamId);
}

async function readLibrary(
  deps: SteamSyncDeps,
  steam: SteamPort,
  accountId: string,
  steamId: string,
) {
  let games: OwnedGame[] | null;
  try {
    games = await guarded(deps, () => steam.ownedGames(steamId));
  } catch (error) {
    if (error instanceof SteamRequestError) {
      await deps.recordError(accountId, error.code);
    }
    throw error;
  }
  if (games === null) {
    await deps.recordError(accountId, 'profile_private');
    throw new SteamRequestError('profile_private');
  }
  const entries = toEntries(games);
  if (entries.length > 0) {
    await deps.linkCatalog(entries.map((entry) => entry.ref_id));
  }
  let summary: unknown = null;
  for (let start = 0; start < entries.length; start += STAGE_BATCH) {
    summary = await deps.stage(accountId, entries.slice(start, start + STAGE_BATCH));
    if (deps.stageRecent) {
      await deps.stageRecent(accountId, toRecentItems(games.slice(start, start + STAGE_BATCH)));
    }
  }
  // Nível e idade da conta: complemento, nunca bloqueia a leitura.
  if (deps.saveProfile) {
    try {
      const info = await steam.playerInfo(steamId);
      if (info.level !== null || info.createdAt !== null) {
        await deps.saveProfile(accountId, info.level, info.createdAt);
      }
    } catch {
      // Fonte instável ou perfil fechado: o painel só não mostra o nível.
    }
  }
  return { accountId, games: entries.length, summary };
}
