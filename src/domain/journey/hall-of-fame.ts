import { z } from 'zod';

import { matchesPlatformFilter } from '../library/platforms';
import { averageRating, consolidatedRating } from '../library/rating';
import type { PartialDate } from '../library/types';
import { numberCompletions } from './completions';
import { comparePartialDates, NO_DATE, partialYear } from './dates';
import {
  COMPLETION_KINDS,
  PLAY_MODES,
  type Capture,
  type Completion,
  type CompletionKind,
  type Journey,
  type Moment,
  type PlayMode,
} from './types';

/** Captura de destaque do card (miniatura e original assinados). */
export interface HallHighlight {
  thumbUrl: string | null;
  caption: string | null;
}

/** Um jogo com conclusões ativas, como o Zerados lê. */
export interface HallGame {
  userGameId: string;
  title: string;
  coverUrl: string | null;
  /** Avaliação do jogo (user_games.rating). */
  rating: number | null;
  /** Selo 10+ do jogo (ADR-085). */
  masterpiece?: boolean;
  completions: (Pick<
    Completion,
    | 'id'
    | 'completedOn'
    | 'kind'
    | 'mode'
    | 'platformId'
    | 'durationSeconds'
    | 'rating'
    | 'createdAt'
  > & {
    /** Veio de uma importação: entra na carta, mas não chega em envelope (ADR-102). */
    imported?: boolean;
  })[];
  highlight: HallHighlight | null;
}

/** Card do Hall: tudo derivado das conclusões (ADR-013), nada armazenado. */
export interface HallCard {
  userGameId: string;
  title: string;
  coverUrl: string | null;
  count: number;
  /** Primeira e última conclusão com data; sem nenhuma data, ambas UNKNOWN. */
  first: PartialDate;
  last: PartialDate;
  /** Da conclusão mais recente (pelo ordinal). */
  lastDurationSeconds: number | null;
  lastMode: PlayMode;
  modes: PlayMode[];
  kinds: CompletionKind[];
  /** Soma do tempo informado nas conclusões; sem nenhum tempo, `null`. */
  totalDurationSeconds: number | null;
  platformIds: string[];
  years: number[];
  rating: number | null;
  /** A nota é a média das conclusões (o jogo não tem nota própria; 14.2B). */
  ratingFromCompletions: boolean;
  /** Selo 10+ (ADR-085): nota do jogo 10 marcada como especial. */
  masterpiece: boolean;
  highlight: HallHighlight | null;
}

export function buildHallCard(game: HallGame): HallCard | null {
  if (game.completions.length === 0) {
    return null;
  }
  const numbered = numberCompletions(game.completions);
  const dated = numbered.filter((item) => item.completedOn.date !== null);
  const latest = numbered[numbered.length - 1];
  // Nota do jogo; sem ela, a média das notas das conclusões (14.2B).
  const average = averageRating(numbered.map((item) => item.rating));
  const consolidated = consolidatedRating(
    game.rating,
    average?.average ?? null,
    average?.count ?? 0,
  );
  return {
    userGameId: game.userGameId,
    title: game.title,
    coverUrl: game.coverUrl,
    count: numbered.length,
    first: dated[0]?.completedOn ?? NO_DATE,
    last: dated[dated.length - 1]?.completedOn ?? NO_DATE,
    lastDurationSeconds: latest?.durationSeconds ?? null,
    lastMode: latest?.mode ?? 'SOLO',
    modes: PLAY_MODES.filter((mode) => numbered.some((item) => item.mode === mode)),
    kinds: COMPLETION_KINDS.filter((kind) => numbered.some((item) => item.kind === kind)),
    totalDurationSeconds: numbered.some((item) => item.durationSeconds !== null)
      ? numbered.reduce((sum, item) => sum + (item.durationSeconds ?? 0), 0)
      : null,
    platformIds: [
      ...new Set(numbered.flatMap((item) => (item.platformId ? [item.platformId] : []))),
    ],
    years: [...new Set(dated.flatMap((item) => partialYear(item.completedOn) ?? []))].sort(
      (a, b) => b - a,
    ),
    rating: consolidated?.value ?? null,
    ratingFromCompletions: consolidated?.source === 'COMPLETIONS',
    masterpiece: (game.masterpiece ?? false) && game.rating === 10,
    highlight: game.highlight,
  };
}

/** Pela conclusão mais recente (com data), sem data no fim; empate pelo título. */
export function buildHallCards(games: HallGame[]): HallCard[] {
  return games
    .flatMap((game) => buildHallCard(game) ?? [])
    .sort((a, b) => {
      const undated = Number(a.last.date === null) - Number(b.last.date === null);
      return (
        undated || comparePartialDates(b.last, a.last) || a.title.localeCompare(b.title, 'pt-BR')
      );
    });
}

export interface HallGroup {
  /** Ano ("2026") ou "sem-data". */
  key: string;
  label: string;
  cards: HallCard[];
}

