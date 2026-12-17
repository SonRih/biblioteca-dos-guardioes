/**
 * Loja da Steam (`store.steampowered.com/api/appdetails`, ADR-069): preço em BRL, tipo do produto,
 * sistemas suportados, desenvolvedora e publicadora. Público e sem chave, mas NÃO documentado
 * oficialmente: tratado como fonte instável (uma app por requisição, intervalo mínimo entre
 * chamadas, espera em 429, resposta validada, falha calma).
 */

import { cleanText } from './text.ts';

export type StoreErrorCode = 'unavailable' | 'rate_limited';

export class StoreError extends Error {
  readonly code: StoreErrorCode;
  constructor(code: StoreErrorCode) {
    super(code);
    this.name = 'StoreError';
    this.code = code;
  }
}

export type AppType = 'GAME' | 'DEMO' | 'PROGRAM' | 'DLC' | 'SOUNDTRACK' | 'OTHER';

export interface SteamAppInfo {
  status: 'OK' | 'NO_PRICE' | 'NOT_FOUND';
  appType: AppType | null;
  isFree: boolean | null;
  currency: string | null;
  /** Em reais (não em centavos). */
  amount: number | null;
  regular: number | null;
  discount: number | null;
  developers: string[];
  publishers: string[];
  windows: boolean | null;
  mac: boolean | null;
  linux: boolean | null;
}

export interface SteamStorePort {
  appDetails(appid: string): Promise<SteamAppInfo>;
}

export const STEAM_STORE_URL = 'https://store.steampowered.com';
const LOCAL_HOSTS = new Set(['127.0.0.1', 'localhost', 'host.docker.internal']);

/** http só em host local (Steam simulada no CI); senão volta ao endereço oficial. */
export function resolveStoreEndpoint(override: string | undefined, fallback = STEAM_STORE_URL) {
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

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value);

const TYPES: Record<string, AppType> = {
  game: 'GAME',
  demo: 'DEMO',
  dlc: 'DLC',
  music: 'SOUNDTRACK',
  application: 'PROGRAM',
  tool: 'PROGRAM',
};

export function mapAppType(type: unknown): AppType | null {
  if (typeof type !== 'string') {
    return null;
  }
  return TYPES[type.toLowerCase()] ?? 'OTHER';
}

function names(value: unknown): string[] {
  if (!Array.isArray(value)) {
    return [];
  }
  const result: string[] = [];
  for (const item of value) {
    if (typeof item !== 'string') {
      continue;
    }
    const name = cleanText(item, 120);
    if (name && !result.includes(name)) {
      result.push(name);
    }
    if (result.length >= 10) {
      break;
    }
  }
  return result;
}

const cents = (value: unknown): number | null =>
  typeof value === 'number' && Number.isFinite(value) && value >= 0 && value < 1e9
    ? Math.round(value) / 100
    : null;

const flag = (value: unknown): boolean | null => (typeof value === 'boolean' ? value : null);

/** `appdetails` → informação normalizada. Estrutura inesperada = fonte instável. */
export function parseAppDetails(appid: string, payload: unknown): SteamAppInfo {
  if (!isRecord(payload)) {
    throw new StoreError('unavailable');
  }
  const entry = payload[appid];
  if (!isRecord(entry) || typeof entry.success !== 'boolean') {
    throw new StoreError('unavailable');
  }
  if (!entry.success || !isRecord(entry.data)) {
    return {
      status: 'NOT_FOUND',
      appType: null,
      isFree: null,
      currency: null,
      amount: null,
      regular: null,
      discount: null,
      developers: [],
      publishers: [],
      windows: null,
      mac: null,
      linux: null,
    };
  }
  const data = entry.data;
  const platforms = isRecord(data.platforms) ? data.platforms : {};
  const base = {
    appType: mapAppType(data.type),
    developers: names(data.developers),
    publishers: names(data.publishers),
    windows: flag(platforms.windows),
    mac: flag(platforms.mac),
    linux: flag(platforms.linux),
  };
  const overview = isRecord(data.price_overview) ? data.price_overview : null;
  const final = overview ? cents(overview.final) : null;
  if (overview && final !== null) {
    const initial = cents(overview.initial);
    const discount =
      typeof overview.discount_percent === 'number' &&
      overview.discount_percent >= 0 &&
      overview.discount_percent <= 100
        ? Math.round(overview.discount_percent)
        : null;
    const currency =
      typeof overview.currency === 'string' && /^[A-Z]{3}$/.test(overview.currency)
        ? overview.currency
        : null;
    return {
      ...base,
      status: 'OK',
      isFree: data.is_free === true,
      currency,
      amount: final,
      regular: initial,
      discount,
    };
  }
  if (data.is_free === true) {
    return {
      ...base,
      status: 'OK',
      isFree: true,
      currency: 'BRL',
      amount: 0,
      regular: null,
      discount: null,
    };
  }
  return {
    ...base,
    status: 'NO_PRICE',
    isFree: data.is_free === false ? false : null,
    currency: null,
    amount: null,
    regular: null,
    discount: null,
  };
}

export interface SteamStoreOptions {
  baseUrl: string;
  country: string;
  fetch: typeof fetch;
  sleep: (ms: number) => Promise<void>;
  now: () => number;
  timeoutMs: number;
  /** Intervalo mínimo entre requisições (a Steam tolera cerca de 1 por segundo). */
  minIntervalMs: number;
}

const MAX_RETRY_AFTER_MS = 3000;

export class SteamStoreClient implements SteamStorePort {
  private readonly options: SteamStoreOptions;
  private lastAt = 0;

  constructor(options: SteamStoreOptions) {
    this.options = options;
  }

  private async pace(): Promise<void> {
    const wait = this.lastAt + this.options.minIntervalMs - this.options.now();
    if (wait > 0) {
      await this.options.sleep(wait);
    }
    this.lastAt = this.options.now();
  }

  async appDetails(appid: string): Promise<SteamAppInfo> {
    if (!/^[0-9]{1,12}$/.test(appid)) {
      throw new StoreError('unavailable');
    }
    const url = new URL(`${this.options.baseUrl}/api/appdetails`);
    url.searchParams.set('appids', appid);
    url.searchParams.set('cc', this.options.country.toLowerCase());
    url.searchParams.set('l', 'portuguese');
    url.searchParams.set('filters', 'price_overview,basic,platforms');
    let retried = false;
    for (;;) {
      await this.pace();
      let response: Response;
      try {
        response = await this.options.fetch(url, {
          headers: { accept: 'application/json' },
          signal: AbortSignal.timeout(this.options.timeoutMs),
        });
      } catch {
        throw new StoreError('unavailable');
      }
      if (response.status === 429 || response.status === 403) {
        if (retried) {
          throw new StoreError('rate_limited');
        }
        retried = true;
        const after = Number(response.headers.get('retry-after'));
        await this.options.sleep(
          Number.isFinite(after) && after > 0 ? Math.min(after * 1000, MAX_RETRY_AFTER_MS) : 1500,
        );
        continue;
      }
      if (!response.ok) {
        throw new StoreError('unavailable');
      }
      let payload: unknown;
      try {
        payload = (await response.json()) as unknown;
      } catch {
        throw new StoreError('unavailable');
      }
      return parseAppDetails(appid, payload);
    }
  }
}
