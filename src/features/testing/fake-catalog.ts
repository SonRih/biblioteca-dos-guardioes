import { vi } from 'vitest';

import type {
  ConnectionHealth,
  ExternalCandidate,
  ExternalResult,
  ExternalSearchOutcome,
} from '../../domain/catalog/types';
import type { CatalogPort } from '../../domain/ports/catalog-port';

export function externalCandidate(overrides: Partial<ExternalCandidate> = {}): ExternalCandidate {
  return {
    source: 'IGDB',
    externalId: '132181',
    title: 'Resident Evil 4',
    firstRelease: { date: '2023-03-24', precision: 'DAY' },
    coverUrl: 'https://images.igdb.com/igdb/image/upload/t_cover_small_2x/co6bo0.jpg',
    kind: 'REMAKE',
    editionTitle: null,
    parent: { externalId: '974', title: 'Resident Evil 4' },
    platforms: ['PC (Windows)', 'PS5'],
    genres: ['Tiro', 'Aventura'],
    trackingHint: null,
    catalogGameId: null,
    userGameId: null,
    ...overrides,
  };
}

export function externalResult(
  overrides: Partial<ExternalCandidate> = {},
  children: ExternalCandidate[] = [],
): ExternalResult {
  return { ...externalCandidate(overrides), children };
}

/**
 * CatalogPort em memória: a busca filtra por título; importar devolve um id
 * de catálogo estável por referência (importar de novo reaproveita).
 */
export function createFakeCatalog(
  results: ExternalResult[] = [],
  options: { outcome?: ExternalSearchOutcome; health?: ConnectionHealth[] } = {},
) {
  const normalize = (value: string) =>
    value
      .normalize('NFD')
      .replace(/\p{Diacritic}/gu, '')
      .toLowerCase();
  const catalog = {
    searchExternal: vi.fn<CatalogPort['searchExternal']>((query) =>
      Promise.resolve(
        options.outcome ?? {
          status: 'ok',
          results: results.filter((result) =>
            normalize(result.title).includes(normalize(query.trim())),
          ),
        },
      ),
    ),
    importExternal: vi.fn<CatalogPort['importExternal']>((_source, externalId) =>
      Promise.resolve({ status: 'ok', gameId: `catalogo-${externalId}`, userGameId: null }),
    ),
    connectionsHealth: vi.fn<CatalogPort['connectionsHealth']>(() =>
      Promise.resolve(options.health ?? [{ source: 'IGDB', status: 'available' }]),
    ),
  } satisfies CatalogPort;
  return { catalog };
}
