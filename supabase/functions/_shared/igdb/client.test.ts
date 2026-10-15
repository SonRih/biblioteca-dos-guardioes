import { describe, expect, it, vi } from 'vitest';

import { igdbFixture } from '../../tests/fixtures/igdb.ts';
import { SourceUnavailable } from '../catalog/types.ts';
import { IgdbClient, resolveEndpoint, type StoredToken, type TokenStore } from './client.ts';
import { RateLimiter } from './rate-limiter.ts';
import { IgdbMetadataSource } from './source.ts';

const TOKEN_URL = 'https://id.twitch.test/oauth2/token';
const API_URL = 'https://api.igdb.test/v4';

type Handler = (url: string, init: RequestInit) => Response | Promise<Response>;

const urlOf = (input: RequestInfo | URL): string =>
  typeof input === 'string' ? input : input instanceof URL ? input.href : input.url;
const bodyOf = (init: RequestInit | undefined): string =>
  typeof init?.body === 'string' ? init.body : '';

const jsonResponse = (body: unknown, status = 200, headers: Record<string, string> = {}) =>
  new Response(JSON.stringify(body), { status, headers });

const tokenOk = (token = 'tok-novo') =>
  jsonResponse({ access_token: token, expires_in: 5_000_000, token_type: 'bearer' });

/** IGDB simulado: o token vem de TOKEN_URL; as consultas, de `api`. */
function setup(api: Handler, options: { store?: TokenStore; token?: Handler } = {}) {
  let now = 1_000_000;
  const sleep = vi.fn((ms: number) => {
    now += ms;
    return Promise.resolve();
  });
  const fetchMock = vi.fn((input: RequestInfo | URL, init?: RequestInit) => {
    const url = urlOf(input);
    const request = init ?? {};
    return Promise.resolve(
      url === TOKEN_URL ? (options.token ?? (() => tokenOk()))(url, request) : api(url, request),
    );
  });
  const saved: StoredToken[] = [];
  const store: TokenStore = options.store ?? {
    load: () => Promise.resolve(null),
    save: (token) => {
      saved.push(token);
      return Promise.resolve();
    },
  };
  const client = new IgdbClient({
    clientId: 'id-teste',
    clientSecret: 'segredo-teste',
    apiUrl: API_URL,
    tokenUrl: TOKEN_URL,
    fetch: fetchMock,
    now: () => now,
    sleep,
    limiter: new RateLimiter({
      perSecond: 4,
      maxConcurrent: 8,
      maxWaitMs: 3000,
      now: () => now,
      sleep,
    }),
    tokenStore: store,
    timeoutMs: 50,
  });
  const apiCalls = () => fetchMock.mock.calls.filter(([url]) => urlOf(url) !== TOKEN_URL);
  const tokenCalls = () => fetchMock.mock.calls.filter(([url]) => urlOf(url) === TOKEN_URL);
  return {
    client,
    source: new IgdbMetadataSource(client),
    fetchMock,
    apiCalls,
    tokenCalls,
    saved,
    sleep,
  };
}

async function reason(promise: Promise<unknown>): Promise<string> {
  try {
    await promise;
  } catch (error) {
    if (error instanceof SourceUnavailable) {
      return `${error.reason}:${error.code}`;
    }
    throw error;
  }
  return 'ok';
}

