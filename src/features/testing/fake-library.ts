import { vi } from 'vitest';

import type {
  GameSearchResult,
  Genre,
  ManualGameInput,
  Platform,
} from '../../domain/library/types';
import type { LibraryPort } from '../../domain/ports/library-port';

export const PLATFORMS: Platform[] = [
  { id: 'p-steam', slug: 'steam', name: 'Steam' },
  { id: 'p-epic', slug: 'epic', name: 'Epic Games Store' },
  { id: 'p-ps', slug: 'playstation', name: 'PlayStation' },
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

/** LibraryPort em memória: a busca filtra por título (sem acento/caixa). */
export function createFakeLibrary(catalog: GameSearchResult[] = [searchResult()]) {
  const normalize = (value: string) =>
    value
      .normalize('NFD')
      .replace(/\p{Diacritic}/gu, '')
      .toLowerCase();
  const library = {
    searchGames: vi.fn((query: string) =>
      Promise.resolve(
        catalog.filter((game) => normalize(game.title).includes(normalize(query.trim()))),
      ),
    ),
    listPlatforms: vi.fn(() => Promise.resolve(PLATFORMS)),
    listGenres: vi.fn(() => Promise.resolve(GENRES)),
    createManualGame: vi.fn<(gameId: string, input: ManualGameInput) => Promise<void>>(() =>
      Promise.resolve(),
    ),
    addToLibrary: vi.fn<LibraryPort['addToLibrary']>((userGameId) => Promise.resolve(userGameId)),
  } satisfies LibraryPort;
  return { library };
}
