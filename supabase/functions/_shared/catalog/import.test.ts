import { describe, expect, it, vi } from 'vitest';

import { igdbFixture } from '../../tests/fixtures/igdb.ts';
import { toGame } from '../igdb/mapper.ts';
import { igdbGamesSchema } from '../igdb/schemas.ts';
import { connectionStatus } from './health.ts';
import { importCatalogGame, type CatalogGameInput, type ImportDeps } from './import.ts';
import { CatalogRequestError } from './search.ts';
import { SourceUnavailable, type GameMetadataSource, type MetadataGame } from './types.ts';

const USER = '01920000-0000-7000-8000-0000000000aa';

function game(id: string): MetadataGame {
  const raw = igdbGamesSchema.parse(igdbFixture(`game-${id}`))[0];
  if (!raw) {
    throw new Error('fixture vazia');
  }
  return toGame(raw);
}

function fakeDeps(
  options: {
    getGame?: GameMetadataSource['getGame'];
    source?: null;
    allow?: boolean;
    existing?: { gameId: string; userGameId: string | null };
  } = {},
) {
  const getGame = vi.fn<GameMetadataSource['getGame']>(
    options.getGame ?? ((id) => Promise.resolve(game(id))),
  );
  const saved: CatalogGameInput[] = [];
  const save = vi.fn((input: CatalogGameInput) => {
    saved.push(input);
    return Promise.resolve({ gameId: 'game-novo', created: true });
  });
  const deps = {
    source:
      options.source === null
        ? null
        : { source: 'IGDB' as const, search: () => Promise.resolve([]), getGame },
    allow: vi.fn(() => Promise.resolve(options.allow ?? true)),
    findByRef: vi.fn(() => Promise.resolve(options.existing ?? null)),
    dimensions: () =>
      Promise.resolve({
        platforms: new Map([
          [6, { id: 'p-windows', name: 'PC (Windows)' }],
          [14, { id: 'p-mac', name: 'Mac' }],
          [167, { id: 'p-ps5', name: 'PS5' }],
        ]),
        // Ordem da taxonomia (alfabética), diferente da ordem da fonte.
        genres: new Map([
          [31, { id: 'g-aventura', name: 'Aventura' }],
          [9, { id: 'g-quebra', name: 'Quebra-cabeça' }],
          [5, { id: 'g-tiro', name: 'Tiro' }],
        ]),
      }),
    save,
    recordHealth: vi.fn(() => Promise.resolve()),
    log: vi.fn(),
  } satisfies ImportDeps;
  return { deps, getGame, save, saved };
}

async function code(promise: Promise<unknown>): Promise<string> {
  try {
    await promise;
    return 'ok';
  } catch (error) {
    return error instanceof CatalogRequestError ? error.code : 'outro';
  }
}