describe('IgdbMetadataSource + IgdbClient', () => {
  it('sucesso: consulta com Client-ID e token, valida e normaliza', async () => {
    const { source, apiCalls, saved } = setup(() =>
      jsonResponse(igdbFixture('search-just-cause-3')),
    );
    const results = await source.search('Just Cause 3');

    expect(results[0]).toMatchObject({ externalId: '8187', title: 'Just Cause 3', kind: 'MAIN' });
    const [url, init] = apiCalls()[0] ?? [];
    expect(url && urlOf(url)).toBe(`${API_URL}/games`);
    expect(init?.headers).toMatchObject({
      'client-id': 'id-teste',
      authorization: 'Bearer tok-novo',
    });
    expect(bodyOf(init)).toContain('search "Just Cause 3";');
    expect(bodyOf(init)).toContain('where game_type != (5,12,13,14);');
    // O token novo vai para o cofre (Vault) com a expiração.
    expect(saved).toEqual([{ accessToken: 'tok-novo', expiresAt: 1_000_000 + 5_000_000_000 }]);
  });

  it('segredo vai no corpo do pedido de token, nunca na URL', async () => {
    const { source, tokenCalls } = setup(() => jsonResponse([]));
    await source.search('Hades');
    const [url, init] = tokenCalls()[0] ?? [];
    expect(url && urlOf(url)).not.toContain('segredo');
    expect(bodyOf(init)).toContain('client_secret=segredo-teste');
  });

  it('vazio: lista vazia, sem erro', async () => {
    const { source } = setup(() => jsonResponse([]));
    await expect(source.search('jogo que não existe')).resolves.toEqual([]);
  });

  it('termo curto ou só símbolos nem chega ao IGDB', async () => {
    const { source, fetchMock } = setup(() => jsonResponse([]));
    await expect(source.search(' " ')).resolves.toEqual([]);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('aspas e ponto e vírgula no termo não viram outra instrução', async () => {
    const { source, apiCalls } = setup(() => jsonResponse([]));
    await source.search('halo"; fields *; where id = 1;');
    expect(bodyOf(apiCalls()[0]?.[1])).toMatch(/^search "halo fields \* where id = 1"; fields /);
  });

  it('reaproveita o token em memória e o guardado no cofre', async () => {
    const stored: TokenStore = {
      load: () =>
        Promise.resolve({ accessToken: 'tok-cofre', expiresAt: 1_000_000 + 86_400_000 * 30 }),
      save: () => Promise.resolve(),
    };
    const { source, apiCalls, tokenCalls } = setup(() => jsonResponse([]), { store: stored });
    await source.search('Hades');
    await source.search('Celeste');
    expect(tokenCalls()).toHaveLength(0);
    expect(
      apiCalls().map(([, init]) => (init?.headers as Record<string, string>).authorization),
    ).toEqual(['Bearer tok-cofre', 'Bearer tok-cofre']);
  });

  it('token perto de expirar é renovado antes', async () => {
    const stored: TokenStore = {
      load: () => Promise.resolve({ accessToken: 'tok-velho', expiresAt: 1_000_000 + 60_000 }),
      save: () => Promise.resolve(),
    };
    const { source, tokenCalls } = setup(() => jsonResponse([]), { store: stored });
    await source.search('Hades');
    expect(tokenCalls()).toHaveLength(1);
  });

  it('401 (token expirado): renova uma vez e repete', async () => {
    let calls = 0;
    const { source, tokenCalls, apiCalls } = setup(() => {
      calls += 1;
      return calls === 1 ? jsonResponse({ message: 'expirado' }, 401) : jsonResponse([]);
    });
    await expect(source.search('Hades')).resolves.toEqual([]);
    expect(tokenCalls()).toHaveLength(2);
    expect(apiCalls()).toHaveLength(2);
  });

  it('401 de novo depois de renovar: instável, sem laço', async () => {
    const { source, apiCalls } = setup(() => jsonResponse({}, 401));
    expect(await reason(source.search('Hades'))).toBe('unstable:auth_rejected');
    expect(apiCalls()).toHaveLength(2);
  });

  it('credencial recusada pela Twitch: sem credencial válida', async () => {
    const { source } = setup(() => jsonResponse([]), {
      token: () => jsonResponse({ message: 'invalid client secret' }, 403),
    });
    expect(await reason(source.search('Hades'))).toBe('unconfigured:credentials_rejected');
  });

  it('429: espera (Retry-After, com teto) e tenta uma vez', async () => {
    let calls = 0;
    const { source, sleep } = setup(() => {
      calls += 1;
      return calls === 1 ? jsonResponse({}, 429, { 'retry-after': '30' }) : jsonResponse([]);
    });
    await expect(source.search('Hades')).resolves.toEqual([]);
    expect(sleep).toHaveBeenCalledWith(2000);
  });

  it('429 repetido: instável', async () => {
    const { source, apiCalls } = setup(() => jsonResponse({}, 429));
    expect(await reason(source.search('Hades'))).toBe('unstable:rate_limited');
    expect(apiCalls()).toHaveLength(2);
  });

  it('5xx: instável, sem repetir', async () => {
    const { source, apiCalls } = setup(() => jsonResponse({}, 503));
    expect(await reason(source.search('Hades'))).toBe('unstable:upstream_5xx');
    expect(apiCalls()).toHaveLength(1);
  });

  it('timeout: instável', async () => {
    const { source } = setup(
      (_url, init) =>
        new Promise<Response>((_resolve, reject) => {
          init.signal?.addEventListener('abort', () => {
            reject(new DOMException('aborted', 'AbortError'));
          });
        }),
    );
    expect(await reason(source.search('Hades'))).toBe('unstable:timeout');
  });

  it('falha de rede: instável', async () => {
    const { source } = setup(() => Promise.reject(new TypeError('fetch failed')));
    expect(await reason(source.search('Hades'))).toBe('unstable:network');
  });

  it('resposta malformada é rejeitada pelo Zod', async () => {
    const { source } = setup(() => jsonResponse([{ id: 'abc', name: 42 }]));
    expect(await reason(source.search('Hades'))).toBe('unstable:invalid_response');
    const notJson = setup(() => new Response('<html>erro</html>', { status: 200 }));
    expect(await reason(notJson.source.search('Hades'))).toBe('unstable:invalid_json');
  });

  it('getGame: valida o id antes de consultar e devolve null se não existir', async () => {
    const { source, fetchMock } = setup(() => jsonResponse([]));
    await expect(source.getGame('1 or 1=1')).resolves.toBeNull();
    expect(fetchMock).not.toHaveBeenCalled();
    await expect(source.getGame('974')).resolves.toBeNull();
  });

  it('getGame: jogo completo a partir da resposta real', async () => {
    const { source } = setup(() => jsonResponse(igdbFixture('game-974')));
    await expect(source.getGame('974')).resolves.toMatchObject({
      externalId: '974',
      kind: 'MAIN',
      firstRelease: { date: '2005-01-11', precision: 'DAY' },
    });
  });
});

describe('RateLimiter', () => {
  it('no máximo 4 inícios por segundo', async () => {
    let now = 0;
    const starts: number[] = [];
    const limiter = new RateLimiter({
      perSecond: 4,
      maxConcurrent: 8,
      maxWaitMs: 5000,
      now: () => now,
      sleep: (ms) => {
        now += ms;
        return Promise.resolve();
      },
    });
    await Promise.all(
      Array.from({ length: 6 }, () =>
        limiter.run(() => {
          starts.push(now);
          return Promise.resolve();
        }),
      ),
    );
    expect(starts.filter((start) => start < 1000)).toHaveLength(4);
    expect(starts).toHaveLength(6);
  });

  it('fila longa demais: desiste como instável', async () => {
    let now = 0;
    const limiter = new RateLimiter({
      perSecond: 1,
      maxConcurrent: 1,
      maxWaitMs: 100,
      now: () => now,
      sleep: (ms) => {
        now += ms;
        return Promise.resolve();
      },
    });
    await limiter.run(() => Promise.resolve());
    expect(await reason(limiter.run(() => Promise.resolve()))).toBe('unstable:local_rate_limit');
  });
});

describe('resolveEndpoint', () => {
  it('https vale; http só em host local; inválido cai no padrão', () => {
    expect(resolveEndpoint(undefined, API_URL)).toBe(API_URL);
    expect(resolveEndpoint('', API_URL)).toBe(API_URL);
    expect(resolveEndpoint('https://proxy.exemplo/v4/', API_URL)).toBe('https://proxy.exemplo/v4');
    expect(resolveEndpoint('http://host.docker.internal:54399/v4', API_URL)).toBe(
      'http://host.docker.internal:54399/v4',
    );
    expect(resolveEndpoint('http://exemplo.com/v4', API_URL)).toBe(API_URL);
    expect(resolveEndpoint('não é url', API_URL)).toBe(API_URL);
  });
});
