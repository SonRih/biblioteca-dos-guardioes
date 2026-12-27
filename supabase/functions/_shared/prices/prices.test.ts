import { describe, expect, it, vi } from 'vitest';

import { parsePlayerInfo } from '../steam/client.ts';
import { appTypeHint } from '../steam/sync.ts';
import { parseCompanies } from './igdb-companies.ts';
import { refreshFranchises, type FranchiseDeps } from './franchises.ts';
import { franchisesForIgdbIds, groupInTitle, parseMembers, plainTitle } from './igdb-franchises.ts';
import {
  ItadClient,
  parseLookup,
  parseOverview,
  resolveItadEndpoint,
  shopSlug,
  type ItadPort,
} from './itad.ts';
import { RefreshError, refreshPrices, type RefreshDeps, type Target } from './refresh.ts';
import {
  mapAppType,
  parseAppDetails,
  resolveStoreEndpoint,
  StoreError,
  SteamStoreClient,
  type SteamStorePort,
} from './steam-store.ts';

const urlOf = (input: RequestInfo | URL): string =>
  typeof input === 'string' ? input : input instanceof URL ? input.href : input.url;

const json = (body: unknown, init: ResponseInit = {}) =>
  new Response(JSON.stringify(body), { status: 200, ...init });

describe('appdetails da Steam', () => {
  it('jogo com preço em BRL, desconto, sistemas e empresas', () => {
    const info = parseAppDetails('10', {
      '10': {
        success: true,
        data: {
          type: 'game',
          is_free: false,
          developers: ['A', 'A', ' B '],
          publishers: ['P'],
          platforms: { windows: true, mac: false, linux: true },
          price_overview: { currency: 'BRL', initial: 5999, final: 2999, discount_percent: 50 },
        },
      },
    });
    expect(info).toMatchObject({
      status: 'OK',
      appType: 'GAME',
      currency: 'BRL',
      amount: 29.99,
      regular: 59.99,
      discount: 50,
      developers: ['A', 'B'],
      publishers: ['P'],
      windows: true,
      mac: false,
      linux: true,
    });
  });

  it('demo grátis sem price_overview vale R$ 0 e fica marcada como demo', () => {
    const info = parseAppDetails('11', {
      '11': { success: true, data: { type: 'demo', is_free: true } },
    });
    expect(info).toMatchObject({ status: 'OK', appType: 'DEMO', isFree: true, amount: 0 });
  });

  it('pago sem preço (sem venda no Brasil) é NO_PRICE; success false é NOT_FOUND', () => {
    expect(
      parseAppDetails('12', { '12': { success: true, data: { type: 'game', is_free: false } } }),
    ).toMatchObject({ status: 'NO_PRICE', amount: null });
    expect(parseAppDetails('13', { '13': { success: false } }).status).toBe('NOT_FOUND');
  });

  it('estrutura inesperada é fonte instável', () => {
    expect(() => parseAppDetails('14', null)).toThrow(StoreError);
    expect(() => parseAppDetails('14', { '14': { success: 'sim' } })).toThrow(StoreError);
    expect(() => parseAppDetails('14', {})).toThrow(StoreError);
  });

  it('tipos: demo, dlc, trilha, programa; desconhecido vira OTHER', () => {
    expect(mapAppType('demo')).toBe('DEMO');
    expect(mapAppType('dlc')).toBe('DLC');
    expect(mapAppType('music')).toBe('SOUNDTRACK');
    expect(mapAppType('application')).toBe('PROGRAM');
    expect(mapAppType('video')).toBe('OTHER');
    expect(mapAppType(3)).toBeNull();
  });

  it('endereço: https ou host local; resto volta ao oficial', () => {
    expect(resolveStoreEndpoint('http://host.docker.internal:54398/')).toBe(
      'http://host.docker.internal:54398',
    );
    expect(resolveStoreEndpoint('http://evil.example')).toBe('https://store.steampowered.com');
  });
});

