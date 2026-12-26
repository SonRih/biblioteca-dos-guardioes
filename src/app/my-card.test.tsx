import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';

import { createFakeAuth, createFakeDependencies, SESSION_A } from '../features/testing/fake-auth';
import { createFakeLibrary, libraryItem } from '../features/testing/fake-library';
import { renderApp } from './test-utils';

const item = (n: number, title: string, extra = {}) =>
  libraryItem({ userGameId: `ug-${String(n)}`, title, ...extra });
const ITEMS = [
  item(1, 'Celeste', { favorite: true, completionCount: 1 }),
  item(2, 'Hades', { rating: 9 }),
  item(3, 'Inside', { rating: 8 }),
  item(4, 'Limbo', { rating: 7 }),
  item(5, 'Tunic', { rating: 1 }),
];

describe('Meu cartão (26/12)', () => {
  it('começa pelos preferidos, deixa trocar jogos, esconder números e mudar o formato', async () => {
    const { auth } = createFakeAuth(SESSION_A);
    const { library } = createFakeLibrary([], ITEMS);
    renderApp('/cartao', createFakeDependencies(auth, {}, { library }));
    const user = userEvent.setup();
    const label = () => screen.getByRole('img', { name: /^Cartão de/ }).getAttribute('aria-label');

    await screen.findByRole('button', { name: 'Celeste' });
    expect(label()).toContain('jogos: Celeste, Hades, Inside, Limbo');
    expect(label()).toContain('jogo zerado: 1');
    expect(screen.getByRole('button', { name: 'Tunic' })).toBeDisabled();

    await user.click(screen.getByRole('button', { name: 'Hades' }));
    await user.click(screen.getByRole('button', { name: 'Tunic' }));
    expect(label()).toContain('jogos: Celeste, Inside, Limbo, Tunic');

    await user.click(screen.getByRole('checkbox', { name: 'Meus números' }));
    expect(label()).not.toContain('zerado');
    await user.click(screen.getByRole('button', { name: 'Stories' }));
    expect(screen.getByRole('img', { name: /^Cartão de/ })).toHaveAttribute('height', '1920');
  });
});
