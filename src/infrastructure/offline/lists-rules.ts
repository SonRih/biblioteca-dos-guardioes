import type { Collection, CollectionInput } from '../../domain/collections/collections';
import type { LibraryItem } from '../../domain/library/library';
import type { CollectionsPort } from '../../domain/ports/collections-port';
import type { PurchasesPort } from '../../domain/ports/purchases-port';
import type { WishlistPort } from '../../domain/ports/wishlist-port';
import type { Purchase, PurchaseInput } from '../../domain/purchases/purchases';
import type { WishlistInput, WishlistItem } from '../../domain/wishlist/wishlist';
import { decoratePort, offlineBatchId, type OfflineRegistry, type WriteRule } from './decorate';
import type { OfflineEngine } from './engine';

/**
 * Regras offline de coleções, wishlist e compras (Fase 10C, ADR-058). Mesma ideia da
 * jornada: a escrita vai para a fila, a leitura mostra o último resultado com as
 * pendências por cima. "Comprei" é uma única operação (jogo + compra) enviada na ordem.
 */

const collectionKey = (id: string) => `collection:${id}`;
const wishlistKey = (id: string) => `wishlist:${id}`;
const existsKey = (id: string) => `ug_new:${id}`;

interface ConvertOptions {
  status: 'BACKLOG' | 'PLAYING';
  platformId: string | null;
  paidAmount: number | null;
}

export interface ListsOffline {
  collections: CollectionsPort;
  wishlist: WishlistPort;
  purchases: PurchasesPort;
  /** Baixa listas, wishlist e custos para o modo offline. */
  prefetch(): Promise<void>;
}

export const LISTS_DUPLICATE_OK: ReadonlySet<string> = new Set([
  'collections.create',
  'collections.addGame',
  'wishlist.add',
]);