describe('cliente da loja da Steam', () => {
  function client(responses: Response[]) {
    const calls: URL[] = [];
    const sleeps: number[] = [];
    let clock = 0;
    const c = new SteamStoreClient({
      baseUrl: 'https://store.test',
      country: 'BR',
      fetch: (input) => {
        calls.push(new URL(urlOf(input)));
        return Promise.resolve(responses.shift() ?? json({}, { status: 500 }));
      },
      sleep: (ms) => {
        sleeps.push(ms);
        clock += ms;
        return Promise.resolve();
      },
      now: () => clock,
      timeoutMs: 1000,
      minIntervalMs: 1000,
    });
    return { c, calls, sleeps };
  }

  it('pede uma app, em BRL, com os filtros, e respeita o intervalo mínimo', async () => {
    const ok = (id: string) =>
      json({ [id]: { success: true, data: { type: 'game', is_free: true } } });
    const { c, calls, sleeps } = client([ok('1'), ok('2')]);
    await c.appDetails('1');
    await c.appDetails('2');
    expect(calls[0]?.searchParams.get('appids')).toBe('1');
    expect(calls[0]?.searchParams.get('cc')).toBe('br');
    expect(calls[0]?.searchParams.get('filters')).toBe('price_overview,basic,platforms');
    expect(sleeps).toContain(1000);
  });

  it('429 espera o Retry-After uma vez; persistindo, rate_limited', async () => {
    const wait = () => json({}, { status: 429, headers: { 'retry-after': '2' } });
    const { c, sleeps } = client([wait(), json({ '1': { success: false } })]);
    expect((await c.appDetails('1')).status).toBe('NOT_FOUND');
    expect(sleeps).toContain(2000);
    const second = client([wait(), wait()]);
    await expect(second.c.appDetails('1')).rejects.toMatchObject({ code: 'rate_limited' });
  });

  it('5xx e id inválido: fonte indisponível, sem consultar com texto livre', async () => {
    await expect(client([json({}, { status: 503 })]).c.appDetails('1')).rejects.toMatchObject({
      code: 'unavailable',
    });
    const { c, calls } = client([]);
    await expect(c.appDetails('1; drop')).rejects.toMatchObject({ code: 'unavailable' });
    expect(calls).toHaveLength(0);
  });
});

describe('IsThereAnyDeal', () => {
  it('slug da loja', () => {
    expect(shopSlug('Epic Game Store')).toBe('epic-game-store');
    expect(shopSlug('GOG')).toBe('gog');
    expect(shopSlug('Humble Store (BR)')).toBe('humble-store-br');
    expect(shopSlug('!!!')).toBeNull();
  });

  it('lookup: achado, não achado e formato inesperado', () => {
    expect(parseLookup({ found: true, game: { id: 'abc-1', slug: 'jogo' } })).toEqual({
      id: 'abc-1',
      slug: 'jogo',
    });
    expect(parseLookup({ found: false })).toBeNull();
    expect(() => parseLookup({ found: true, game: { id: 'x y' } })).toThrow(StoreError);
    expect(() => parseLookup(null)).toThrow(StoreError);
  });

  it('overview: preço atual, loja e menor histórico com data', () => {
    const map = parseOverview({
      prices: [
        {
          id: 'g1',
          current: {
            shop: { id: 1, name: 'GOG' },
            price: { amount: 24.5, currency: 'BRL' },
            regular: { amount: 59.99, currency: 'BRL' },
            cut: 59,
            url: 'https://www.gog.com/game/x',
          },
          lowest: {
            shop: { name: 'Steam' },
            price: { amount: 19.9, currency: 'BRL' },
            timestamp: '2024-06-27T12:00:00+02:00',
          },
        },
        { id: 'g2', current: null, lowest: null },
        { id: 'bad id', current: null },
        { id: 'g3', current: { shop: { name: 'X' }, price: { amount: -1, currency: 'BRL' } } },
      ],
    });
    expect(map.get('g1')).toEqual({
      id: 'g1',
      current: {
        store: 'gog',
        amount: 24.5,
        regular: 59.99,
        cut: 59,
        currency: 'BRL',
        url: 'https://www.gog.com/game/x',
      },
      low: { amount: 19.9, currency: 'BRL', storeName: 'Steam', on: '2024-06-27' },
    });
    expect(map.get('g2')).toEqual({ id: 'g2', current: null, low: null });
    expect(map.has('bad id')).toBe(false);
    expect(map.get('g3')?.current).toBeNull();
    expect(() => parseOverview({ prices: 'x' })).toThrow(StoreError);
  });

  it('só https oficial ou host local; chave vai na query e a lista de ids no corpo', async () => {
    expect(resolveItadEndpoint('http://evil.example')).toBe('https://api.isthereanydeal.com');
    const calls: { url: URL; init?: RequestInit }[] = [];
    const c = new ItadClient({
      apiUrl: 'https://itad.test',
      key: 'segredo',
      fetch: (input, init) => {
        calls.push({ url: new URL(urlOf(input)), init });
        return Promise.resolve(json({ prices: [] }));
      },
      sleep: () => Promise.resolve(),
      timeoutMs: 1000,
    });
    await c.overview(['g1', 'x y'], 'BR');
    expect(calls[0]?.url.pathname).toBe('/games/overview/v2');
    expect(calls[0]?.url.searchParams.get('country')).toBe('BR');
    expect(calls[0]?.url.searchParams.get('key')).toBe('segredo');
    expect(calls[0]?.init?.body).toBe('["g1"]');
  });

  it('429 com espera longa não insiste (rate_limited)', async () => {
    const c = new ItadClient({
      apiUrl: 'https://itad.test',
      key: 'k',
      fetch: () => Promise.resolve(json({}, { status: 429, headers: { 'retry-after': '120' } })),
      sleep: () => Promise.resolve(),
      timeoutMs: 1000,
    });
    await expect(c.lookup({ title: 'X' })).rejects.toMatchObject({ code: 'rate_limited' });
  });
});