/** Agrupa por ano da conclusão mais recente; "Sem data" sempre por último. */
export function groupHallByYear(cards: HallCard[]): HallGroup[] {
  const groups: HallGroup[] = [];
  for (const card of cards) {
    const year = partialYear(card.last);
    const key = year === null ? 'sem-data' : String(year);
    const group = groups.find((item) => item.key === key);
    if (group) {
      group.cards.push(card);
    } else {
      groups.push({ key, label: year === null ? 'Sem data' : key, cards: [card] });
    }
  }
  return groups.sort((a, b) =>
    a.key === 'sem-data' ? 1 : b.key === 'sem-data' ? -1 : Number(b.key) - Number(a.key),
  );
}

/** Ordenações do Hall (ADR-049); "recentes" é o padrão da Fase 5. */
export const HALL_ORDERS = ['recentes', 'nota', 'tempo', 'replays'] as const;
export type HallOrder = (typeof HALL_ORDERS)[number];

/**
 * Ordena sem perder ninguém: quem não tem nota ou tempo vai para o fim, e o
 * empate cai na ordem de "recentes" (a ordem de entrada de `buildHallCards`).
 */
export function sortHall(cards: HallCard[], order: HallOrder = 'recentes'): HallCard[] {
  const value = (card: HallCard): number | null =>
    order === 'nota'
      ? card.rating
      : order === 'tempo'
        ? card.totalDurationSeconds
        : order === 'replays'
          ? card.count
          : null;
  if (order === 'recentes') {
    return cards;
  }
  return cards
    .map((card, index) => ({ card, index, value: value(card) }))
    .sort(
      (a, b) =>
        Number(a.value === null) - Number(b.value === null) ||
        (b.value ?? 0) - (a.value ?? 0) ||
        a.index - b.index,
    )
    .map((item) => item.card);
}

/** Sem agrupamento: um grupo só, com todos os cards na ordem pedida. */
export function groupHall(cards: HallCard[], groupBy: 'ano' | 'nenhum' = 'ano'): HallGroup[] {
  if (groupBy === 'nenhum') {
    return cards.length === 0 ? [] : [{ key: 'todos', label: 'Todos', cards }];
  }
  return groupHallByYear(cards);
}

/** Filtros do Hall na URL (ADR-023); valor inválido vira "sem filtro". */
export const hallFiltersSchema = z.object({
  ano: z
    .string()
    .regex(/^\d{4}$/)
    .optional()
    .catch(undefined),
  plataforma: z.string().max(64).optional().catch(undefined),
  modo: z.enum(PLAY_MODES).optional().catch(undefined),
  tipo: z.enum(COMPLETION_KINDS).optional().catch(undefined),
  ordem: z.enum(HALL_ORDERS).optional().catch(undefined),
  agrupar: z.enum(['ano', 'nenhum']).optional().catch(undefined),
});
export type HallFilters = z.output<typeof hallFiltersSchema>;

export function parseHallFilters(params: URLSearchParams): HallFilters {
  return hallFiltersSchema.parse(Object.fromEntries(params.entries()));
}

/** Um jogo entra se alguma conclusão dele atende ao filtro. */
export function filterHall(
  cards: HallCard[],
  filters: HallFilters,
  families: ReadonlyMap<string, string> = new Map(),
): HallCard[] {
  return cards.filter(
    (card) =>
      (!filters.ano || card.years.includes(Number(filters.ano))) &&
      (!filters.plataforma ||
        matchesPlatformFilter(card.platformIds, filters.plataforma, families)) &&
      (!filters.modo || card.modes.includes(filters.modo)) &&
      (!filters.tipo || card.kinds.includes(filters.tipo)),
  );
}

/** Uma conclusão na linha do tempo do detalhe, com o que foi ligado a ela. */
export interface HallTimelineEntry {
  completion: Completion & { ordinal: number; isReplay: boolean };
  captures: Capture[];
  moments: Moment[];
}

/**
 * Linha do tempo do detalhe (Fase 7C): conclusões em ordem cronológica (1ª,
 * replays), cada uma com as capturas e os momentos ligados a ela.
 */
export function buildHallTimeline(
  journey: Pick<Journey, 'completions' | 'captures' | 'moments'>,
): HallTimelineEntry[] {
  return numberCompletions(journey.completions).map((completion) => ({
    completion,
    captures: journey.captures.filter((item) => item.completionId === completion.id),
    moments: journey.moments.filter((item) => item.completionId === completion.id),
  }));
}

/** Uma prateleira da estante: números do ano vindos da série anual (doc 18). */
export interface HallShelfYear {
  year: number;
  /** Conclusões no ano (primeiras + replays). */
  total: number;
  first: number;
  replays: number;
  coop: number;
}

/** Série anual de `stats_completions` → estante, do ano mais recente ao mais antigo. */
export function hallShelf(
  series: { start: string; total: number; first: number; replays: number; coop: number }[],
): HallShelfYear[] {
  return series
    .map((item) => ({
      year: Number(item.start.slice(0, 4)),
      total: item.total,
      first: item.first,
      replays: item.replays,
      coop: item.coop,
    }))
    .sort((a, b) => b.year - a.year);
}

/** Anos com conclusões, do mais recente ao mais antigo (opções do filtro). */
export function hallYears(cards: HallCard[]): number[] {
  return [...new Set(cards.flatMap((card) => card.years))].sort((a, b) => b - a);
}