describe('importCatalogGame', () => {
  it.each([
    [{}],
    [{ source: 'STEAM', externalId: '1' }],
    [{ source: 'IGDB', externalId: '0' }],
    [{ source: 'IGDB', externalId: '1; drop table games' }],
    [{ source: 'IGDB', externalId: 132181 }],
  ])('pedido inválido %o', async (body) => {
    const { deps, getGame } = fakeDeps();
    expect(await code(importCatalogGame(deps, USER, body))).toBe('invalid_request');
    expect(getGame).not.toHaveBeenCalled();
  });

  it('cota esgotada', async () => {
    const { deps } = fakeDeps({ allow: false });
    expect(await code(importCatalogGame(deps, USER, { source: 'IGDB', externalId: '974' }))).toBe(
      'rate_limited',
    );
    expect(deps.allow).toHaveBeenCalledWith(USER, 'import');
  });

  it('já no catálogo: reaproveita sem consultar a fonte (funciona com o IGDB fora do ar)', async () => {
    const { deps, getGame, save } = fakeDeps({
      source: null,
      existing: { gameId: 'game-re4', userGameId: 'ug-1' },
    });
    await expect(
      importCatalogGame(deps, USER, { source: 'IGDB', externalId: '974' }),
    ).resolves.toEqual({ status: 'ok', gameId: 'game-re4', created: false, userGameId: 'ug-1' });
    expect(getGame).not.toHaveBeenCalled();
    expect(save).not.toHaveBeenCalled();
  });

  it('sem credencial e fora do catálogo: indisponível', async () => {
    const { deps } = fakeDeps({ source: null });
    await expect(
      importCatalogGame(deps, USER, { source: 'IGDB', externalId: '974' }),
    ).resolves.toEqual({ status: 'unavailable', source: 'IGDB', reason: 'unconfigured' });
  });

  it('fonte instável: indisponível e saúde registrada', async () => {
    const { deps, save } = fakeDeps({
      getGame: () => Promise.reject(new SourceUnavailable('unstable', 'timeout')),
    });
    await expect(
      importCatalogGame(deps, USER, { source: 'IGDB', externalId: '974' }),
    ).resolves.toMatchObject({ status: 'unavailable', reason: 'unstable' });
    expect(deps.recordHealth).toHaveBeenCalledWith(false, 'timeout');
    expect(save).not.toHaveBeenCalled();
  });

  it('id que a fonte não tem: not_found', async () => {
    const { deps } = fakeDeps({ getGame: () => Promise.resolve(null) });
    expect(await code(importCatalogGame(deps, USER, { source: 'IGDB', externalId: '9' }))).toBe(
      'not_found',
    );
  });

  it('grava na taxonomia própria: gênero principal = o primeiro da fonte; relações', async () => {
    const { deps, saved } = fakeDeps();
    await expect(
      importCatalogGame(deps, USER, { source: 'IGDB', externalId: '132181' }),
    ).resolves.toEqual({ status: 'ok', gameId: 'game-novo', created: true, userGameId: null });
    const input = saved[0];
    expect(input).toMatchObject({
      source: 'IGDB',
      externalId: '132181',
      title: 'Resident Evil 4',
      firstRelease: { date: '2023-03-24', precision: 'DAY' },
      // Fonte: [5 tiro, 9 quebra-cabeça, 31 aventura].
      genreIds: ['g-tiro', 'g-quebra', 'g-aventura'],
      platformIds: ['p-windows', 'p-mac', 'p-ps5'],
    });
    expect(input?.coverUrl).toMatch(/\/t_cover_big_2x\//);
    expect(input?.bannerUrl).toMatch(/\/t_1080p\//);
    expect(input?.relations).toContainEqual({
      relation: 'REMAKE_OF',
      direction: 'to',
      externalId: '974',
    });
    expect(deps.recordHealth).toHaveBeenCalledWith(true, null);
  });
});

describe('connectionStatus', () => {
  const now = Date.parse('2026-10-15T12:00:00Z');
  const ago = (minutes: number) => new Date(now - minutes * 60_000).toISOString();

  it('sem credencial', () => {
    expect(connectionStatus(false, null, now)).toBe('unconfigured');
  });

  it('sem histórico ou só sucesso: disponível', () => {
    expect(connectionStatus(true, null, now)).toBe('available');
    expect(connectionStatus(true, { lastSuccessAt: ago(1), lastFailureAt: null }, now)).toBe(
      'available',
    );
  });

  it('falha recente depois do último sucesso: instável', () => {
    expect(connectionStatus(true, { lastSuccessAt: ago(20), lastFailureAt: ago(5) }, now)).toBe(
      'unstable',
    );
    expect(connectionStatus(true, { lastSuccessAt: null, lastFailureAt: ago(5) }, now)).toBe(
      'unstable',
    );
  });

  it('sucesso depois da falha, ou falha antiga: disponível', () => {
    expect(connectionStatus(true, { lastSuccessAt: ago(1), lastFailureAt: ago(5) }, now)).toBe(
      'available',
    );
    expect(connectionStatus(true, { lastSuccessAt: null, lastFailureAt: ago(45) }, now)).toBe(
      'available',
    );
  });
});
