import { z } from 'zod';

import type { Visibility } from '../account/types';
import type { PartialDate } from '../library/types';
import { partialEnd } from '../stats/period';

/** Item da wishlist (ADR-034, ADR-048). Preços manuais, com preço automático do catálogo por cima (Fase 14C). */
export interface WishlistItem {
  id: string;
  gameId: string;
  title: string;
  coverUrl: string | null;
  firstRelease: PartialDate;
  /** 1 alta, 2 média, 3 baixa. */
  priority: 1 | 2 | 3 | null;
  note: string | null;
  lowestPrice: { amount: number; on: string | null; store: string | null } | null;
  acceptMin: number | null;
  acceptMax: number | null;
  currentPrice: { amount: number; checkedAt: string | null } | null;
  currency: string;
  platformId: string | null;
  visibility: Visibility;
  converted: { at: string; userGameId: string | null; paidAmount: number | null } | null;
  createdAt: string;
}

export const PRIORITY_LABELS = { 1: 'Alta', 2: 'Média', 3: 'Baixa' } as const;

/** "Na sua faixa!": preço atual informado e ≤ máximo aceito (ADR-048 item 4). */
export function inRange(item: Pick<WishlistItem, 'currentPrice' | 'acceptMax'>): boolean {
  return item.currentPrice !== null && item.acceptMax !== null
    ? item.currentPrice.amount <= item.acceptMax
    : false;
}

/**
 * Quão longe o preço atual está do máximo aceito, em proporção do máximo
 * (≤ 0 = na faixa). Sem preço atual ou sem máximo: nulo (vai para o fim).
 */
export function distanceToRange(
  item: Pick<WishlistItem, 'currentPrice' | 'acceptMax'>,
): number | null {
  if (item.currentPrice === null || item.acceptMax === null) {
    return null;
  }
  return item.acceptMax === 0
    ? item.currentPrice.amount
    : (item.currentPrice.amount - item.acceptMax) / item.acceptMax;
}

/** Lança depois de hoje? Usa o fim do período da data parcial; sem data, não. */
export function isUpcoming(release: PartialDate, today: string): boolean {
  if (!release.date || release.precision === 'UNKNOWN') {
    return false;
  }
  return partialEnd(release.date, release.precision) > today;
}

export const WISHLIST_SORTS = ['prioridade', 'faixa', 'lancamento'] as const;
export type WishlistSort = (typeof WISHLIST_SORTS)[number];

const byTitle = (a: WishlistItem, b: WishlistItem) => a.title.localeCompare(b.title, 'pt-BR');
const nullsLast = (a: number | null, b: number | null) =>
  a === null ? (b === null ? 0 : 1) : b === null ? -1 : a - b;

export function sortWishlist(items: WishlistItem[], sort: WishlistSort): WishlistItem[] {
  const compare: Record<WishlistSort, (a: WishlistItem, b: WishlistItem) => number> = {
    prioridade: (a, b) => nullsLast(a.priority, b.priority),
    faixa: (a, b) => nullsLast(distanceToRange(a), distanceToRange(b)),
    lancamento: (a, b) =>
      (a.firstRelease.date ?? '9999').localeCompare(b.firstRelease.date ?? '9999'),
  };
  return [...items].sort((a, b) => compare[sort](a, b) || byTitle(a, b));
}

/** "19,90", "19.90" ou "" → número ou nulo. */
const money = z
  .string()
  .trim()
  .transform((value, context) => {
    if (value === '') {
      return null;
    }
    const parsed = Number(value.replace(/\s|R\$/g, '').replace(',', '.'));
    if (!Number.isFinite(parsed) || parsed < 0 || parsed > 99_999_999) {
      context.addIssue({ code: 'custom', message: 'Use um valor como 19,90.' });
      return z.NEVER;
    }
    return Math.round(parsed * 100) / 100;
  });

export const wishlistFormSchema = z
  .object({
    priority: z
      .enum(['', '1', '2', '3'])
      .transform((value) => (value === '' ? null : (Number(value) as 1 | 2 | 3))),
    acceptMin: money,
    acceptMax: money,
    currentPrice: money,
    lowestPrice: money,
    lowestOn: z
      .string()
      .trim()
      .transform((value) => (value === '' ? null : value)),
    lowestStore: z
      .string()
      .trim()
      .max(80, 'Use no máximo 80 caracteres.')
      .transform((value) => (value === '' ? null : value)),
    platformId: z.string().transform((value) => (value === '' ? null : value)),
    note: z
      .string()
      .trim()
      .max(1000, 'Use no máximo 1000 caracteres.')
      .transform((value) => (value === '' ? null : value)),
  })
  .refine(
    (value) =>
      value.acceptMin === null || value.acceptMax === null || value.acceptMax >= value.acceptMin,
    { message: 'O máximo precisa ser maior ou igual ao mínimo.', path: ['acceptMax'] },
  );

export type WishlistFormValues = z.input<typeof wishlistFormSchema>;
export type WishlistInput = z.output<typeof wishlistFormSchema>;

export function formatMoney(amount: number, currency = 'BRL'): string {
  return new Intl.NumberFormat('pt-BR', { style: 'currency', currency }).format(amount);
}

/** "R$ 15,00 – R$ 20,00", "até R$ 20,00", "a partir de R$ 15,00" ou nulo. */
export function formatRange(
  item: Pick<WishlistItem, 'acceptMin' | 'acceptMax' | 'currency'>,
): string | null {
  const { acceptMin: min, acceptMax: max, currency } = item;
  if (min !== null && max !== null) {
    return `${formatMoney(min, currency)} – ${formatMoney(max, currency)}`;
  }
  if (max !== null) {
    return `até ${formatMoney(max, currency)}`;
  }
  return min !== null ? `a partir de ${formatMoney(min, currency)}` : null;
}

/** Valores do formulário a partir do item (vírgula decimal). */
const amount = (value: number | null) => (value === null ? '' : value.toFixed(2).replace('.', ','));

export function formValuesOf(item?: WishlistItem): WishlistFormValues {
  return {
    priority: item?.priority ? (String(item.priority) as '1' | '2' | '3') : '',
    acceptMin: amount(item?.acceptMin ?? null),
    acceptMax: amount(item?.acceptMax ?? null),
    currentPrice: amount(item?.currentPrice?.amount ?? null),
    lowestPrice: amount(item?.lowestPrice?.amount ?? null),
    lowestOn: item?.lowestPrice?.on ?? '',
    lowestStore: item?.lowestPrice?.store ?? '',
    platformId: item?.platformId ?? '',
    note: item?.note ?? '',
  };
}