describe('sinais auxiliares', () => {
  it('o título sugere demo, trilha ou programa; nada mais', () => {
    expect(appTypeHint('Dead as Disco Demo')).toBe('DEMO');
    expect(appTypeHint('Jogo - Playtest')).toBe('DEMO');
    expect(appTypeHint('Hades Soundtrack')).toBe('SOUNDTRACK');
    expect(appTypeHint('Servidor Dedicated Server')).toBe('PROGRAM');
    expect(appTypeHint('Demolition Derby')).toBeUndefined();
    expect(appTypeHint('Hades')).toBeUndefined();
  });

  it('nível e idade da conta (data plausível)', () => {
    expect(
      parsePlayerInfo(
        { response: { player_level: 10 } },
        { response: { players: [{ timecreated: 1_388_534_400 }] } },
      ),
    ).toEqual({ level: 10, createdAt: '2014-01-01T00:00:00.000Z' });
    expect(
      parsePlayerInfo({ response: {} }, { response: { players: [{ timecreated: 5 }] } }),
    ).toEqual({
      level: null,
      createdAt: null,
    });
  });

  it('empresas do IGDB: desenvolvedoras e publicadoras sem repetir', () => {
    const map = parseCompanies([
      {
        id: 7,
        involved_companies: [
          { company: { name: 'Estúdio' }, developer: true, publisher: false },
          { company: { name: 'Editora' }, developer: false, publisher: true },
          { company: { name: 'Estúdio' }, developer: true, publisher: true },
        ],
      },
      { id: 8 },
    ]);
    expect(map.get('7')).toEqual({ developers: ['Estúdio'], publishers: ['Editora', 'Estúdio'] });
    expect(map.has('8')).toBe(false);
  });
});

