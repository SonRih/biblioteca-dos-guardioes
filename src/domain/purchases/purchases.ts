import type { PartialDate } from '../library/types';

/**
 * Compras por cópia (ADR-053): o preço pago é da cópia, não do jogo, e é
 * privado do dono. Regras do custo por hora no doc 18 (14–18).
 */
export interface Purchase {
  id: string;
  userGameId: string;
  platformId: string | null;
  store: string | null;
  amount: number;
  currency: string;
  purchasedOn: PartialDate;
  note: string | null;
  createdAt: string;
}

export interface PurchaseInput {
  platformId: string | null;
  store: string | null;
  amount: number;
  currency: string;
  purchasedOn: PartialDate;
  note: string | null;
}

export const PURCHASE_STORE_MAX = 80;
export const PURCHASE_NOTE_MAX = 280;
export const PURCHASE_AMOUNT_MAX = 99_999_999.99;

/** Abaixo disto não há R$/h (regra 15): "pouco tempo jogado". */
export const COST_MIN_SECONDS = 3600;

export type CostKind = 'FREE' | 'LITTLE_TIME' | 'NO_PRICE' | 'COUNTED';

/** Custo por hora de um jogo pelas regras 14–15. */
export function costPerHour(
  spent: number | null,
  seconds: number,
): { kind: CostKind; value: number | null } {
  if (spent === null) {
    return { kind: 'NO_PRICE', value: null };
  }
  if (spent === 0) {
    return { kind: 'FREE', value: null };
  }
  if (seconds < COST_MIN_SECONDS) {
    return { kind: 'LITTLE_TIME', value: null };
  }
  return { kind: 'COUNTED', value: Math.round((spent / (seconds / 3600)) * 100) / 100 };
}

/** "R$ 49,90" (moeda ISO da compra). */
export function formatMoney(amount: number, currency = 'BRL'): string {
  return new Intl.NumberFormat('pt-BR', { style: 'currency', currency }).format(amount);
}

/** "R$ 1,35/h", "grátis" ou "pouco tempo jogado". */
export function formatCostPerHour(
  cost: { kind: CostKind; value: number | null },
  currency = 'BRL',
): string {
  if (cost.kind === 'FREE') {
    return 'grátis';
  }
  if (cost.kind === 'LITTLE_TIME') {
    return 'pouco tempo jogado';
  }
  if (cost.kind === 'NO_PRICE' || cost.value === null) {
    return 'sem preço informado';
  }
  return `${formatMoney(cost.value, currency)}/h`;
}

/** Soma das compras na moeda do usuário (outras moedas não são convertidas). */
export function totalSpent(purchases: Purchase[], currency = 'BRL'): number | null {
  const same = purchases.filter((purchase) => purchase.currency === currency);
  if (same.length === 0) {
    return null;
  }
  return Math.round(same.reduce((sum, purchase) => sum + purchase.amount, 0) * 100) / 100;
}

/** Valor digitado ("49,90", "49.90", "R$ 49,90") em número; `null` se inválido. */
export function parseAmount(text: string): number | null {
  const cleaned = text.replace(/[R$\s]/g, '');
  if (!/^\d{1,8}([.,]\d{1,2})?$/.test(cleaned)) {
    return null;
  }
  return Number(cleaned.replace(',', '.'));
}

export interface CostRankingGame {
  userGameId: string;
  title: string;
  coverUrl: string | null;
  spent: number;
  seconds: number;
  costPerHour: number;
}

/** Visão "Custo por hora" (RPC `stats_cost_per_hour`). */
export interface CostStats {
  currency: string;
  totalSpent: number;
  lifetimeSpent: number;
  undatedSpent: number;
  byYear: { year: number; spent: number }[];
  averageCostPerHour: number | null;
  countedGames: number;
  freeGames: number;
  littleTimeGames: number;
  otherCurrencyPurchases: number;
  best: CostRankingGame[];
  worst: CostRankingGame[];
}
