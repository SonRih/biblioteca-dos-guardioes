import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';

import { createFakeAuth, createFakeDependencies, SESSION_A } from '../features/testing/fake-auth';
import { createFakePrices } from '../features/testing/fake-prices';
import { createFakeStats } from '../features/testing/fake-stats';
import { renderApp } from './test-utils';

describe('Franquias (ADR-088)', () => {
  it('em ordem alfabética, com progresso e a lista de jogos da franquia', async () => {
    const user = userEvent.setup();
    const { auth } = createFakeAuth(SESSION_A);
    const { stats } = createFakeStats();
    renderApp('/franquias', createFakeDependencies(auth, {}, { stats }));
    expect(await screen.findByRole('heading', { level: 1, name: 'Franquias' })).toBeVisible();
    const names = (await screen.findAllByRole('heading', { level: 2 })).map(
      (item) => item.textContent,
    );
    expect(names).toEqual(["Assassin's Creed", 'Dead Rising']);

    const dr = screen.getByRole('article', { name: 'Dead Rising' });
    expect(within(dr).getByRole('progressbar')).toHaveAttribute('aria-valuenow', '33');
    expect(within(dr).getByText(/3 jogos · você tem 2 · 1 zerado/)).toBeVisible();
    expect(within(dr).getByText('Capcom')).toBeVisible();
    await user.click(within(dr).getByRole('button', { name: 'Ver jogos' }));
    const table = within(dr).getByRole('table', { name: 'Jogos de Dead Rising' });
    expect(within(table).getByText('✓ Zerado')).toBeVisible();
    expect(within(table).getByText('Não tenho')).toBeVisible();
    expect(within(table).getByRole('link', { name: 'Dead Rising 2' })).toHaveAttribute(
      'href',
      '/biblioteca/jogo/ug-dr2',
    );
    expect(screen.getByRole('article', { name: "Assassin's Creed" })).toHaveTextContent(
      'Concluída',
    );
  });

  it('quando o IGDB não responde, avisa e deixa tentar de novo', async () => {
    const user = userEvent.setup();
    const { auth } = createFakeAuth(SESSION_A);
    const { stats } = createFakeStats();
    const { prices } = createFakePrices({
      refresh: [
        { status: 'error', code: 'source_unavailable' },
        { status: 'ok', updated: 0, remaining: 0, limited: false },
      ],
    });
    renderApp('/franquias', createFakeDependencies(auth, {}, { stats, prices }));
    expect(await screen.findByText(/Não consegui buscar as franquias/)).toBeVisible();
    await user.click(screen.getByRole('button', { name: 'Tentar de novo' }));
    await waitFor(() => {
      expect(screen.queryByText(/Não consegui buscar as franquias/)).not.toBeInTheDocument();
    });
    expect(prices.refresh).toHaveBeenLastCalledWith('franchises', true);
  });
});