describe('atualização de preços', () => {
  const target = (over: Partial<Target> = {}): Target => ({
    game_id: 'g1',
    title: 'Jogo',
    steam_appid: '10',
    itad_game_id: null,
    need_steam: true,
    need_itad: true,
    igdb_id: null,
    need_companies: false,
    ...over,
  });

  const steamOk: SteamStorePort = {
    appDetails: () =>
      Promise.resolve({
        status: 'OK',
        appType: 'GAME',
        isFree: false,
        currency: 'BRL',
        amount: 29.99,
        regular: 59.99,
        discount: 50,
        developers: ['A'],
        publishers: ['B'],
        windows: true,
        mac: false,
        linux: false,
      }),
  };
  const itadOk: ItadPort = {
    lookup: () => Promise.resolve({ id: 'i1', slug: 'jogo' }),
    overview: () =>
      Promise.resolve(
        new Map([
          [
            'i1',
            {
              id: 'i1',
              current: {
                store: 'gog',
                amount: 20,
                regular: 60,
                cut: 66,
                currency: 'BRL',
                url: null,
              },
              low: { amount: 15, currency: 'BRL', storeName: 'Steam', on: '2024-01-01' },
            },
          ],
        ]),
      ),
  };

  function deps(over: Partial<RefreshDeps> = {}, targets: Target[] = [target()]) {
    const applied: Record<string, unknown>[][] = [];
    const value: RefreshDeps = {
      steam: steamOk,
      itad: itadOk,
      country: 'BR',
      allow: () => Promise.resolve(true),
      targets: () => Promise.resolve({ items: targets, remaining: targets.length }),
      apply: (items) => {
        applied.push(items);
        return Promise.resolve();
      },
      recordHealth: () => Promise.resolve(),
      ...over,
    };
    return { value, applied };
  }

  it('grava Steam e ITAD do jogo e informa quantos faltam', async () => {
    const { value, applied } = deps();
    const result = await refreshPrices(value, 'all', false);
    expect(result).toEqual({ updated: 1, remaining: 0, limited: false });
    const item = applied[0]?.[0] as Record<string, Record<string, unknown>>;
    expect(item.steam).toMatchObject({
      status: 'OK',
      amount: 29.99,
      url: 'https://store.steampowered.com/app/10',
    });
    expect(item.itad).toMatchObject({
      status: 'OK',
      itad_game_id: 'i1',
      itad_url: 'https://isthereanydeal.com/game/jogo/info/',
    });
  });

  it('sem fila (tudo consultado hoje), nada é chamado nem gravado', async () => {
    let called = false;
    const { value, applied } = deps(
      {
        steam: {
          appDetails: () => {
            called = true;
            return steamOk.appDetails('1');
          },
        },
      },
      [],
    );
    expect(await refreshPrices(value, 'all', false)).toEqual({
      updated: 0,
      remaining: 0,
      limited: false,
    });
    expect(called).toBe(false);
    expect(applied).toHaveLength(0);
  });

  it('jogo que o ITAD não conhece vira NOT_FOUND (cacheado), sem derrubar o resto', async () => {
    const { value, applied } = deps({
      itad: { ...itadOk, lookup: () => Promise.resolve(null) },
    });
    await refreshPrices(value, 'all', false);
    const item = applied[0]?.[0] as Record<string, Record<string, unknown>>;
    expect(item.itad).toEqual({ status: 'NOT_FOUND' });
    expect(item.steam).toMatchObject({ status: 'OK' });
  });

  it('429 da Steam interrompe a fila, grava o que deu e marca limited; falha comum só pula', async () => {
    let n = 0;
    const steam: SteamStorePort = {
      appDetails: (appid) => {
        n += 1;
        if (appid === '11') {
          return Promise.reject(new StoreError('unavailable'));
        }
        if (appid === '12') {
          return Promise.reject(new StoreError('rate_limited'));
        }
        return steamOk.appDetails(appid);
      },
    };
    const targets = [
      target({ game_id: 'a', steam_appid: '10', need_itad: false }),
      target({ game_id: 'b', steam_appid: '11', need_itad: false }),
      target({ game_id: 'c', steam_appid: '12', need_itad: false }),
      target({ game_id: 'd', steam_appid: '13', need_itad: false }),
    ];
    const { value, applied } = deps({ steam }, targets);
    const result = await refreshPrices(value, 'all', false);
    expect(result).toEqual({ updated: 1, remaining: 3, limited: true });
    expect(n).toBe(3);
    expect(applied[0]).toHaveLength(1);
  });

  it('sem nenhuma fonte configurada, not_configured; sem cota, rate_limited', async () => {
    await expect(
      refreshPrices(deps({ steam: null, itad: null }).value, 'all', false),
    ).rejects.toMatchObject({ code: 'not_configured' });
    await expect(
      refreshPrices(deps({ allow: () => Promise.resolve(false) }).value, 'all', false),
    ).rejects.toBeInstanceOf(RefreshError);
  });

  it('só o ITAD (sem chave Steam necessária): jogo sem appid é achado pelo título', async () => {
    let query: unknown;
    const { value } = deps(
      {
        itad: {
          ...itadOk,
          lookup: (q) => {
            query = q;
            return itadOk.lookup(q);
          },
        },
      },
      [target({ steam_appid: null, need_steam: false })],
    );
    await refreshPrices(value, 'wishlist', true);
    expect(query).toEqual({ title: 'Jogo' });
  });

  it('empresas do IGDB só entram quando a Steam não trouxe', async () => {
    const companies = () =>
      Promise.resolve(new Map([['77', { developers: ['IGDB Dev'], publishers: [] }]]));
    const { value, applied } = deps({ companies, steam: null }, [
      target({
        steam_appid: null,
        need_steam: false,
        need_itad: true,
        igdb_id: '77',
        need_companies: true,
      }),
    ]);
    await refreshPrices(value, 'all', false);
    const item = applied[0]?.[0];
    expect(item?.companies).toEqual({ developers: ['IGDB Dev'], publishers: [] });
  });
});

