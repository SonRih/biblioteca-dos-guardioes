import { vi } from 'vitest';

import type { CharacterVersion } from '../../domain/characters/look';
import { heroTitles } from '../../domain/companions/display';
import {
  CompanionFailure,
  companionKey,
  type Companion,
  type CompanionCompletion,
  type CompanionOverview,
} from '../../domain/companions/types';
import type { CompanionsPort } from '../../domain/ports/companions-port';

export function companion(overrides: Partial<Companion> = {}): Companion {
  return {
    id: 'comp-1',
    name: 'Gih',
    nickname: null,
    note: null,
    color: null,
    icon: null,
    photoPath: null,
    look: null,
    titleKey: null,
    roomLevel: null,
    pose: null,
    pinned: false,
    linkedUserId: null,
    linkedUsername: null,
    linkedDisplayName: null,
    completionsCount: 0,
    gamesCount: 0,
    gamesLast12m: 0,
    firstCompletedOn: null,
    lastCompletedOn: null,
    togetherSeconds: 0,
    withDuration: 0,
    ...overrides,
  };
}

export function companionCompletion(
  overrides: Partial<CompanionCompletion> = {},
): CompanionCompletion {
  return {
    completionId: 'cmp-1',
    userGameId: 'ug-1',
    gameId: 'game-1',
    title: 'Brick by Brick',
    coverUrl: null,
    completedOn: '2026-01-26',
    precision: 'DAY',
    kind: 'MAIN',
    mode: 'COOP_ONLINE',
    rating: null,
    ...overrides,
  };
}

/** CompanionsPort em memória: mesma regra de nome único (sem caixa e acento) do servidor. */
export function createFakeCompanions(
  initial: Companion[] = [],
  completions: Record<string, CompanionCompletion[]> = {},
  overview: Partial<CompanionOverview> = {},
) {
  let items = [...initial];
  let versions: CharacterVersion[] = [];
  const companions = {
    list: vi.fn<CompanionsPort['list']>(() => Promise.resolve([...items])),
    completions: vi.fn<CompanionsPort['completions']>((id) =>
      Promise.resolve(completions[id] ?? []),
    ),
    save: vi.fn<CompanionsPort['save']>((input) => {
      const key = companionKey(input.name);
      if (items.some((item) => item.id !== input.id && companionKey(item.name) === key)) {
        return Promise.reject(new CompanionFailure('name_taken'));
      }
      const existing = items.find((item) => item.id === input.id);
      if (existing) {
        items = items.map((item) =>
          item.id === input.id
            ? {
                ...item,
                name: input.name.trim(),
                nickname: input.nickname ?? null,
                note: input.note ?? null,
                color: input.color ?? null,
                icon: input.icon ?? null,
              }
            : item,
        );
      } else {
        items = [
          ...items,
          companion({
            id: input.id,
            name: input.name.trim(),
            nickname: input.nickname ?? null,
            note: input.note ?? null,
            color: input.color ?? null,
            icon: input.icon ?? null,
          }),
        ];
      }
      return Promise.resolve();
    }),
    merge: vi.fn<CompanionsPort['merge']>((fromId, intoId) => {
      const from = items.find((item) => item.id === fromId);
      if (from) {
        items = items
          .filter((item) => item.id !== fromId)
          .map((item) =>
            item.id === intoId
              ? { ...item, completionsCount: item.completionsCount + from.completionsCount }
              : item,
          );
      }
      return Promise.resolve();
    }),
    link: vi.fn<CompanionsPort['link']>((id, friendUserId) => {
      items = items.map((item) =>
        item.id === id
          ? {
              ...item,
              linkedUserId: friendUserId,
              linkedUsername: friendUserId ? 'amigo' : null,
              linkedDisplayName: friendUserId ? 'Amigo' : null,
            }
          : item,
      );
      return Promise.resolve();
    }),
    remove: vi.fn<CompanionsPort['remove']>((id) => {
      const target = items.find((item) => item.id === id);
      if (target && target.completionsCount > 0) {
        return Promise.reject(new CompanionFailure('in_use'));
      }
      items = items.filter((item) => item.id !== id);
      return Promise.resolve();
    }),
    titles: vi.fn<CompanionsPort['titles']>(() =>
      Promise.resolve(
        heroTitles([
          { key: 'PRIMEIRA_FASE', value: 1, target: 1, done: true },
          { key: 'REVANCHE', value: 0, target: 1, done: false },
          { key: 'ANO_DE_OURO', value: 3, target: 5, done: false },
          { key: 'VELHA_GUARDA', value: 4, target: 3, done: true },
          { key: 'MARATONA', value: 62, target: 100, done: false },
        ]),
      ),
    ),
    setDisplay: vi.fn<CompanionsPort['setDisplay']>((id, display) => {
      items = items.map((item) => (item.id === id ? { ...item, ...display } : item));
      return Promise.resolve();
    }),
    setLook: vi.fn<CompanionsPort['setLook']>((id, look) => {
      items = items.map((item) => (item.id === id ? { ...item, look } : item));
      return Promise.resolve();
    }),
    versions: vi.fn<CompanionsPort['versions']>(() => Promise.resolve([...versions])),
    saveVersion: vi.fn<CompanionsPort['saveVersion']>((id, name, look) => {
      versions = id
        ? versions.map((item) => (item.id === id ? { id, name, look } : item))
        : [...versions, { id: `visual-${String(versions.length + 1)}`, name, look }];
      return Promise.resolve();
    }),
    removeVersion: vi.fn<CompanionsPort['removeVersion']>((id) => {
      versions = versions.filter((item) => item.id !== id);
      return Promise.resolve();
    }),
    setPhoto: vi.fn<CompanionsPort['setPhoto']>((id, image) => {
      items = items.map((item) =>
        item.id === id
          ? { ...item, photoPath: image ? `fake/${id}-${String(image.size)}` : null }
          : item,
      );
      return Promise.resolve();
    }),
    photoUrl: vi.fn<CompanionsPort['photoUrl']>((path) => Promise.resolve(`blob:${path}`)),
    setPinned: vi.fn<CompanionsPort['setPinned']>((id, pinned) => {
      items = items.map((item) => ({
        ...item,
        pinned: item.id === id ? pinned : pinned ? false : item.pinned,
      }));
      return Promise.resolve();
    }),
    overview: vi.fn<CompanionsPort['overview']>(() =>
      Promise.resolve({
        heroes: items.length,
        gamesTogether: 0,
        completionsTogether: 0,
        togetherDated: 0,
        datedCompletions: 0,
        togetherSeconds: 0,
        togetherWithDuration: 0,
        recent: [],
        ...overview,
      }),
    ),
  } satisfies CompanionsPort;
  return { companions };
}
