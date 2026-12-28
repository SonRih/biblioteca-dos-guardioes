import { describe, expect, it } from 'vitest';

import type { HallGame } from '../journey/hall-of-fame';
import type { LibraryItem } from '../library/library';
import type { Franchise } from '../stats/franchises';
import { buildGameCards, cardLevel, levelSteps } from './cards';
import { buildHallCards } from '../journey/hall-of-fame';
import { cardNews, type CardState } from './news';
import { cardSets } from './sets';

const done = (
  id: string,
  createdAt: string,
  extra: Partial<HallGame['completions'][number]> = {},
): HallGame['completions'][number] => ({
  id,
  completedOn: { date: createdAt.slice(0, 10), precision: 'DAY' },
  kind: 'MAIN',
  mode: 'SOLO',
  platformId: null,
  durationSeconds: null,
  rating: null,
  createdAt,
  ...extra,
});
const game = (userGameId: string, completions: HallGame['completions']): HallGame => ({
  userGameId,
  title: userGameId,
  coverUrl: null,
  rating: null,
  completions,
  highlight: null,
});
const state = (extra: Partial<CardState> = {}): CardState => ({
  since: '2026-12-26T12:00:00Z',
  seen: {},
  showcase: [],
  ...extra,
});

describe('nível da moldura', () => {
  it('sobe com cada nova conclusão e com co-op, até 4', () => {
    const level = (completions: HallGame['completions']) => {
      const [card] = buildHallCards([game('a', completions)]);
      if (!card) throw new Error('sem carta');
      return [cardLevel(card), levelSteps(card)];
    };
    const one = done('1', '2026-01-01');
    expect(level([one])).toEqual([1, ['Zerar de novo', 'Zerar em co-op']]);
    expect(level([{ ...one, mode: 'COOP_LOCAL' }])).toEqual([2, ['Zerar de novo']]);
    expect(level([one, done('2', '2026-02-01')])).toEqual([
      2,
      ['Zerar pela terceira vez', 'Zerar em co-op'],
    ]);
    const all = [one, done('2', '2026-02-01', { mode: 'COOP_ONLINE' }), done('3', '2026-03-01')];
    expect(level([...all, done('4', '2026-04-01')])).toEqual([4, []]);
  });
});

describe('envelopes', () => {
  const old = '2026-12-01T10:00:00Z';
  const fresh = '2026-12-27T10:00:00Z';

  it('carta nova, carta que evoluiu, e nada para o que já foi visto ou veio de importação', () => {
    const news = cardNews(
      [
        game('nova', [done('1', fresh)]),
        game('evoluiu', [
          done('2', old),
          done('3', '2026-12-28T10:00:00Z', { mode: 'COOP_LOCAL' }),
        ]),
        game('antiga', [done('4', old)]),
        game('importada', [done('5', fresh, { imported: true })]),
        game('vista', [done('6', fresh)]),
      ],
      state({ seen: { vista: '2026-12-27T11:00:00Z' } }),
    );
    expect(
      news.map(({ card, before }) => [card.hall.userGameId, before?.level ?? null, card.level]),
    ).toEqual([
      ['evoluiu', 1, 3],
      ['nova', null, 1],
    ]);
    // O número é o do álbum inteiro, não o da fila.
    expect(news[0]?.card.number).toBe(news[0]?.before?.number);
  });

  it('carta já aberta que ganha outra conclusão volta num envelope', () => {
    const games = [game('a', [done('1', fresh), done('2', '2026-12-29T10:00:00Z')])];
    const [item] = cardNews(games, state({ seen: { a: '2026-12-28T00:00:00Z' } }));
    expect(item?.before?.hall.count).toBe(1);
    expect(buildGameCards(buildHallCards(games))[0]?.rarity).toBe('RARA');
  });
});

describe('conjuntos', () => {
  const member = (title: string, owned: boolean, completed: boolean) => ({
    igdb_game_id: null,
    title,
    release_year: 2010,
    cover_url: null,
    user_game_id: owned ? title : null,
    status: null,
    completed,
  });
  const franchise = (name: string, members: Franchise['members']): Franchise => ({
    id: name,
    name,
    edited: false,
    kind: 'FRANCHISE',
    publishers: [],
    members,
  });

  it('franquia: prata com tudo o que tenho, ouro com a franquia inteira', () => {
    const sets = cardSets(
      [
        franchise('Aberta', [member('a', true, true), member('b', true, false)]),
        franchise('Prata', [
          member('c', true, true),
          member('d', true, true),
          member('e', false, false),
        ]),
        franchise('Ouro', [member('f', true, true), member('g', true, true)]),
        franchise('Um só', [member('h', true, true), member('i', false, false)]),
        franchise('Nada', [member('j', true, false), member('k', false, false)]),
      ],
      [],
      [],
    );
    expect(sets.map((set) => [set.name, set.tier, set.done, set.goal])).toEqual([
      ['Ouro', 'OURO', 2, null],
      ['Prata', 'PRATA', 2, 3],
      ['Aberta', null, 1, 2],
      ['Um só', null, 1, 2],
    ]);
  });

  it('gênero: página de 9, depois de 27; menos de 3 jogos não abre página', () => {
    const items = (genre: string, count: number) =>
      Array.from(
        { length: count },
        (_, i) =>
          ({
            userGameId: `${genre}${String(i)}`,
            title: `${genre} ${String(i)}`,
            coverUrl: null,
            genreIds: [genre],
            completionCount: 1,
            rating: null,
            completionRatingAvg: null,
            completionRatingCount: 0,
          }) as unknown as LibraryItem,
      );
    const sets = cardSets(
      [],
      [...items('tiro', 9), ...items('rpg', 4), ...items('luta', 2)],
      ['tiro', 'rpg', 'luta'].map((id) => ({ id, name: id })),
    );
    expect(sets.map((set) => [set.name, set.tier, set.done, set.goal, set.slots.length])).toEqual([
      ['tiro', 'PRATA', 9, 27, 27],
      ['rpg', null, 4, 9, 9],
    ]);
  });
});