describe('franquias do IGDB (ADR-088 e ADR-109)', () => {
  const NOW = Date.parse('2026-12-26T00:00:00Z');
  const OUT = 1_318_896_000;
  const batman = { id: 1, name: 'Batman', slug: 'batman' };
  const arkham = { id: 9, name: 'Batman: Arkham', slug: 'batman-arkham' };
  const listed = (id: number, name: string, more: object = {}) => ({
    id,
    name,
    first_release_date: OUT,
    game_type: 0,
    franchises: [batman],
    ...more,
  });
  const ARKHAM = [
    listed(500, 'Batman: Arkham Asylum', { collections: [arkham] }),
    listed(501, 'Batman: Arkham City', { collections: [arkham] }),
    listed(502, 'Batman: Arkham Knight', { collections: [arkham] }),
  ];
  const BATMAN = [listed(100, 'Batman: The Movie'), ...ARKHAM, listed(101, 'LEGO Batman')];
  /** IGDB de mentira: os jogos pedidos e as duas listas. */
  const igdb = (games: object[], lists: Record<string, object[]> = {}) => {
    const query = vi.fn((_endpoint: string, body: string) => {
      const list = /where (franchises|collections) = \((\d+)\)/.exec(body);
      const all: Record<string, object[]> = {
        'franchises:1': BATMAN,
        'collections:9': ARKHAM,
        ...lists,
      };
      return Promise.resolve(
        list ? (all[`${list[1] ?? ''}:${list[2] ?? ''}`] ?? []) : (games as unknown),
      );
    });
    return { query };
  };

  it('fica na série que o título cita, e não na franquia ampla', async () => {
    const found = await franchisesForIgdbIds(
      igdb([
        { id: 502, name: 'Batman: Arkham Knight', franchises: [batman], collections: [arkham] },
        { id: 100, name: 'Batman: The Movie', franchise: batman },
      ]),
      ['502', '100'],
      NOW,
    );
    expect(found.get('502')).toMatchObject({
      kind: 'COLLECTION',
      name: 'Batman: Arkham',
      base_igdb_id: null,
    });
    expect(found.get('502')?.members).toHaveLength(3);
    expect(found.get('100')).toMatchObject({ kind: 'FRANCHISE', name: 'Batman' });
  });

  it('edição que o IGDB liga só à franquia ampla vai para a série do original', async () => {
    const found = await franchisesForIgdbIds(
      igdb([
        {
          id: 601,
          name: 'Batman: Arkham City - Game of the Year Edition',
          franchises: [batman],
        },
        {
          id: 600,
          name: 'Batman™: Arkham Asylum GOTY',
          version_parent: { id: 500, franchises: [batman], collections: [arkham] },
        },
      ]),
      ['601', '600'],
      NOW,
    );
    expect(found.get('601')).toMatchObject({ name: 'Batman: Arkham', base_igdb_id: 501 });
    expect(found.get('600')).toMatchObject({ name: 'Batman: Arkham', base_igdb_id: 500 });
  });

  it('subsérie dentro da série não vira franquia à parte', async () => {
    const origins = { id: 30, name: 'Batman: Arkham Origins', slug: 'batman-arkham-origins' };
    const list = [1, 2, 3].map((id) => listed(800 + id, `Batman: Arkham Origins ${String(id)}`));
    const found = await franchisesForIgdbIds(
      igdb(
        [
          {
            id: 503,
            name: 'Batman: Arkham Origins',
            franchises: [batman],
            collections: [origins, arkham],
          },
          { id: 504, name: 'Batman: Arkham Origins', collections: [arkham, origins] },
        ],
        { 'collections:30': list },
      ),
      ['503', '504'],
      NOW,
    );
    expect(found.get('503')?.name).toBe('Batman: Arkham');
    expect(found.get('504')?.name).toBe('Batman: Arkham');
  });

  it('série pequena demais não se separa da franquia', async () => {
    const telltale = { id: 20, name: 'Batman: The Telltale Series' };
    const found = await franchisesForIgdbIds(
      igdb(
        [
          {
            id: 700,
            name: 'Batman: The Telltale Series',
            franchise: batman,
            collections: [telltale],
          },
        ],
        { 'collections:20': [listed(700, 'Batman: The Telltale Series')] },
      ),
      ['700'],
      NOW,
    );
    expect(found.get('700')).toMatchObject({ kind: 'FRANCHISE', name: 'Batman' });
  });

  it('empate fica com a franquia; título que não cita nenhuma, com a principal', () => {
    const [franchise, series] = [
      { igdbId: 1, kind: 'FRANCHISE' as const, name: 'Syberia', slug: null },
      { igdbId: 2, kind: 'COLLECTION' as const, name: 'Syberia', slug: null },
    ];
    expect(groupInTitle('Syberia II', [franchise, series])).toBe(franchise);
    expect(groupInTitle('Amerzone', [franchise, series])).toBeNull();
    expect(plainTitle("Alan Wake - Collector's Edition")).toBe('alan wake');
  });

  it('sem franquia ou desconhecido fica consultado; o que passou do limite volta para a fila', async () => {
    const games = Array.from({ length: 20 }, (_, index) => ({
      id: index + 1,
      name: `Jogo ${String(index)}`,
      franchise: { id: 1000 + index, name: `Franquia ${String(index)}` },
    }));
    const client = igdb([...games, { id: 90, name: 'Sozinho' }]);
    const found = await franchisesForIgdbIds(
      client,
      [...games.map(({ id }) => String(id)), '90', '91'],
      NOW,
    );
    expect(client.query).toHaveBeenCalledTimes(17);
    expect(found.has('16')).toBe(true);
    expect(found.has('17')).toBe(false);
    expect(found.get('90')).toBeNull();
    expect(found.get('91')).toBeNull();
  });

  it('IGDB que cai no meio não perde o que já foi lido', async () => {
    const client = igdb([
      { id: 502, name: 'Batman: Arkham Knight', franchises: [batman], collections: [arkham] },
      { id: 100, name: 'Batman: The Movie', franchise: batman },
    ]);
    const answer = client.query.getMockImplementation();
    client.query.mockImplementation((endpoint, body) =>
      body.includes('franchises = (1)')
        ? Promise.reject(new Error('caiu'))
        : (answer?.(endpoint, body) ?? Promise.resolve([])),
    );
    const found = await franchisesForIgdbIds(client, ['502', '100'], NOW);
    expect([...found.keys()]).toEqual(['502']);
  });

  it('lista só o que já saiu: sem DLC, sem data e sem o que ainda vai lançar', () => {
    const members = parseMembers(
      [
        { id: 10, name: 'Dead Rising', first_release_date: 1155081600, cover: { image_id: 'co1' } },
        { id: 11, name: 'Dead Rising DLC', game_type: 1, first_release_date: OUT },
        { id: 12, name: 'Dead Rising Deluxe Remaster', category: 9, first_release_date: OUT },
        { id: 13, name: 'Cancelado', game_type: 0 },
        { id: 14, name: 'Ano que vem', game_type: 0, first_release_date: NOW / 1000 + 86_400 },
      ],
      NOW,
    ).map(({ member }) => member);
    expect(members.map((member) => member.title)).toEqual([
      'Dead Rising',
      'Dead Rising Deluxe Remaster',
    ]);
    expect(members[0]).toMatchObject({
      release_year: 2006,
      released_on: '2006-08-09',
      genre_ids: [],
      summary: null,
      cover_url: 'https://images.igdb.com/igdb/image/upload/t_cover_big_2x/co1.jpg',
    });
  });

  it('detalhes do jogo: banner, plataformas, empresas por papel e sinopse limpa (ADR-110)', () => {
    const [found] = parseMembers(
      [
        listed(1, 'Farol', {
          genres: [31, 'x'],
          platforms: [{ name: 'PC (Microsoft Windows)' }, { name: 'Xbox' }],
          screenshots: [{ image_id: 'sc1' }],
          artworks: [{ image_id: '../x' }, { image_id: 'ar1' }],
          involved_companies: [
            { developer: true, publisher: false, company: { name: 'Estúdio' } },
            { developer: false, publisher: true, company: { name: 'Editora' } },
          ],
          summary: 'Uma luz.',
        }),
      ],
      NOW,
    );
    expect(found?.member).toMatchObject({
      banner_url: 'https://images.igdb.com/igdb/image/upload/t_1080p/ar1.jpg',
      genre_ids: [31],
      platforms: ['PC', 'Xbox'],
      developers: ['Estúdio'],
      publishers: ['Editora'],
      summary: 'Uma luz.',
    });
  });
});

