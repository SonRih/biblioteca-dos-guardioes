import { vi } from 'vitest';

import type { GameSearchResult, Genre, Platform } from '../../domain/library/types';
import type { LibraryItem } from '../../domain/library/library';
import type { LibraryPort } from '../../domain/ports/library-port';

function platform(id: string, slug: string, name: string, extra: Partial<Platform> = {}): Platform {
  return { id, slug, name, parentId: null, kind: 'OTHER', custom: false, ...extra };
}

export const PLATFORMS: Platform[] = [
  platform('p-steam', 'steam', 'Steam', { kind: 'PC_STORE' }),
  platform('p-epic', 'epic', 'Epic Games Store', { kind: 'PC_STORE' }),
  platform('p-ps', 'playstation', 'PlayStation', { kind: 'CONSOLE' }),
  platform('p-ps2', 'ps2', 'PS2', { kind: 'CONSOLE', parentId: 'p-ps' }),
  platform('p-ps5', 'ps5', 'PS5', { kind: 'CONSOLE', parentId: 'p-ps' }),
  platform('p-other', 'other', 'Outra'),
];

export const GENRES: Genre[] = [
  { id: 'g-acao', slug: 'adventure', name: 'Aventura' },
  { id: 'g-tiro', slug: 'shooter', name: 'Tiro' },
];

export function searchResult(overrides: Partial<GameSearchResult> = {}): GameSearchResult {
  return {
    id: 'game-re4',
    title: 'Resident Evil 4',
    firstRelease: { date: '2023-01-01', precision: 'YEAR' },
    coverUrl: null,
    trackingHint: 'STORY',
    isManual: false,
    userGameId: null,
    related: [],
    ...overrides,
  };
}

export function libraryItem(overrides: Partial<LibraryItem> = {}): LibraryItem {
  return {
    userGameId: 'ug-1',
    gameId: 'game-1',
    title: 'Hades',
    coverUrl: null,
    bannerUrl: null,
    firstRelease: { date: '2020-01-01', precision: 'YEAR' },
    isManual: false,
    status: 'BACKLOG',
    holdReason: null,
    statusNote: null,
    statusChangedAt: '2026-10-01T12:00:00Z',
    trackingMode: 'STORY',
    featuredSlot: null,
    favorite: false,
    rating: null,
    completionRatingAvg: null,
    completionRatingCount: 0,
    progressPercent: null,
    visibility: 'PRIVATE',
    platformIds: [],
    genreIds: [],
    completionCount: 0,
    playtimeSeconds: 0,
    lastSessionOn: null,
    lastActivityAt: '2026-10-01T12:00:00Z',
    createdAt: '2026-10-01T12:00:00Z',
    ...overrides,
  };
}

/**
 * LibraryPort em memória: a busca filtra por título (sem acento/caixa) e as
 * escritas alteram a biblioteca devolvida depois, como o banco faria.
 */
export function createFakeLibrary(
  catalog: GameSearchResult[] = [searchResult()],
  initialItems: LibraryItem[] = [],
) {
  let items = initialItems;
  const custom: Platform[] = [];
  const normalize = (value: string) =>
    value
      .normalize('NFD')
      .replace(/\p{Diacritic}/gu, '')
      .toLowerCase();
  const patch = (userGameId: string, changes: Partial<LibraryItem>) => {
    items = items.map((item) => (item.userGameId === userGameId ? { ...item, ...changes } : item));
  };
  const library = {
    searchGames: vi.fn((query: string) =>
      Promise.resolve(
        catalog.filter((game) => normalize(game.title).includes(normalize(query.trim()))),
      ),
    ),
    listPlatforms: vi.fn(() => Promise.resolve([...PLATFORMS, ...custom])),
    createCustomPlatform: vi.fn<LibraryPort['createCustomPlatform']>((id, name) => {
      const clean = name.trim();
      const known = [...PLATFORMS, ...custom].find(
        (item) => normalize(item.name) === normalize(clean),
      );
      if (known) {
        return Promise.resolve(known.id);
      }
      custom.push(platform(id, `custom-${id}`, clean, { custom: true }));
      return Promise.resolve(id);
    }),
    renameCustomPlatform: vi.fn<LibraryPort['renameCustomPlatform']>(() => Promise.resolve()),
    listGenres: vi.fn(() => Promise.resolve(GENRES)),
    createManualGame: vi.fn<LibraryPort['createManualGame']>(() => Promise.resolve()),
    addToLibrary: vi.fn<LibraryPort['addToLibrary']>((userGameId) => Promise.resolve(userGameId)),
    listMyLibrary: vi.fn(() => Promise.resolve(items)),
    setStatus: vi.fn<LibraryPort['setStatus']>((userGameId, _eventId, status, holdReason) => {
      patch(userGameId, { status, holdReason });
      return Promise.resolve();
    }),
    completeGame: vi.fn<LibraryPort['completeGame']>((userGameId) => {
      const current = items.find((item) => item.userGameId === userGameId);
      patch(userGameId, {
        status: 'COMPLETED',
        holdReason: null,
        completionCount: (current?.completionCount ?? 0) + 1,
      });
      return Promise.resolve();
    }),
    setFavorite: vi.fn<LibraryPort['setFavorite']>((userGameId, favorite) => {
      patch(userGameId, { favorite });
      return Promise.resolve();
    }),
    setGamesVisibility: vi.fn<LibraryPort['setGamesVisibility']>((ids, visibility) => {
      const wanted = new Set(ids);
      let changed = 0;
      items = items.map((item) => {
        if (!wanted.has(item.userGameId) || item.visibility === visibility) return item;
        changed += 1;
        return { ...item, visibility };
      });
      return Promise.resolve(changed);
    }),
    setFeatured: vi.fn<LibraryPort['setFeatured']>((userGameId, slot) => {
      items = items.map((item) =>
        item.userGameId === userGameId
          ? { ...item, featuredSlot: slot }
          : slot !== null && item.featuredSlot === slot
            ? { ...item, featuredSlot: null }
            : item,
      );
      return Promise.resolve();
    }),
    trash: vi.fn<LibraryPort['trash']>((userGameId) => {
      items = items.filter((item) => item.userGameId !== userGameId);
      return Promise.resolve('lote-1');
    }),
  } satisfies LibraryPort;
  return { library, items: () => items };
}
