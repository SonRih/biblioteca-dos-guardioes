/**
 * Cliente HTTP do IGDB (ADR-041): token de app da Twitch (client credentials)
 * com cache e expiração, limite de taxa, uma renovação em 401, uma espera em
 * 429 e tempo máximo por chamada. Segredos nunca vão para log, URL ou erro.
 */
import { SourceUnavailable } from '../catalog/types.ts';
import type { RateLimiter } from './rate-limiter.ts';
import { twitchTokenSchema } from './schemas.ts';

export const IGDB_API_URL = 'https://api.igdb.com/v4';
export const TWITCH_TOKEN_URL = 'https://id.twitch.tv/oauth2/token';

/** Token guardado fora da memória da instância (Vault), para não pedir um novo a cada partida a frio. */
export interface StoredToken {
  accessToken: string;
  /** Instante de expiração (epoch, ms). */
  expiresAt: number;
}

export interface TokenStore {
  load(): Promise<StoredToken | null>;
  save(token: StoredToken): Promise<void>;
}

export interface IgdbClientOptions {
  clientId: string;
  clientSecret: string;
  apiUrl: string;
  tokenUrl: string;
  fetch: typeof fetch;
  now: () => number;
  sleep: (ms: number) => Promise<void>;
  limiter: RateLimiter;
  tokenStore: TokenStore;
  timeoutMs: number;
}

/** Renova antes de expirar: o token de app dura ~60 dias. */
const EXPIRY_MARGIN_MS = 60 * 60 * 1000;
const MAX_RETRY_AFTER_MS = 2000;

/** Hosts aceitos em http (só desenvolvimento e CI, com o IGDB simulado). */
const LOCAL_HOSTS = new Set(['127.0.0.1', 'localhost', 'host.docker.internal']);

/**
 * Endereço configurável para testes (IGDB simulado). Em produção a variável
 * fica vazia. Fora de https, só hosts locais: um valor errado nunca manda o
 * token para a internet sem TLS.
 */
export function resolveEndpoint(override: string | undefined, fallback: string): string {
  const value = override?.trim();
  if (!value) {
    return fallback;
  }
  let url: URL;
  try {
    url = new URL(value);
  } catch {
    return fallback;
  }
  if (url.protocol === 'https:' || (url.protocol === 'http:' && LOCAL_HOSTS.has(url.hostname))) {
    return value.replace(/\/+$/, '');
  }
  return fallback;
}

export class IgdbClient {
  private memory: StoredToken | null = null;
  private pending: Promise<string> | null = null;

  private readonly options: IgdbClientOptions;

  constructor(options: IgdbClientOptions) {
    this.options = options;
  }

  /** POST no endpoint do IGDB com a consulta Apicalypse; devolve o JSON cru (validado por quem chama). */
  async query(endpoint: 'games' | 'external_games', body: string): Promise<unknown> {
    let token = await this.token(false);
    let renewed = false;
    let waited = false;
    for (;;) {
      const response = await this.options.limiter.run(() =>
        this.send(`${this.options.apiUrl}/${endpoint}`, {
          method: 'POST',
          headers: {
            'client-id': this.options.clientId,
            authorization: `Bearer ${token}`,
            accept: 'application/json',
            'content-type': 'text/plain',
          },
          body,
        }),
      );
      if (response.status === 401 && !renewed) {
        // Token revogado ou expirado antes da hora: renova uma vez.
        renewed = true;
        token = await this.token(true);
        continue;
      }
      if (response.status === 429 && !waited) {
        waited = true;
        await this.options.sleep(retryAfterMs(response.retryAfter));
        continue;
      }
      if (response.status < 200 || response.status > 299) {
        throw new SourceUnavailable('unstable', upstreamCode(response.status));
      }
      return parseJson(response.text, 'invalid_json');
    }
  }

  private async token(force: boolean): Promise<string> {
    const now = this.options.now();
    if (!force && this.memory && this.memory.expiresAt - EXPIRY_MARGIN_MS > now) {
      return this.memory.accessToken;
    }
    if (!force) {
      const stored = await this.options.tokenStore.load().catch(() => null);
      if (stored && stored.expiresAt - EXPIRY_MARGIN_MS > now) {
        this.memory = stored;
        return stored.accessToken;
      }
    }
    // Pedidos simultâneos dividem a mesma renovação.
    this.pending ??= this.fetchToken().finally(() => {
      this.pending = null;
    });
    return this.pending;
  }

  private async fetchToken(): Promise<string> {
    // Segredo no corpo (form), nunca na URL: não aparece em logs de acesso.
    const response = await this.send(this.options.tokenUrl, {
      method: 'POST',
      headers: { 'content-type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({
        client_id: this.options.clientId,
        client_secret: this.options.clientSecret,
        grant_type: 'client_credentials',
      }).toString(),
    });
    if (response.status >= 400 && response.status < 500 && response.status !== 429) {
      throw new SourceUnavailable('unconfigured', 'credentials_rejected');
    }
    if (response.status < 200 || response.status > 299) {
      throw new SourceUnavailable('unstable', `token_${upstreamCode(response.status)}`);
    }
    const parsed = twitchTokenSchema.safeParse(parseJson(response.text, 'token_invalid_json'));
    if (!parsed.success) {
      throw new SourceUnavailable('unstable', 'token_invalid');
    }
    const token: StoredToken = {
      accessToken: parsed.data.access_token,
      expiresAt: this.options.now() + parsed.data.expires_in * 1000,
    };
    this.memory = token;
    // Guardar é otimização: falhar aqui não impede a busca.
    await this.options.tokenStore.save(token).catch(() => undefined);
    return token.accessToken;
  }

  /** Chamada com prazo que cobre também a leitura do corpo. */
  private async send(url: string, init: RequestInit): Promise<RawResponse> {
    const controller = new AbortController();
    const timer = setTimeout(() => {
      controller.abort();
    }, this.options.timeoutMs);
    try {
      const response = await this.options.fetch(url, { ...init, signal: controller.signal });
      return {
        status: response.status,
        retryAfter: response.headers.get('retry-after'),
        text: await response.text(),
      };
    } catch {
      // O prazo é nosso: se o sinal foi abortado, foi timeout; o resto é rede.
      throw new SourceUnavailable('unstable', controller.signal.aborted ? 'timeout' : 'network');
    } finally {
      clearTimeout(timer);
    }
  }
}

interface RawResponse {
  status: number;
  retryAfter: string | null;
  text: string;
}

function parseJson(text: string, code: string): unknown {
  try {
    return JSON.parse(text) as unknown;
  } catch {
    throw new SourceUnavailable('unstable', code);
  }
}

function retryAfterMs(header: string | null): number {
  const seconds = Number(header);
  if (Number.isFinite(seconds) && seconds > 0) {
    return Math.min(seconds * 1000, MAX_RETRY_AFTER_MS);
  }
  return 1000;
}

function upstreamCode(status: number): string {
  if (status === 429) {
    return 'rate_limited';
  }
  if (status === 401 || status === 403) {
    return 'auth_rejected';
  }
  return status >= 500 ? 'upstream_5xx' : `upstream_${String(status)}`;
}