describe('fila de franquias (ADR-109)', () => {
  const data = { igdb_id: 9, kind: 'COLLECTION' as const, name: 'Batman: Arkham', slug: null };
  const deps = (more: Partial<FranchiseDeps> = {}): FranchiseDeps => ({
    allow: () => Promise.resolve(true),
    targets: () =>
      Promise.resolve({
        items: ['1', '2', '3', '4'].map((id) => ({ game_id: `g${id}`, igdb_id: id })),
        remaining: 9,
      }),
    find: () =>
      Promise.resolve(
        new Map([
          ['1', { ...data, members: [] }],
          ['2', { ...data, members: [], base_igdb_id: 1 }],
          ['3', null],
        ]),
      ),
    apply: () => Promise.resolve(),
    ...more,
  });

  it('grava o que achou, com a lista da franquia uma vez só, e conta o que falta', async () => {
    const apply = vi.fn(() => Promise.resolve());
    expect(await refreshFranchises(deps({ apply }))).toEqual({
      updated: 3,
      remaining: 6,
      limited: false,
    });
    expect(apply).toHaveBeenCalledExactlyOnceWith([
      { game_id: 'g1', franchise: { ...data, members: [] } },
      { game_id: 'g2', franchise: { ...data, base_igdb_id: 1 } },
      { game_id: 'g3', franchise: null },
    ]);
  });

  it('fila vazia não gasta cota; sem chave ou sem cota, erro estável', async () => {
    const allow = vi.fn(() => Promise.resolve(false));
    const empty = () => Promise.resolve({ items: [], remaining: 0 });
    expect(await refreshFranchises(deps({ allow, targets: empty }))).toMatchObject({ updated: 0 });
    expect(allow).not.toHaveBeenCalled();
    await expect(refreshFranchises(deps({ allow }))).rejects.toMatchObject({
      code: 'rate_limited',
    });
    await expect(refreshFranchises(deps({ find: null }))).rejects.toMatchObject({
      code: 'not_configured',
    });
  });
});