export function createListsOffline(
  online: { collections: CollectionsPort; wishlist: WishlistPort; purchases: PurchasesPort },
  engine: OfflineEngine,
  registry: OfflineRegistry,
): ListsOffline {
  const patchCollection = (
    data: Collection[],
    id: string,
    patch: (c: Collection) => Partial<Collection>,
  ) => data.map((c) => (c.id === id ? { ...c, ...patch(c) } : c));

  const collectionRules: Record<string, WriteRule> = {
    create: {
      op: 'collections.create',
      keys: ([id]: [string]) => [collectionKey(id)],
      label: ([, input]: [string, CollectionInput]) => `Criar a lista “${input.name}”`,
      overlays: [
        {
          read: 'collections.listMine',
          apply: (data: Collection[], [id, input, sortOrder]: [string, CollectionInput, number]) =>
            data.some((c) => c.id === id)
              ? data
              : [
                  ...data,
                  {
                    id,
                    name: input.name,
                    description: input.description,
                    visibility: 'PRIVATE',
                    sortOrder,
                    coverUserGameId: null,
                    userGameIds: [],
                    createdAt: new Date().toISOString(),
                  } as Collection,
                ],
        },
      ],
    },
    update: {
      op: 'collections.update',
      keys: ([id]: [string]) => [collectionKey(id)],
      label: () => 'Editar uma lista',
      overlays: [
        {
          read: 'collections.listMine',
          apply: (
            data: Collection[],
            [id, changes]: [string, Partial<Collection> & Partial<CollectionInput>],
          ) =>
            patchCollection(data, id, () => ({
              ...(changes.name !== undefined && { name: changes.name }),
              ...(changes.description !== undefined && { description: changes.description }),
              ...(changes.visibility !== undefined && { visibility: changes.visibility }),
              ...(changes.coverUserGameId !== undefined && {
                coverUserGameId: changes.coverUserGameId,
              }),
            })),
        },
      ],
    },
    trash: {
      op: 'collections.trash',
      keys: ([id]: [string]) => [collectionKey(id)],
      label: () => 'Apagar uma lista',
      queued: (_args: unknown, seq: number) => offlineBatchId(seq),
      overlays: [
        {
          read: 'collections.listMine',
          apply: (data: Collection[], [id]: [string]) => data.filter((c) => c.id !== id),
        },
      ],
    },
    addGame: {
      op: 'collections.addGame',
      keys: ([collectionId, userGameId]: [string, string]) => [
        collectionKey(collectionId),
        existsKey(userGameId),
      ],
      label: () => 'Adicionar um jogo a uma lista',
      overlays: [
        {
          read: 'collections.listMine',
          apply: (data: Collection[], [collectionId, userGameId]: [string, string]) =>
            patchCollection(data, collectionId, (c) => ({
              userGameIds: c.userGameIds.includes(userGameId)
                ? c.userGameIds
                : [...c.userGameIds, userGameId],
            })),
        },
      ],
    },
    removeGame: {
      op: 'collections.removeGame',
      keys: ([collectionId]: [string]) => [collectionKey(collectionId)],
      label: () => 'Tirar um jogo de uma lista',
      queued: () => null,
      overlays: [
        {
          read: 'collections.listMine',
          apply: (data: Collection[], [collectionId, userGameId]: [string, string]) =>
            patchCollection(data, collectionId, (c) => ({
              userGameIds: c.userGameIds.filter((id) => id !== userGameId),
            })),
        },
      ],
    },
    reorder: {
      op: 'collections.reorder',
      keys: ([collectionId]: [string]) => [collectionKey(collectionId)],
      label: () => 'Reordenar uma lista',
      overlays: [
        {
          read: 'collections.listMine',
          apply: (data: Collection[], [collectionId, ids]: [string, string[]]) =>
            patchCollection(data, collectionId, () => ({ userGameIds: ids })),
        },
      ],
    },
  };

  const patchWishlist = (
    data: WishlistItem[],
    id: string,
    patch: (item: WishlistItem) => Partial<WishlistItem>,
  ) => data.map((item) => (item.id === id ? { ...item, ...patch(item) } : item));

  const wishlistRules: Record<string, WriteRule> = {
    add: {
      op: 'wishlist.add',
      keys: ([itemId]: [string]) => [wishlistKey(itemId)],
      label: () => 'Adicionar à wishlist',
      meta: async ([, gameId]: [string, string]) => {
        const cached = await engine.loadRead(`game-info:${gameId}`);
        return { info: cached?.data ?? null };
      },
      overlays: [
        {
          read: 'wishlist.listMine',
          apply: (
            data: WishlistItem[],
            [itemId, gameId, input]: [string, string, WishlistInput],
            _read: unknown,
            meta: {
              info: {
                title: string;
                coverUrl: string | null;
                firstRelease: WishlistItem['firstRelease'];
              } | null;
            },
          ) =>
            data.some((i) => i.id === itemId)
              ? data
              : [
                  {
                    id: itemId,
                    gameId,
                    title: meta.info?.title ?? 'Jogo adicionado offline',
                    coverUrl: meta.info?.coverUrl ?? null,
                    firstRelease: meta.info?.firstRelease ?? { date: null, precision: 'UNKNOWN' },
                    priority: input.priority,
                    note: input.note,
                    lowestPrice:
                      input.lowestPrice === null
                        ? null
                        : {
                            amount: input.lowestPrice,
                            on: input.lowestOn,
                            store: input.lowestStore,
                          },
                    acceptMin: input.acceptMin,
                    acceptMax: input.acceptMax,
                    currentPrice:
                      input.currentPrice === null
                        ? null
                        : { amount: input.currentPrice, checkedAt: null },
                    currency: 'BRL',
                    platformId: input.platformId,
                    visibility: 'PRIVATE',
                    converted: null,
                    createdAt: new Date().toISOString(),
                  } as WishlistItem,
                  ...data,
                ],
        },
      ],
    },
    update: {
      op: 'wishlist.update',
      keys: ([itemId]: [string]) => [wishlistKey(itemId)],
      label: () => 'Editar um item da wishlist',
      overlays: [
        {
          read: 'wishlist.listMine',
          apply: (data: WishlistItem[], [itemId, input]: [string, WishlistInput]) =>
            patchWishlist(data, itemId, () => ({
              priority: input.priority,
              note: input.note,
              acceptMin: input.acceptMin,
              acceptMax: input.acceptMax,
              platformId: input.platformId,
              currentPrice:
                input.currentPrice === null
                  ? null
                  : { amount: input.currentPrice, checkedAt: null },
            })),
        },
      ],
    },
    trash: {
      op: 'wishlist.trash',
      keys: ([itemId]: [string]) => [wishlistKey(itemId)],
      label: () => 'Tirar da wishlist',
      queued: (_args: unknown, seq: number) => offlineBatchId(seq),
      overlays: [
        {
          read: 'wishlist.listMine',
          apply: (data: WishlistItem[], [itemId]: [string]) =>
            data.filter((item) => item.id !== itemId),
        },
      ],
    },
    // "Comprei": um passo só (jogo na biblioteca + compra), preservando a ordem do item.
    convert: {
      op: 'wishlist.convert',
      keys: ([itemId, userGameId]: [string, string]) => [
        wishlistKey(itemId),
        existsKey(userGameId),
        `user_game:${userGameId}`,
      ],
      label: ([, , options]: [string, string, ConvertOptions]) =>
        options.paidAmount === null ? 'Marcar como comprado' : 'Marcar como comprado, com o valor',
      userGameId: ([, userGameId]: [string, string]) => userGameId,
      meta: async ([itemId]: [string]) => {
        const cached = await engine.loadRead('wishlist.listMine:[]');
        const item = (cached?.data as WishlistItem[] | undefined)?.find((i) => i.id === itemId);
        return item
          ? {
              gameId: item.gameId,
              title: item.title,
              coverUrl: item.coverUrl,
              firstRelease: item.firstRelease,
            }
          : {};
      },
      queued: (args: [string, string]) => args[1],
      overlays: [
        {
          read: 'wishlist.listMine',
          apply: (
            data: WishlistItem[],
            [itemId, userGameId, options]: [string, string, ConvertOptions],
          ) =>
            patchWishlist(data, itemId, () => ({
              converted: {
                at: new Date().toISOString(),
                userGameId,
                paidAmount: options.paidAmount,
              },
            })),
        },
        {
          read: 'library.listMyLibrary',
          apply: (
            data: LibraryItem[],
            [, userGameId, options]: [string, string, ConvertOptions],
            _read: unknown,
            meta: {
              gameId?: string;
              title?: string;
              coverUrl?: string | null;
              firstRelease?: LibraryItem['firstRelease'];
            },
          ) => {
            if (data.some((i) => i.userGameId === userGameId)) return data;
            const now = new Date().toISOString();
            return [
              {
                userGameId,
                gameId: meta.gameId ?? '',
                title: meta.title ?? 'Jogo comprado',
                coverUrl: meta.coverUrl ?? null,
                bannerUrl: null,
                firstRelease: meta.firstRelease ?? { date: null, precision: 'UNKNOWN' },
                isManual: false,
                status: options.status,
                holdReason: null,
                statusNote: null,
                statusChangedAt: now,
                trackingMode: 'STORY',
                featuredSlot: null,
                favorite: false,
                rating: null,
                completionRatingAvg: null,
                completionRatingCount: 0,
                progressPercent: null,
                visibility: 'PRIVATE',
                platformIds: options.platformId ? [options.platformId] : [],
                genreIds: [],
                completionCount: 0,
                playtimeSeconds: 0,
                lastSessionOn: null,
                lastActivityAt: now,
                createdAt: now,
              } as LibraryItem,
              ...data,
            ];
          },
        },
      ],
    },
  };

  const purchaseRules: Record<string, WriteRule> = {
    save: {
      op: 'purchases.save',
      keys: ([purchaseId, userGameId]: [string, string]) => [
        existsKey(userGameId),
        `purchase:${purchaseId}`,
      ],
      label: () => 'Registrar uma compra',
      userGameId: ([, userGameId]: [string, string]) => userGameId,
      overlays: [
        {
          read: 'purchases.listForGame',
          apply: (
            data: Purchase[],
            [purchaseId, userGameId, input]: [string, string, PurchaseInput],
            readArgs: [string],
          ) => {
            if (readArgs[0] !== userGameId) return data;
            const entry: Purchase = {
              id: purchaseId,
              userGameId,
              platformId: input.platformId,
              store: input.store,
              amount: input.amount,
              currency: input.currency,
              purchasedOn: input.purchasedOn,
              note: input.note,
              createdAt: new Date().toISOString(),
            };
            return data.some((p) => p.id === purchaseId)
              ? data.map((p) =>
                  p.id === purchaseId ? { ...p, ...entry, createdAt: p.createdAt } : p,
                )
              : [entry, ...data];
          },
        },
      ],
    },
    trash: {
      op: 'purchases.trash',
      keys: ([purchaseId]: [string]) => [`purchase:${purchaseId}`],
      label: () => 'Apagar uma compra',
      queued: (_args: unknown, seq: number) => offlineBatchId(seq),
      overlays: [
        {
          read: 'purchases.listForGame',
          apply: (data: Purchase[], [purchaseId]: [string]) =>
            data.filter((p) => p.id !== purchaseId),
        },
      ],
    },
  };

  const collections = decoratePort(
    online.collections,
    { name: 'collections', reads: ['listMine'], writes: collectionRules },
    engine,
    registry,
  );
  const wishlist = decoratePort(
    online.wishlist,
    { name: 'wishlist', reads: ['listMine'], writes: wishlistRules },
    engine,
    registry,
  );
  const purchases = decoratePort(
    online.purchases,
    {
      name: 'purchases',
      reads: ['listForGame', 'listPricedGameIds', 'costStats'],
      writes: purchaseRules,
    },
    engine,
    registry,
  );

  const prefetch = async () => {
    if (!engine.isOnline()) return;
    try {
      await Promise.all([
        collections.listMine(),
        wishlist.listMine(),
        purchases.listPricedGameIds(),
        purchases.costStats(null),
      ]);
    } catch {
      // Oportunista: falhar não atrapalha ninguém.
    }
  };

  return { collections, wishlist, purchases, prefetch };
}
