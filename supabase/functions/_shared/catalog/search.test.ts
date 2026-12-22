import { describe, expect, it, vi } from 'vitest';

import { igdbFixture } from '../../tests/fixtures/igdb.ts';
import { toCandidate } from '../igdb/mapper.ts';
import { igdbGamesSchema } from '../igdb/schemas.ts';
import {
  CatalogRequestError,
  searchCacheKey,
  searchCatalog,
  type CatalogDeps,
  type CatalogMatch,
} from './search.ts';
import { SourceUnavailable, type GameMetadataSource, type MetadataCandidate } from './types.ts';

const USER = '01920000-0000-7000-8000-0000000000aa';

function candidates(name: string): MetadataCandidate[] {
  return igdbGamesSchema.parse(igdbFixture(`search-${name}`)).map(toCandidate);
}

function fakeDeps(
  options: {
    search?: GameMetadataSource['search'];
    source?: null;
    allow?: boolean;
    matches?: Record<string, CatalogMatch>;
  } = {},
) {
  const cache = new Map<string, unknown>();
  const search = vi.fn<GameMetadataSource['search']>(
    options.search ?? (() => Promise.resolve(candidates('resident-evil-4'))),
  );
  const source: GameMetadataSource = {
    source: 'IGDB',
    search,
    getGame: () => Promise.resolve(null),
  };
  const deps = {
    source: options.source === null ? null : source,
    cache: {
      get: vi.fn((key: string) => Promise.resolve(cache.get(key) ?? null)),
      put: vi.fn((key: string, value: unknown) => {
        cache.set(key, JSON.parse(JSON.stringify(value)));
        return Promise.resolve();
      }),
    },
    allow: vi.fn(() => Promise.resolve(options.allow ?? true)),
    lookup: vi.fn((_userId: string, externalIds: string[]) =>
      Promise.resolve(
        new Map(Object.entries(options.matches ?? {}).filter(([id]) => externalIds.includes(id))),
      ),
    ),
    dimensions: vi.fn(() =>
      Promise.resolve({
        // Ordem da taxonomia própria (PC antes de PlayStation).
        platforms: new Map([
          [6, { id: 'p-windows', name: 'PC (Windows)' }],
          [167, { id: 'p-ps5', name: 'PS5' }],
          [48, { id: 'p-ps4', name: 'PS4' }],
        ]),
        genres: new Map([
          [5, { id: 'g-tiro', name: 'Tiro' }],
          [31, { id: 'g-aventura', name: 'Aventura' }],
        ]),
      }),
    ),
    recordHealth: vi.fn(() => Promise.resolve()),
    log: vi.fn(),
  } satisfies CatalogDeps;
  return { deps, search, cache };
}

async function code(promise: Promise<unknown>): Promise<string> {
  try {
    await promise;
    return 'ok';
  } catch (error) {
    return error instanceof CatalogRequestError ? error.code : 'outro';
  }
}

