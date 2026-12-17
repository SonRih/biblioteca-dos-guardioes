/**
 * IsThereAnyDeal (API oficial, ADR-069): menor preço atual entre lojas e menor preço histórico.
 * A chave (`ITAD_API_KEY`) só existe no servidor e nunca é registrada em log. Atribuição obrigatória
 * no app ("Preços: IsThereAnyDeal"), sem afiliados: só o link oficial da loja ou da página do ITAD.
 * Respostas são validadas; estrutura inesperada vira "fonte instável".
 */
import { StoreError } from './steam-store.ts';
import { cleanText } from './text.ts';

export interface ItadGame {
  id: string;
  slug: string | null;
}

export interface ItadCurrent {
  /** Slug da loja (`gog`, `epic-game-store`…). */
  store: string;
  amount: number;
  regular: number | null;
  cut: number | null;
  currency: string;
  url: string | null;
}

export interface ItadLow {
  amount: number;
  currency: string;
  storeName: string | null;
  /** AAAA-MM-DD, quando a fonte informa. */
  on: string | null;
}

export interface ItadOverview {
  id: string;
  current: ItadCurrent | null;
  low: ItadLow | null;
}

export interface ItadPort {
  lookup(query: { appid?: string; title?: string }): Promise<ItadGame | null>;
  overview(ids: string[], country: string): Promise<Map<string, ItadOverview>>;
}

export const ITAD_API_URL = 'https://api.isthereanydeal.com';
const LOCAL_HOSTS = new Set(['127.0.0.1', 'localhost', 'host.docker.internal']);

export function resolveItadEndpoint(override: string | undefined, fallback = ITAD_API_URL) {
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

const ID = /^[A-Za-z0-9-]{1,64}$/;

/** Slug estável do nome da loja. */
export function shopSlug(name: string): string | null {
  const slug = name
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 40)
    .replace(/-+$/g, '');
  return slug || null;
}

function priceOf(value: unknown): { amount: number; currency: string } | null {
  if (!isRecord(value)) {
    return null;
  }
  const { amount, currency } = value;
  if (
    typeof amount !== 'number' ||
    !Number.isFinite(amount) ||
    amount < 0 ||
    amount >= 1e8 ||
    typeof currency !== 'string' ||
    !/^[A-Z]{3}$/.test(currency)
  ) {
    return null;
  }
  return { amount: Math.round(amount * 100) / 100, currency };
}

const shopName = (value: unknown): string | null =>
  isRecord(value) && typeof value.name === 'string' && value.name.trim()
    ? cleanText(value.name, 60)
    : null;

const httpsUrl = (value: unknown): string | null =>
  typeof value === 'string' && value.length <= 2000 && /^https:\/\/[^\s]+$/.test(value)
    ? value
    : null;

export function parseLookup(payload: unknown): ItadGame | null {
  if (!isRecord(payload) || typeof payload.found !== 'boolean') {
    throw new StoreError('unavailable');
  }
  if (!payload.found) {
    return null;
  }
  const game = payload.game;
  if (!isRecord(game) || typeof game.id !== 'string' || !ID.test(game.id)) {
    throw new StoreError('unavailable');
  }
  const slug =
    typeof game.slug === 'string' &&
    /^[a-z0-9]+(-[a-z0-9]+)*$/.test(game.slug) &&
    game.slug.length <= 200
      ? game.slug
      : null;
  return { id: game.id, slug };
}

export function parseOverview(payload: unknown): Map<string, ItadOverview> {
  if (!isRecord(payload) || !Array.isArray(payload.prices)) {
    throw new StoreError('unavailable');
  }
  const result = new Map<string, ItadOverview>();
  for (const item of payload.prices) {
    if (!isRecord(item) || typeof item.id !== 'string' || !ID.test(item.id)) {
      continue;
    }
    let current: ItadCurrent | null = null;
    if (isRecord(item.current)) {
      const price = priceOf(item.current.price);
      const name = shopName(item.current.shop);
      const store = name ? shopSlug(name) : null;
      if (price && store) {
        const regular = priceOf(item.current.regular);
        const cut =
          typeof item.current.cut === 'number' && item.current.cut >= 0 && item.current.cut <= 100
            ? Math.round(item.current.cut)
            : null;
        current = {
          store,
          amount: price.amount,
          regular: regular?.amount ?? null,
          cut,
          currency: price.currency,
          url: httpsUrl(item.current.url),
        };
      }
    }
    let low: ItadLow | null = null;
    if (isRecord(item.lowest)) {
      const price = priceOf(item.lowest.price);
      if (price) {
        const stamp = typeof item.lowest.timestamp === 'string' ? item.lowest.timestamp : '';
        low = {
          amount: price.amount,
          currency: price.currency,
          storeName: shopName(item.lowest.shop),
          on: /^\d{4}-\d{2}-\d{2}/.test(stamp) ? stamp.slice(0, 10) : null,
        };
      }
    }
    result.set(item.id, { id: item.id, current, low });
  }
  return result;
}

export interface ItadOptions {
  apiUrl: string;
  key: string;
  fetch: typeof fetch;
  sleep: (ms: number) => Promise<void>;
  timeoutMs: number;
}

const MAX_RETRY_AFTER_MS = 3000;

export class ItadClient implements ItadPort {
  private readonly options: ItadOptions;

  constructor(options: ItadOptions) {
    this.options = options;
  }

  private async call(
    method: 'GET' | 'POST',
    path: string,
    params: Record<string, string>,
    body?: unknown,
  ): Promise<unknown> {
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
          method,
          headers:
            body === undefined
              ? { accept: 'application/json' }
              : { accept: 'application/json', 'content-type': 'application/json' },
          body: body === undefined ? undefined : JSON.stringify(body),
          signal: AbortSignal.timeout(this.options.timeoutMs),
        });
      } catch {
        throw new StoreError('unavailable');
      }
      if (response.status === 429) {
        const after = Number(response.headers.get('retry-after'));
        if (retried || (Number.isFinite(after) && after * 1000 > MAX_RETRY_AFTER_MS)) {
          throw new StoreError('rate_limited');
        }
        retried = true;
        await this.options.sleep(Number.isFinite(after) && after > 0 ? after * 1000 : 1000);
        continue;
      }
      if (!response.ok) {
        throw new StoreError('unavailable');
      }
      try {
        return (await response.json()) as unknown;
      } catch {
        throw new StoreError('unavailable');
      }
    }
  }

  async lookup(query: { appid?: string; title?: string }): Promise<ItadGame | null> {
    const params: Record<string, string> = {};
    if (query.appid && /^[0-9]{1,12}$/.test(query.appid)) {
      params.appid = query.appid;
    } else if (query.title) {
      params.title = query.title.slice(0, 200);
    } else {
      return null;
    }
    return parseLookup(await this.call('GET', '/games/lookup/v1', params));
  }

  async overview(ids: string[], country: string): Promise<Map<string, ItadOverview>> {
    const clean = ids.filter((id) => ID.test(id));
    if (clean.length === 0) {
      return new Map();
    }
    return parseOverview(await this.call('POST', '/games/overview/v2', { country }, clean));
  }
}
