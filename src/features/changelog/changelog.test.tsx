import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it } from 'vitest';

import { ChangelogPage } from './ChangelogPage';
import { CHANGELOG } from './entries';
import { hasUnseenChanges } from './seen';

describe('Novidades (changelog)', () => {
  beforeEach(() => {
    window.localStorage.clear();
  });

  it('dias únicos, do mais recente para o mais antigo, cada um com mudanças', () => {
    const dates = CHANGELOG.map((entry) => entry.date);
    expect(new Set(dates).size).toBe(dates.length);
    expect([...dates].sort().reverse()).toEqual(dates);
    for (const entry of CHANGELOG) {
      expect(entry.date).toMatch(/^\d{4}-\d{2}-\d{2}$/);
      expect(entry.changes.length).toBeGreaterThan(0);
    }
  });

  it('agrupa por dia, filtra por tipo e marca como visto', async () => {
    const user = userEvent.setup();
    expect(hasUnseenChanges()).toBe(true);
    render(<ChangelogPage />);
    expect(screen.getByRole('heading', { level: 1, name: 'Novidades' })).toBeVisible();
    expect(hasUnseenChanges()).toBe(false);
    const first = CHANGELOG[0];
    if (!first) throw new Error('sem novidades');
    const article = screen.getByRole('article', { name: first.title });
    expect(within(article).getAllByRole('listitem')).toHaveLength(first.changes.length);

    await user.click(screen.getByRole('button', { name: 'Correções' }));
    expect(screen.getByRole('button', { name: 'Correções' })).toHaveAttribute(
      'aria-pressed',
      'true',
    );
    for (const item of screen.getAllByRole('article')) {
      for (const row of within(item).getAllByRole('listitem')) {
        expect(row).toHaveTextContent(/^Correção/);
      }
    }
  });
});
