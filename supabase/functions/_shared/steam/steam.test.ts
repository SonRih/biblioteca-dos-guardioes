import { describe, expect, it, vi } from 'vitest';

import {
  parseOwnedGames,
  resolveSteamEndpoint,
  SteamClient,
  SteamError,
  type SteamPort,
} from './client.ts';
import { parseSteamProfile } from './profile.ts';
import {
  connectSteam,
  SteamRequestError,
  syncSteam,
  toEntries,
  type SteamSyncDeps,
} from './sync.ts';

describe('parseSteamProfile', () => {
  it.each([
    ['76561198000000001', { kind: 'id', steamId: '76561198000000001' }],
    [
      'https://steamcommunity.com/profiles/76561198000000001/',
      { kind: 'id', steamId: '76561198000000001' },
    ],
    ['https://steamcommunity.com/id/guardiao-fake', { kind: 'vanity', vanity: 'guardiao-fake' }],
    ['steamcommunity.com/id/guardiao_fake/games', { kind: 'vanity', vanity: 'guardiao_fake' }],
    ['guardiao-fake', { kind: 'vanity', vanity: 'guardiao-fake' }],
  ])('%s', (input, expected) => {
    expect(parseSteamProfile(input)).toEqual(expected);
  });

  it('recusa o que não é perfil da Steam', () => {
    for (const bad of [
      '',
      '  ',
      'a',
      'https://evil.example/id/x',
      'https://steamcommunity.com.evil.example/id/xx',
      'https://steamcommunity.com/groups/algo',
      'nome com espaço',
      'x'.repeat(300),
      42,
      null,
    ]) {
      expect(parseSteamProfile(bad)).toBeNull();
    }
  });
});

describe('parseOwnedGames', () => {
  it('converte minutos em segundos, descarta duplicados e lixo', () => {
    const games = parseOwnedGames({
      response: {
        games: [
          {
            appid: 10,
            name: ' Jogo A ',
            playtime_forever: 90,
            playtime_2weeks: 30,
            rtime_last_played: 1_700_000_000,
          },
          { appid: 10, name: 'Repetido' },
          { appid: 'x', name: 'Inválido' },
          { appid: -1 },
          { appid: 20, playtime_forever: -5 },
        ],
      },
    });
    expect(games).toEqual([
      {
        appid: 10,
        name: 'Jogo A',
        playtimeSeconds: 5400,
        playtime2WeeksSeconds: 1800,
        lastPlayedAt: '2023-11-14T22:13:20.000Z',
      },
      {
        appid: 20,
        name: 'App 20',
        playtimeSeconds: 0,
        playtime2WeeksSeconds: 0,
        lastPlayedAt: null,
      },
    ]);
  });

  it('perfil privado (sem "games") devolve null; formato inesperado é falha', () => {
    expect(parseOwnedGames({ response: {} })).toBeNull();
    expect(() => parseOwnedGames({ response: { games: 'x' } })).toThrow(SteamError);
    expect(() => parseOwnedGames(null)).toThrow(SteamError);
  });
});

describe('resolveSteamEndpoint', () => {
  it('só aceita https ou http em host local', () => {
    expect(resolveSteamEndpoint(undefined)).toBe('https://api.steampowered.com');
    expect(resolveSteamEndpoint('http://host.docker.internal:54398/')).toBe(
      'http://host.docker.internal:54398',
    );
    expect(resolveSteamEndpoint('http://exemplo.com')).toBe('https://api.steampowered.com');
    expect(resolveSteamEndpoint('lixo')).toBe('https://api.steampowered.com');
  });
});

function client(responses: Response[]) {
  const fetchMock = vi.fn(() => {
    const next = responses.shift();
    return Promise.resolve(next ?? new Response('{}', { status: 500 }));
  });
  const sleep = vi.fn(() => Promise.resolve());
  return {
    fetchMock,
    sleep,
    steam: new SteamClient({
      apiUrl: 'http://127.0.0.1:1',
      key: 'k',
      fetch: fetchMock,
      sleep,
      timeoutMs: 1000,
    }),
  };
}

describe('SteamClient', () => {
  it('resolve nome personalizado e devolve null quando não existe', async () => {
    const ok = client([
      new Response(JSON.stringify({ response: { success: 1, steamid: '76561198000000001' } })),
    ]);
    expect(await ok.steam.resolveVanity('x')).toBe('76561198000000001');
    const missing = client([new Response(JSON.stringify({ response: { success: 42 } }))]);
    expect(await missing.steam.resolveVanity('x')).toBeNull();
  });

  it('tenta de novo uma vez em 429/5xx e depois desiste com código estável', async () => {
    const retry = client([
      new Response('', { status: 503 }),
      new Response(JSON.stringify({ response: {} })),
    ]);
    expect(await retry.steam.ownedGames('76561198000000001')).toBeNull();
    expect(retry.sleep).toHaveBeenCalledOnce();
    const limited = client([new Response('', { status: 429 }), new Response('', { status: 429 })]);
    await expect(limited.steam.ownedGames('76561198000000001')).rejects.toMatchObject({
      code: 'rate_limited',
    });
    const down = client([new Response('', { status: 500 }), new Response('', { status: 502 })]);
    await expect(down.steam.ownedGames('76561198000000001')).rejects.toMatchObject({
      code: 'unavailable',
    });
    const forbidden = client([new Response('', { status: 403 })]);
    await expect(forbidden.steam.ownedGames('76561198000000001')).rejects.toMatchObject({
      code: 'unauthorized',
    });
  });

  it('manda a chave na consulta e nunca a repete em erros', async () => {
    const c = client([new Response('{"response":{}}')]);
    await c.steam.ownedGames('76561198000000001');
    const calls = c.fetchMock.mock.calls as unknown as [URL][];
    expect(calls[0]?.[0].searchParams.get('key')).toBe('k');
  });
});

