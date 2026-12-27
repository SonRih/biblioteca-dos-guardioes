/**
 * Preços e valor da biblioteca (Fase 14, ADR-069, doc 18 regras 22–27).
 * Preço de catálogo vem da Steam e do IsThereAnyDeal (globais); o que o dono pagou é privado.
 */

/** Como o custo de um jogo foi decidido: pago > grátis > menor histórico > atual. */
export type CostBasis = 'PAID' | 'FREE' | 'LOW' | 'CURRENT' | 'NONE';

/** O que a linha da tabela "Valeu a pena?" é. */
export type ValueKind = 'COUNTED' | 'FREE' | 'LITTLE_TIME' | 'NO_PRICE' | 'DEMO' | 'OTHER';

export interface ValueItem {
  userGameId: string;
  title: string;
  coverUrl: string | null;
  product: 'GAME' | 'DEMO' | 'OTHER';
  /** Preço usado (pago ou estimado); `null` sem preço nenhum. */
  cost: number | null;
  basis: CostBasis;
  seconds: number;
  rating: number | null;
  costPerHour: number | null;
  kind: ValueKind;
  platforms: string[];
}

export interface CostReading {
  games: number;
  cost: number;
  seconds: number;
  estimated: number;
  perHour: number | null;
}

export interface PlatformValue {
  platformId: string | null;
  name: string;
  games: number;
  played: number;
  seconds: number;
  valueCurrent: number;
  valueLow: number;
  paid: number;
  costPerHour: number | null;
}

export interface LibraryValue {
  currency: string;
  games: number;
  played: number;
  hours: {
    total: number;
    paid: number;
    free: number;
    unknown: number;
    demo: number;
    other: number;
  };
  demos: number;
  others: number;
  valueCurrent: number;
  valueCurrentKnown: number;
  valueLow: number;
  valueLowKnown: number;
  /** Jogos sem menor histórico que entram com o preço atual. */
  valueLowFallback: number;
  paidTotal: number;
  paidKnown: number;
  otherCurrencyGames: number;
  averagePriceAll: number | null;
  averagePricePaid: number | null;
  costKnown: number;
  costEstimated: number;
  costPerHour: { all: CostReading; paid: CostReading; played: CostReading };
  byPlatform: PlatformValue[];
  itemsTotal: number;
  items: ValueItem[];
}

export interface MissingPriceItem {
  userGameId: string;
  title: string;
  coverUrl: string | null;
  seconds: number;
  isFree: boolean;
  /** Ponto de partida (menor histórico, depois o atual); nunca é gravado sem o dono confirmar. */
  suggested: number | null;
  suggestedBasis: 'LOW' | 'CURRENT' | null;
  platforms: string[];
}

export interface MissingPrices {
  currency: string;
  total: number;
  items: MissingPriceItem[];
}

export interface CatalogPrice {
  /** Preço atual na Steam (BRL). */
  steam: {
    amount: number;
    regular: number | null;
    discount: number | null;
    isFree: boolean;
    url: string | null;
    observedAt: string;
  } | null;
  /** Menor preço atual entre as lojas (ITAD ou Steam). */
  best: {
    amount: number;
    regular: number | null;
    discount: number | null;
    store: string;
    source: 'STEAM' | 'ITAD';
    url: string | null;
    observedAt: string;
  } | null;
  /** Menor preço histórico. */
  low: { amount: number; store: string | null; on: string | null; observedAt: string } | null;
  store: {
    developers: string[];
    publishers: string[];
    windows: boolean | null;
    mac: boolean | null;
    linux: boolean | null;
    isFree: boolean | null;
    itadUrl: string | null;
    steamCheckedAt: string | null;
    itadCheckedAt: string | null;
  } | null;
  appType: 'GAME' | 'DEMO' | 'PROGRAM' | 'DLC' | 'SOUNDTRACK' | 'OTHER';
}

/** `franchises` busca só as franquias no IGDB (ADR-109). */
export type RefreshScope = 'wishlist' | 'library' | 'all' | 'franchises';

export type RefreshOutcome =
  | { status: 'ok'; updated: number; remaining: number; limited: boolean }
  | { status: 'error'; code: 'rate_limited' | 'not_configured' | 'source_unavailable' };

/** Rótulos das lojas dos preços (slug do ITAD → nome). */
export const PRICE_STORE_LABELS: Record<string, string> = {
  steam: 'Steam',
  gog: 'GOG',
  'epic-game-store': 'Epic',
  'epic-games-store': 'Epic',
  'humble-store': 'Humble',
  'green-man-gaming': 'Green Man Gaming',
  fanatical: 'Fanatical',
  gamersgate: 'GamersGate',
  'ubisoft-store': 'Ubisoft',
  'ea-app': 'EA',
  origin: 'EA',
  'microsoft-store': 'Microsoft Store',
  'playstation-store': 'PlayStation Store',
  'nintendo-eshop': 'Nintendo eShop',
  itch: 'itch.io',
  'itch-io': 'itch.io',
};

export function priceStoreLabel(store: string): string {
  return (
    PRICE_STORE_LABELS[store] ??
    store
      .split('-')
      .map((part) => (part ? part.charAt(0).toUpperCase() + part.slice(1) : part))
      .join(' ')
  );
}

export const CATALOG_PRICE_BATCH = 500;
