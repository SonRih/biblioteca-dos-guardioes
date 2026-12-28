import { vi } from 'vitest';

import type { Collection, WantedGame } from '../../domain/collections/collections';
import type { CollectionsPort } from '../../domain/ports/collections-port';

export function collection(overrides: Partial<Collection> = {}): Collection {
  return {
    id: 'col-1',
    name: 'No radar',
    description: null,
    visibility: 'PRIVATE',
    sortOrder: 0,
    coverUserGameId: null,
    userGameIds: [],
    createdAt: '2026-10-01T12:00:00Z',
    ...overrides,
  };
}

/** Listas em memória, com a mesma semântica das RPCs (idempotência, ordem, lote). */
export function createFakeCollections(initial: Collection[] = [], wantedGames: WantedGame[] = []) {
  let wanted = [...wantedGames];
  let lists = initial.map((item) => ({ ...item, userGameIds: [...item.userGameIds] }));
  const find = (id: string) => {
    const found = lists.find((item) => item.id === id);
    if (!found) {
      throw new Error('lista não encontrada');
    }
    return found;
  };
  const collections = {
    listMine: vi.fn(() =>
      Promise.resolve(lists.map((item) => ({ ...item, userGameIds: [...item.userGameIds] }))),
    ),
    create: vi.fn<CollectionsPort['create']>((id, input, sortOrder) => {
      lists.push(collection({ id, ...input, sortOrder }));
      return Promise.resolve();
    }),
    update: vi.fn<CollectionsPort['update']>((id, changes) => {
      Object.assign(find(id), changes);
      return Promise.resolve();
    }),
    trash: vi.fn<CollectionsPort['trash']>((id) => {
      lists = lists.filter((item) => item.id !== id);
      return Promise.resolve(`lote-${id}`);
    }),
    addGame: vi.fn<CollectionsPort['addGame']>((id, userGameId) => {
      const list = find(id);
      if (!list.userGameIds.includes(userGameId)) {
        list.userGameIds.push(userGameId);
      }
      return Promise.resolve();
    }),
    removeGame: vi.fn<CollectionsPort['removeGame']>((id, userGameId) => {
      const list = find(id);
      const had = list.userGameIds.includes(userGameId);
      list.userGameIds = list.userGameIds.filter((item) => item !== userGameId);
      return Promise.resolve(had ? `lote-${userGameId}` : null);
    }),
    reorder: vi.fn<CollectionsPort['reorder']>((id, userGameIds) => {
      find(id).userGameIds = [...userGameIds];
      return Promise.resolve();
    }),
    listWanted: vi.fn(() => Promise.resolve([...wanted])),
    addWanted: vi.fn<CollectionsPort['addWanted']>((collectionId, gameId) => {
      wanted.push({
        id: `w-${gameId}`,
        collectionId,
        gameId,
        title: gameId,
        coverUrl: null,
        year: null,
      });
      return Promise.resolve();
    }),
    removeWanted: vi.fn<CollectionsPort['removeWanted']>((id) => {
      wanted = wanted.filter((item) => item.id !== id);
      return Promise.resolve();
    }),
  } satisfies CollectionsPort;
  return { collections };
}