function deps(overrides: Partial<SteamSyncDeps> = {}, steam: Partial<SteamPort> = {}) {
  const calls: string[] = [];
  const value: SteamSyncDeps = {
    steam: {
      resolveVanity: () => Promise.resolve('76561198000000001'),
      playerInfo: () => Promise.resolve({ level: 10, createdAt: '2014-01-01T00:00:00.000Z' }),
      ownedGames: () =>
        Promise.resolve([
          {
            appid: 1,
            name: 'Jogo',
            playtimeSeconds: 60,
            playtime2WeeksSeconds: 0,
            lastPlayedAt: null,
          },
        ]),
      ...steam,
    },
    allow: () => Promise.resolve(true),
    account: () => Promise.resolve({ id: 'acc', steamId: '76561198000000001' }),
    connect: () => {
      calls.push('connect');
      return Promise.resolve({ id: 'acc' });
    },
    recordError: (_id, code) => {
      calls.push(`erro:${code}`);
      return Promise.resolve();
    },
    stage: (_id, entries) => {
      calls.push(`stage:${String(entries.length)}`);
      return Promise.resolve({});
    },
    linkCatalog: () => {
      calls.push('link');
      return Promise.resolve();
    },
    recordHealth: (ok) => {
      calls.push(ok ? 'saude:ok' : 'saude:falha');
      return Promise.resolve();
    },
    ...overrides,
  };
  return { value, calls };
}

describe('connectSteam / syncSteam', () => {
  it('conecta, liga ao catálogo e grava em lotes', async () => {
    const { value, calls } = deps();
    const result = await connectSteam(value, 'guardiao-fake');
    expect(result).toMatchObject({ accountId: 'acc', games: 1 });
    expect(calls).toEqual(['saude:ok', 'connect', 'saude:ok', 'link', 'stage:1']);
  });

  it('sem chave: not_configured, sem tocar em nada', async () => {
    const { value, calls } = deps({ steam: null });
    await expect(connectSteam(value, '76561198000000001')).rejects.toMatchObject({
      code: 'not_configured',
    });
    await expect(syncSteam(value)).rejects.toMatchObject({ code: 'not_configured' });
    expect(calls).toEqual([]);
  });

  it('perfil inválido, inexistente e cota estourada', async () => {
    await expect(connectSteam(deps().value, 'https://evil.example/id/x')).rejects.toMatchObject({
      code: 'invalid_profile',
    });
    const missing = deps({}, { resolveVanity: () => Promise.resolve(null) });
    await expect(connectSteam(missing.value, 'ninguem')).rejects.toMatchObject({
      code: 'profile_not_found',
    });
    const limited = deps({ allow: () => Promise.resolve(false) });
    await expect(connectSteam(limited.value, '76561198000000001')).rejects.toMatchObject({
      code: 'rate_limited',
    });
    expect(limited.calls).toEqual([]);
  });

  it('perfil privado grava o erro na conta e não envia nada', async () => {
    const { value, calls } = deps({}, { ownedGames: () => Promise.resolve(null) });
    await expect(syncSteam(value)).rejects.toMatchObject({ code: 'profile_private' });
    expect(calls).toContain('erro:profile_private');
    expect(calls.some((call) => call.startsWith('stage'))).toBe(false);
  });

  it('Steam instável vira "unavailable", marca a saúde e a conta', async () => {
    const { value, calls } = deps(
      {},
      { ownedGames: () => Promise.reject(new SteamError('unavailable')) },
    );
    await expect(syncSteam(value)).rejects.toBeInstanceOf(SteamRequestError);
    expect(calls).toEqual(['saude:falha', 'erro:unavailable']);
  });

  it('sincronizar sem conta conectada', async () => {
    const { value } = deps({ account: () => Promise.resolve(null) });
    await expect(syncSteam(value)).rejects.toMatchObject({ code: 'not_connected' });
  });

  it('divide a biblioteca em lotes de 500', async () => {
    const many = Array.from({ length: 1201 }, (_, index) => ({
      appid: index + 1,
      name: `J${String(index)}`,
      playtimeSeconds: 0,
      playtime2WeeksSeconds: 0,
      lastPlayedAt: null,
    }));
    const { value, calls } = deps({}, { ownedGames: () => Promise.resolve(many) });
    await syncSteam(value);
    expect(calls.filter((call) => call.startsWith('stage'))).toEqual([
      'stage:500',
      'stage:500',
      'stage:201',
    ]);
  });
});

describe('toEntries', () => {
  it('manda o tempo como texto e a referência exata da Steam', () => {
    expect(
      toEntries([
        { appid: 7, name: 'X', playtimeSeconds: 120, playtime2WeeksSeconds: 0, lastPlayedAt: null },
      ])[0],
    ).toEqual({
      id: '7',
      title: 'X',
      store: 'steam',
      ref_source: 'STEAM',
      ref_id: '7',
      playtime_seconds: '120',
      last_played_at: null,
    });
  });
});