describe('searchCatalog', () => {
  it.each([
    [{}],
    [{ query: 'a' }],
    [{ query: 'x'.repeat(101) }],
    [{ query: 'Hades', year: 1800 }],
    [{ query: 42 }],
    [null],
  ])('pedido inválido %o é recusado sem consultar a fonte', async (body) => {
    const { deps, search } = fakeDeps();
    expect(await code(searchCatalog(deps, USER, body))).toBe('invalid_request');
    expect(search).not.toHaveBeenCalled();
  });

  it('cota do usuário esgotada: rate_limited, sem consultar a fonte', async () => {
    const { deps, search } = fakeDeps({ allow: false });
    expect(await code(searchCatalog(deps, USER, { query: 'Hades' }))).toBe('rate_limited');
    expect(deps.allow).toHaveBeenCalledWith(USER, 'search');
    expect(search).not.toHaveBeenCalled();
  });

  it('sem credencial: indisponível, com calma (não é erro)', async () => {
    const { deps } = fakeDeps({ source: null });
    await expect(searchCatalog(deps, USER, { query: 'Hades' })).resolves.toEqual({
      status: 'unavailable',
      source: 'IGDB',
      reason: 'unconfigured',
    });
  });

  it('fonte instável: indisponível, registra a saúde e loga só o código', async () => {
    const { deps } = fakeDeps({
      search: () => Promise.reject(new SourceUnavailable('unstable', 'upstream_5xx')),
    });
    await expect(searchCatalog(deps, USER, { query: 'Hades' })).resolves.toEqual({
      status: 'unavailable',
      source: 'IGDB',
      reason: 'unstable',
    });
    expect(deps.recordHealth).toHaveBeenCalledWith(false, 'upstream_5xx');
    expect(deps.log).toHaveBeenCalledWith('catalog_source_unavailable', {
      reason: 'unstable',
      code: 'upstream_5xx',
    });
  });

  it('erro inesperado não é engolido (a função responde 500 genérico)', async () => {
    const { deps } = fakeDeps({ search: () => Promise.reject(new Error('bug')) });
    expect(await code(searchCatalog(deps, USER, { query: 'Hades' }))).toBe('outro');
  });

  it('resultados ordenados, agrupados, com nomes da taxonomia própria', async () => {
    const { deps } = fakeDeps();
    const response = await searchCatalog(deps, USER, { query: 'Resident Evil 4' });
    if (response.status !== 'ok') {
      throw new Error('esperava ok');
    }
    expect(response.results.slice(0, 3).map((result) => result.externalId)).toEqual([
      '974',
      '132181',
      '20065',
    ]);
    const remake = response.results[1];
    expect(remake).toMatchObject({
      source: 'IGDB',
      kind: 'REMAKE',
      parent: { externalId: '974', title: 'Resident Evil 4' },
      catalogGameId: null,
      userGameId: null,
    });
    expect(remake?.platforms).toEqual(['PC (Windows)', 'PS5', 'PS4']);
    expect(remake?.genres).toEqual(['Tiro', 'Aventura']);
    expect(remake?.children.map((child) => child.externalId)).toContain('284920');
    expect(response.results.length).toBeLessThanOrEqual(20);
  });

  it('marca o que já está no catálogo e na biblioteca de quem busca', async () => {
    const { deps } = fakeDeps({
      matches: { '974': { gameId: 'game-re4', userGameId: 'ug-re4' } },
    });
    const response = await searchCatalog(deps, USER, { query: 'Resident Evil 4' });
    expect(response.status === 'ok' && response.results[0]).toMatchObject({
      externalId: '974',
      catalogGameId: 'game-re4',
      userGameId: 'ug-re4',
    });
    expect(deps.lookup).toHaveBeenCalledWith(USER, expect.arrayContaining(['974', '132181']));
  });

  it('cache por termo normalizado: a segunda busca não chama a fonte', async () => {
    const { deps, search } = fakeDeps();
    await searchCatalog(deps, USER, { query: 'Resident Evil 4' });
    await searchCatalog(deps, USER, { query: 'resident  evil: 4' });
    expect(search).toHaveBeenCalledTimes(1);
    expect(deps.cache.put).toHaveBeenCalledWith(
      searchCacheKey('IGDB', 'Resident Evil 4'),
      expect.any(Array),
      600,
    );
    expect(deps.recordHealth).toHaveBeenCalledWith(true, null);
  });

  it('cache corrompido é ignorado (consulta a fonte de novo)', async () => {
    const { deps, search, cache } = fakeDeps();
    cache.set(searchCacheKey('IGDB', 'Hades'), [{ lixo: true }]);
    await searchCatalog(deps, USER, { query: 'Hades' });
    expect(search).toHaveBeenCalledTimes(1);
  });

  it('erro de digitação: sem resultado exato, busca pela palavra e mostra só o parecido (14.6E)', async () => {
    const hollow = [
      { externalId: '14593', title: 'Hollow Knight' },
      { externalId: '1', title: 'Hollow Point' },
    ].map((item) => ({
      ...item,
      firstRelease: { date: null, precision: 'UNKNOWN' as const },
      coverUrl: null,
      kind: 'MAIN' as const,
      editionTitle: null,
      parent: null,
      platformExternalIds: [],
      genreExternalIds: [],
      trackingHint: null,
    }));
    const { deps, search } = fakeDeps({
      search: (term) => Promise.resolve(term === 'hollow' ? hollow : []),
    });
    const response = await searchCatalog(deps, USER, { query: 'Hollow knigth' });
    expect(response.status).toBe('ok');
    if (response.status !== 'ok') return;
    expect(response.results.map((result) => result.title)).toEqual(['Hollow Knight']);
    expect(search).toHaveBeenCalledWith('hollow');
  });

  it('modo vínculo: só sugestões seguras, o ano desempata', async () => {
    const { deps } = fakeDeps();
    const response = await searchCatalog(deps, USER, {
      query: 'Resident Evil 4',
      year: 2023,
      link: true,
    });
    expect(response.status === 'ok' && response.results.map((r) => r.externalId)).toEqual([
      '132181',
    ]);
  });
});
