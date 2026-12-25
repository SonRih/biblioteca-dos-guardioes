import { describe, expect, it } from 'vitest';

import { libraryItem } from '../testing/fake-library';
import { dailyHighlight, drawHighlight, highlightId, pickOfDay } from '../../domain/home/highlight';

describe('destaque do dia', () => {
  it('mesmo dia, mesma escolha', () => {
    const items = ['a', 'b', 'c', 'd'];
    expect(pickOfDay(items, '2026-12-23')).toBe(pickOfDay(items, '2026-12-23'));
    expect(pickOfDay([], '2026-12-23')).toBeNull();
  });

  it('sortear outro é ao acaso e só repete depois de passar por todos', () => {
    const library = ['a', 'b', 'c', 'd', 'e'].map((id) =>
      libraryItem({ userGameId: id, title: id, status: 'BACKLOG' }),
    );
    // O acaso escolhe a posição: a ordem da lista não manda.
    const at = (value: number) => () => value;
    const pick = (seen: string[], random: () => number) => {
      const drawn = drawHighlight(library, [], '2026-12-25', seen, random);
      return drawn && highlightId(drawn);
    };
    expect(pick(['l:a'], at(0.99))).toBe('l:e');
    expect(pick(['l:a', 'l:e'], at(0.5))).toBe('l:c');

    const seen: string[] = [];
    for (let index = 0; index < 5; index += 1) {
      seen.push(pick(seen, Math.random) ?? '');
    }
    expect([...seen].sort()).toEqual(['l:a', 'l:b', 'l:c', 'l:d', 'l:e']);
    // Todos saíram: recomeça, sem repetir o último.
    expect(pick(seen, at(0))).not.toBe(seen.at(-1));
    expect(drawHighlight([], [], '2026-12-25', [])).toBeNull();
  });

  it('sem wishlist sugere da fila, depois o recorde, depois vazio', () => {
    const backlog = libraryItem({ userGameId: 'ug-1', title: 'Na fila', status: 'BACKLOG' });
    const played = libraryItem({
      userGameId: 'ug-2',
      title: 'Jogado',
      status: 'COMPLETED',
      playtimeSeconds: 3600,
    });
    expect(dailyHighlight([backlog, played], [], '2026-12-23').kind).toBe('backlog');
    expect(dailyHighlight([played], [], '2026-12-23')).toEqual({ kind: 'record', item: played });
    expect(dailyHighlight([], [], '2026-12-23').kind).toBe('empty');
  });
});
