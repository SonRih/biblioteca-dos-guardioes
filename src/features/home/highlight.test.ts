import { describe, expect, it } from 'vitest';

import { libraryItem } from '../testing/fake-library';
import { dailyHighlight, pickOfDay } from '../../domain/home/highlight';

describe('destaque do dia', () => {
  it('mesmo dia, mesma escolha; sortear outro avança', () => {
    const items = ['a', 'b', 'c', 'd'];
    expect(pickOfDay(items, '2026-12-23')).toBe(pickOfDay(items, '2026-12-23'));
    expect(pickOfDay(items, '2026-12-23', 1)).not.toBe(pickOfDay(items, '2026-12-23'));
    expect(pickOfDay([], '2026-12-23')).toBeNull();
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
