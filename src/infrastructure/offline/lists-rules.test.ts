import 'fake-indexeddb/auto';

import { describe, expect, it, vi } from 'vitest';

import type { Collection } from '../../domain/collections/collections';
import type { CaptureDetails, CaptureUpload, Journey } from '../../domain/journey/types';
import type { LibraryItem } from '../../domain/library/library';
import type { Purchase } from '../../domain/purchases/purchases';
import type { WishlistItem } from '../../domain/wishlist/wishlist';
import type { AppSupabaseClient } from '../supabase/client';
import { createRegistry } from './decorate';
import { createOfflineEngine, type Rebaser } from './engine';
import { JOURNEY_DUPLICATE_OK, createJourneyOffline } from './journey-rules';
import { LISTS_DUPLICATE_OK, createListsOffline } from './lists-rules';
import { manualConnectivity } from './network';

const UG = '0190aaaa-0000-7000-8000-000000000001';
const NEW_UG = '0190aaaa-0000-7000-8000-000000000009';

const wish = (): WishlistItem => ({
  id: 'w1',
  gameId: 'g7',
  title: 'Hollow Knight',
  coverUrl: null,
  firstRelease: { date: null, precision: 'UNKNOWN' },
  priority: null,
  note: null,
  lowestPrice: null,
  acceptMin: null,
  acceptMax: null,
  currentPrice: null,
  currency: 'BRL',
  platformId: null,
  visibility: 'PRIVATE',
  converted: null,
  createdAt: '2026-12-01T00:00:00Z',
});

let counter = 0;
function setup() {
  const connectivity = manualConnectivity(true);
  const registry = createRegistry();
  const rebasers: Record<string, Rebaser> = {};
  const engine = createOfflineEngine({
    connectivity,
    executors: registry.executors,
    rebasers,
    duplicateIsOk: new Set([...JOURNEY_DUPLICATE_OK, ...LISTS_DUPLICATE_OK]),
    pull: () => Promise.resolve({ rows: [], cursor: 0, hasMore: false }),
    describeError: () => 'erro',
    random: () => 1,
    setTimer: () => 0,
    clearTimer: () => undefined,
  });
  const onlineWishlist = {
    listMine: vi.fn(() => Promise.resolve([wish()])),
    convert: vi.fn(() => Promise.resolve('batch')),
  };
  const onlineCollections = {
    listMine: vi.fn(() => Promise.resolve([] as Collection[])),
    create: vi.fn(() => Promise.resolve()),
    addGame: vi.fn(() => Promise.resolve()),
  };
  const onlinePurchases = {
    listForGame: vi.fn(() => Promise.resolve([] as Purchase[])),
    listPricedGameIds: vi.fn(() => Promise.resolve([])),
    costStats: vi.fn(() => Promise.resolve({})),
    save: vi.fn(() => Promise.resolve()),
  };
  const onlineJourney = {
    getJourney: vi.fn((): Promise<Journey> =>
      Promise.resolve({
        userGameId: UG,
        sessions: [],
        completions: [],
        moments: [],
        captures: [],
        achievements: [],
      }),
    ),
    listHallOfFame: vi.fn(() => Promise.resolve([])),
    uploadCapture: vi.fn(() => Promise.resolve()),
  };
  const onlineLibrary = {
    listMyLibrary: vi.fn(() => Promise.resolve([] as LibraryItem[])),
    listPlatforms: vi.fn(() => Promise.resolve([])),
    listGenres: vi.fn(() => Promise.resolve([])),
    searchGames: vi.fn(() => Promise.resolve([])),
  };
  const lists = createListsOffline(
    {
      collections: onlineCollections as never,
      wishlist: onlineWishlist as never,
      purchases: onlinePurchases as never,
    },
    engine,
    registry,
  );
  const offline = createJourneyOffline(
    {
      library: onlineLibrary as never,
      game: {} as never,
      journey: onlineJourney as never,
      data: {} as never,
    },
    null as unknown as AppSupabaseClient,
    engine,
    registry,
    rebasers,
  );
  counter += 1;
  return {
    engine,
    connectivity,
    lists,
    offline,
    onlineWishlist,
    onlineCollections,
    onlinePurchases,
    onlineJourney,
    user: `l-${String(counter)}-${String(Date.now())}`,
  };
}

