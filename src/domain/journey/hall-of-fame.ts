import { z } from 'zod';

import type { PartialDate } from '../library/types';
import { numberCompletions } from './completions';
import { comparePartialDates, NO_DATE, partialYear } from './dates';
import { PLAY_MODES, type Completion, type PlayMode } from './types';

/** Captura de destaque do card (miniatura e original assinados). */
export interface HallHighlight {
  thumbUrl: string | null;
  caption: string | null;
}

/** Um jogo com conclusões ativas, como o Hall da Fama lê. */
export interface HallGame {
  userGameId: string;
  title: string;
  coverUrl: string | null;
  /** Avaliação do jogo (user_games.rating). */
  rating: number | null;
  completions: Pick<
    Completion,
    'id' | 'completedOn' | 'mode' | 'platformId' | 'durationSeconds' | 'rating' | 'createdAt'
  >[];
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
  platformIds: string[];
  years: number[];
  rating: number | null;
  highlight: HallHighlight | null;
}

export function buildHallCard(game: HallGame): HallCard | null {
  if (game.completions.length === 0) {
    return null;
  }
  const numbered = numberCompletions(game.completions);
  const dated = numbered.filter((item) => item.completedOn.date !== null);
  const latest = numbered[numbered.length - 1];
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
    platformIds: [
      ...new Set(numbered.flatMap((item) => (item.platformId ? [item.platformId] : []))),
    ],
    years: [...new Set(dated.flatMap((item) => partialYear(item.completedOn) ?? []))].sort(
      (a, b) => b - a,
    ),
    rating: game.rating ?? latest?.rating ?? null,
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

/** Filtros do Hall na URL (ADR-023); valor inválido vira "sem filtro". */
export const hallFiltersSchema = z.object({
  ano: z
    .string()
    .regex(/^\d{4}$/)
    .optional()
    .catch(undefined),
  plataforma: z.string().max(64).optional().catch(undefined),
  modo: z.enum(PLAY_MODES).optional().catch(undefined),
});
export type HallFilters = z.output<typeof hallFiltersSchema>;

export function parseHallFilters(params: URLSearchParams): HallFilters {
  return hallFiltersSchema.parse(Object.fromEntries(params.entries()));
}

/** Um jogo entra se alguma conclusão dele atende ao filtro. */
export function filterHall(cards: HallCard[], filters: HallFilters): HallCard[] {
  return cards.filter(
    (card) =>
      (!filters.ano || card.years.includes(Number(filters.ano))) &&
      (!filters.plataforma || card.platformIds.includes(filters.plataforma)) &&
      (!filters.modo || card.modes.includes(filters.modo)),
  );
}

/** Anos com conclusões, do mais recente ao mais antigo (opções do filtro). */
export function hallYears(cards: HallCard[]): number[] {
  return [...new Set(cards.flatMap((card) => card.years))].sort((a, b) => b - a);
}
