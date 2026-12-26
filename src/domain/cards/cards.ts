import { comparePartialDates } from '../journey/dates';
import type { HallCard } from '../journey/hall-of-fame';
import type { LibraryItem } from '../library/library';

/**
 * Cartas colecionáveis (ADR-093): uma por jogo zerado. Nada é guardado: a carta sai das conclusões,
 * da nota e do selo que a pessoa registrou, e muda junto. A raridade diz o que ela fez com o jogo;
 * não é sorte, não se compra e não rende XP.
 */
export const RARITIES = ['COMUM', 'RARA', 'EPICA', 'LENDARIA'] as const;
export type Rarity = (typeof RARITIES)[number];

export const RARITY_LABELS: Record<Rarity, { one: string; many: string }> = {
  COMUM: { one: 'Comum', many: 'Comuns' },
  RARA: { one: 'Rara', many: 'Raras' },
  EPICA: { one: 'Épica', many: 'Épicas' },
  LENDARIA: { one: 'Lendária', many: 'Lendárias' },
};

/** Do papel simples (1) à moldura com luz correndo (4). */
export type CardLevel = 1 | 2 | 3 | 4;

export interface GameCard {
  /** Posição na ordem em que a pessoa zerou (1 = o primeiro jogo). */
  number: number;
  rarity: Rarity;
  /** Por que esta raridade, do motivo mais forte para o mais fraco. */
  reasons: string[];
  /** Nível da moldura: sobe ao zerar de novo e ao zerar em co-op (ADR-102). */
  level: CardLevel;
  hall: HallCard;
}

const LONG_GAME_SECONDS = 40 * 3600;

/** Os motivos de cada raridade; vale o mais forte (doc 18, regra 38). */
function rules(card: HallCard): { rarity: Rarity; reason: string }[] {
  const rating = card.rating ?? 0;
  const longest = Math.max(card.lastDurationSeconds ?? 0, card.totalDurationSeconds ?? 0);
  return [
    ...(card.masterpiece
      ? [{ rarity: 'LENDARIA' as const, reason: 'Você deu 10+: é um jogo especial' }]
      : []),
    ...(!card.masterpiece && rating >= 9
      ? [{ rarity: 'EPICA' as const, reason: 'Nota 9 ou mais' }]
      : []),
    ...(card.count >= 3
      ? [{ rarity: 'EPICA' as const, reason: `Zerado ${String(card.count)} vezes` }]
      : []),
    ...(card.kinds.includes('FULL') ? [{ rarity: 'EPICA' as const, reason: 'Você fez 100%' }] : []),
    ...(card.kinds.includes('CHALLENGE')
      ? [{ rarity: 'EPICA' as const, reason: 'Zerado num desafio' }]
      : []),
    ...(card.count === 2 ? [{ rarity: 'RARA' as const, reason: 'Zerado 2 vezes' }] : []),
    ...(card.modes.some((mode) => mode !== 'SOLO')
      ? [{ rarity: 'RARA' as const, reason: 'Zerado em co-op' }]
      : []),
    ...(longest >= LONG_GAME_SECONDS
      ? [{ rarity: 'RARA' as const, reason: '40 horas ou mais para zerar' }]
      : []),
  ];
}

export function cardRarity(card: HallCard): { rarity: Rarity; reasons: string[] } {
  const met = rules(card);
  const rarity =
    [...RARITIES].reverse().find((level) => met.some((rule) => rule.rarity === level)) ?? 'COMUM';
  return { rarity, reasons: met.map((rule) => rule.reason) };
}

const inCoop = (card: HallCard) => card.modes.some((mode) => mode !== 'SOLO');

export function cardLevel(card: HallCard): CardLevel {
  return (1 +
    Number(card.count >= 2) +
    Number(card.count >= 3) +
    Number(inCoop(card))) as CardLevel;
}

/** O que ainda faz a moldura subir de nível; vazio no nível máximo. */
export function levelSteps(card: HallCard): string[] {
  return [
    ...(card.count < 3 ? [card.count === 1 ? 'Zerar de novo' : 'Zerar pela terceira vez'] : []),
    ...(inCoop(card) ? [] : ['Zerar em co-op']),
  ];
}

/** Uma carta por jogo zerado, numerada na ordem dos zeramentos; sem data, no fim da numeração. */
export function buildGameCards(hall: readonly HallCard[]): GameCard[] {
  return [...hall]
    .sort(
      (a, b) =>
        Number(a.first.date === null) - Number(b.first.date === null) ||
        comparePartialDates(a.first, b.first) ||
        a.title.localeCompare(b.title, 'pt-BR'),
    )
    .map((card, index) => ({
      number: index + 1,
      hall: card,
      level: cardLevel(card),
      ...cardRarity(card),
    }));
}

export type CardOrder = 'raridade' | 'recentes' | 'numero' | 'titulo';

export function sortCards(cards: readonly GameCard[], order: CardOrder): GameCard[] {
  const byNumber = (a: GameCard, b: GameCard) => a.number - b.number;
  const compare: Record<CardOrder, (a: GameCard, b: GameCard) => number> = {
    numero: byNumber,
    titulo: (a, b) => a.hall.title.localeCompare(b.hall.title, 'pt-BR'),
    raridade: (a, b) =>
      RARITIES.indexOf(b.rarity) - RARITIES.indexOf(a.rarity) ||
      (b.hall.rating ?? 0) - (a.hall.rating ?? 0) ||
      byNumber(a, b),
    recentes: (a, b) =>
      Number(a.hall.last.date === null) - Number(b.hall.last.date === null) ||
      comparePartialDates(b.hall.last, a.hall.last) ||
      byNumber(b, a),
  };
  return [...cards].sort(compare[order]);
}

/** As próximas cartas: os jogos com final que a pessoa está jogando e ainda não zerou. */
export function nextCards(library: readonly LibraryItem[], limit = 6): LibraryItem[] {
  return library
    .filter(
      (item) =>
        item.status === 'PLAYING' && item.completionCount === 0 && item.trackingMode === 'STORY',
    )
    .sort(
      (a, b) =>
        (a.featuredSlot ?? 99) - (b.featuredSlot ?? 99) ||
        b.lastActivityAt.localeCompare(a.lastActivityAt),
    )
    .slice(0, limit);
}

export interface YearCard {
  year: number;
  games: number;
  /** O jogo do ano: a maior nota; empate pelo mais recente. */
  best: HallCard;
}

/** A carta de cada ano com jogos zerados, do mais novo para o mais antigo. */
export function yearCards(hall: readonly HallCard[]): YearCard[] {
  const years = [...new Set(hall.flatMap((card) => card.years))].sort((a, b) => b - a);
  return years.flatMap((year) => {
    const games = hall.filter((card) => card.years.includes(year));
    const [best] = [...games].sort(
      (a, b) =>
        Number(b.masterpiece) - Number(a.masterpiece) ||
        (b.rating ?? 0) - (a.rating ?? 0) ||
        comparePartialDates(b.last, a.last),
    );
    return best ? [{ year, games: games.length, best }] : [];
  });
}