describe('listas offline (Fase 10C)', () => {
  it('"Comprei" offline: o item vira comprado, o jogo entra na biblioteca e o envio é uma chamada só', async () => {
    const t = setup();
    await t.engine.setUser(t.user);
    await t.lists.wishlist.listMine();
    await t.offline.library.listMyLibrary();
    t.connectivity.set(false);

    await t.lists.wishlist.convert('w1', NEW_UG, {
      status: 'BACKLOG',
      platformId: null,
      paidAmount: 19.9,
    });
    const [item] = await t.lists.wishlist.listMine();
    expect(item?.converted?.paidAmount).toBe(19.9);
    const library = await t.offline.library.listMyLibrary();
    expect(library.find((i) => i.userGameId === NEW_UG)?.title).toBe('Hollow Knight');

    t.connectivity.set(true);
    await t.engine.syncNow();
    expect(t.onlineWishlist.convert).toHaveBeenCalledTimes(1);
    expect(t.onlineWishlist.convert).toHaveBeenCalledWith('w1', NEW_UG, {
      status: 'BACKLOG',
      platformId: null,
      paidAmount: 19.9,
    });
    expect(t.engine.getSnapshot().pending).toBe(0);
  });

  it('lista criada offline e jogo adicionado seguem na ordem de gravação', async () => {
    const t = setup();
    await t.engine.setUser(t.user);
    await t.lists.collections.listMine();
    t.connectivity.set(false);
    await t.lists.collections.create('c1', { name: 'Favoritos de 2026', description: null }, 0);
    await t.lists.collections.addGame('c1', UG, 'e1');
    const [collection] = await t.lists.collections.listMine();
    expect(collection?.name).toBe('Favoritos de 2026');
    expect(collection?.userGameIds).toEqual([UG]);

    const order: string[] = [];
    t.onlineCollections.create.mockImplementation(() => {
      order.push('create');
      return Promise.resolve();
    });
    t.onlineCollections.addGame.mockImplementation(() => {
      order.push('addGame');
      return Promise.resolve();
    });
    t.connectivity.set(true);
    await t.engine.syncNow();
    expect(order).toEqual(['create', 'addGame']);
  });

  it('compra registrada offline aparece na lista do jogo', async () => {
    const t = setup();
    await t.engine.setUser(t.user);
    await t.lists.purchases.listForGame(UG);
    t.connectivity.set(false);
    await t.lists.purchases.save(
      'p1',
      UG,
      {
        platformId: null,
        store: 'Steam',
        amount: 30,
        currency: 'BRL',
        purchasedOn: { date: '2026-12-15', precision: 'DAY' },
        note: null,
      },
      true,
    );
    const purchases = await t.lists.purchases.listForGame(UG);
    expect(purchases[0]).toMatchObject({ id: 'p1', amount: 30, store: 'Steam' });
  });
});

describe('capturas offline (Fase 10C)', () => {
  const upload = (): CaptureUpload => ({
    image: new Blob(['imagem'], { type: 'image/webp' }),
    mimeType: 'image/webp',
    width: 10,
    height: 10,
    thumbnail: null,
  });
  const details: CaptureDetails = {
    caption: 'Chefe final',
    takenOn: { date: '2026-12-15', precision: 'DAY' },
    completionId: null,
    momentId: null,
    visibility: null,
  };

  it('guarda o arquivo na fila, mostra a prévia e só envia quando a conexão volta', async () => {
    URL.createObjectURL = vi.fn(() => 'blob:previa');
    const t = setup();
    await t.engine.setUser(t.user);
    await t.offline.journey.getJourney(UG);
    t.connectivity.set(false);

    await t.offline.journey.uploadCapture(UG, 'cap-1', upload(), details);
    expect(t.onlineJourney.uploadCapture).not.toHaveBeenCalled();
    const journey = await t.offline.journey.getJourney(UG);
    expect(journey.captures[0]).toMatchObject({ id: 'cap-1', thumbUrl: 'blob:previa' });
    const [pending] = await t.engine.listItems();
    expect(pending?.label).toBe('Enviar uma captura');

    t.connectivity.set(true);
    await t.engine.syncNow();
    expect(t.onlineJourney.uploadCapture).toHaveBeenCalledTimes(1);
    // O arquivo em si só atravessa o IndexedDB de verdade no navegador (coberto no Playwright).
    expect(t.onlineJourney.uploadCapture.mock.calls[0]?.slice(0, 2)).toEqual([UG, 'cap-1']);
    expect(t.engine.getSnapshot().pending).toBe(0);
  });
});
