import type { WishlistItem } from '../wishlist/wishlist';
import type { CatalogPrice } from './types';
import { priceStoreLabel } from './types';

/** Preço automático de um item da wishlist: vem do catálogo (Steam/ITAD) e só informa. */
export interface AutoPrice {
  current: {
    amount: number;
    regular: number | null;
    discount: number | null;
    store: string;
    url: string | null;
    observedAt: string;
  } | null;
  low: { amount: number; store: string | null; on: string | null } | null;
}

export type PricedWishlistItem = WishlistItem & { auto?: AutoPrice };

/**
 * Junta o preço do catálogo ao item (Fase 14C, ADR-069). Com preço automático, ele passa a ser o
 * "preço atual" para "Na sua faixa!" e para a ordenação; o que o dono digitou continua valendo quando
 * ainda não há preço automático (e nunca é apagado).
 */
export function withAutoPrice(
  item: WishlistItem,
  catalog: CatalogPrice | undefined,
): PricedWishlistItem {
  const best = catalog?.best ?? null;
  const low = catalog?.low ?? null;
  if (!best && !low) {
    return item;
  }
  const auto: AutoPrice = {
    current: best
      ? {
          amount: best.amount,
          regular: best.regular,
          discount: best.discount,
          store: priceStoreLabel(best.store),
          url: best.url,
          observedAt: best.observedAt,
        }
      : null,
    low: low
      ? { amount: low.amount, store: low.store ? priceStoreLabel(low.store) : null, on: low.on }
      : null,
  };
  return {
    ...item,
    currentPrice: best ? { amount: best.amount, checkedAt: best.observedAt } : item.currentPrice,
    auto,
  };
}

/** Em promoção agora (desconto informado pela loja). */
export function onSale(item: PricedWishlistItem): boolean {
  return (item.auto?.current?.discount ?? 0) > 0;
}
