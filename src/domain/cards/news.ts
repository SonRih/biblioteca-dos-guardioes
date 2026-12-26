import { z } from 'zod';

import { buildHallCards, type HallGame } from '../journey/hall-of-fame';
import { buildGameCards, type GameCard } from './cards';

/** O que o servidor guarda das cartas (ADR-102): quando cada uma foi aberta e as do perfil. */
export const cardStateSchema = z
  .object({
    since: z.string(),
    seen: z.array(z.object({ user_game_id: z.string(), seen_at: z.string() })),
    showcase: z.array(z.string()),
  })
  .transform(({ since, seen, showcase }) => ({
    /** O que foi registrado antes dos envelopes conta como já visto. */
    since,
    seen: Object.fromEntries(seen.map((row) => [row.user_game_id, row.seen_at])),
    showcase,
  }));
export type CardState = z.infer<typeof cardStateSchema>;

export const SHOWCASE_SIZE = 3;

/** Um envelope: a carta como está agora e, se ela evoluiu, como era antes. */
export interface CardNews {
  card: GameCard;
  before: GameCard | null;
}

/** As cartas com conclusão registrada depois da última vez que foram abertas. Importação não conta. */
export function cardNews(games: readonly HallGame[], state: CardState): CardNews[] {
  const fresh = (game: HallGame) => {
    const seen = Date.parse(state.seen[game.userGameId] ?? state.since);
    return game.completions.filter(
      (item) => item.imported !== true && Date.parse(item.createdAt) > seen,
    );
  };
  const waiting = games.filter((game) => fresh(game).length > 0);
  if (waiting.length === 0) return [];
  const latest = (game: HallGame) =>
    Math.max(...fresh(game).map((item) => Date.parse(item.createdAt)));
  const cards = new Map(
    buildGameCards(buildHallCards([...games])).map((card) => [card.hall.userGameId, card]),
  );
  return waiting
    .sort((a, b) => latest(b) - latest(a))
    .flatMap((game) => {
      const card = cards.get(game.userGameId);
      if (!card) return [];
      const news = new Set(fresh(game));
      const old = game.completions.filter((item) => !news.has(item));
      const [before] = buildGameCards(buildHallCards([{ ...game, completions: old }]));
      return [{ card, before: before ? { ...before, number: card.number } : null }];
    });
}
