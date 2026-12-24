import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';

import { createFakeAuth, createFakeDependencies, SESSION_A } from '../features/testing/fake-auth';
import { createFakeGame, gameDetail } from '../features/testing/fake-game';
import { createFakeLibrary, libraryItem } from '../features/testing/fake-library';
import { catalogPrice, createFakePrices } from '../features/testing/fake-prices';
import { renderApp } from './test-utils';

function setup(options: { manual?: boolean; price?: ReturnType<typeof catalogPrice> } = {}) {
  const { auth } = createFakeAuth(SESSION_A);
  const library = createFakeLibrary(
    [],
    [libraryItem({ userGameId: 'ug-1', gameId: 'game-1', isManual: options.manual ?? false })],
  );
  const game = createFakeGame({
    'ug-1': gameDetail({ userGameId: 'ug-1', catalogPlatformIds: ['p-ps5', 'p-ps2'] }),
  });
  const prices = createFakePrices({ catalog: options.price ? { 'game-1': options.price } : {} });
  renderApp(
    '/biblioteca/jogo/ug-1',
    createFakeDependencies(
      auth,
      {},
      { library: library.library, game: game.game, prices: prices.prices },
    ),
  );
  return { prices };
}

const FULL = catalogPrice({
  steam: {
    amount: 36.9,
    regular: 73.9,
    discount: 50,
    isFree: false,
    url: 'https://store.steampowered.com/app/1145360/',
    observedAt: '2026-12-16T12:00:00Z',
  },
  best: {
    amount: 32.5,
    regular: 73.9,
    discount: 56,
    store: 'gog',
    source: 'ITAD',
    url: 'https://www.gog.com/game/hades',
    observedAt: '2026-12-16T12:00:00Z',
  },
  low: { amount: 29.9, store: 'steam', on: '2025-06-26', observedAt: '2026-12-16T12:00:00Z' },
  store: {
    developers: ['Supergiant Games'],
    publishers: ['Supergiant Games', 'Private Division'],
    windows: true,
    mac: true,
    linux: false,
    isFree: false,
    itadUrl: 'https://isthereanydeal.com/game/hades/',
    steamCheckedAt: '2026-12-16T12:00:00Z',
    itadCheckedAt: '2026-12-16T12:00:00Z',
  },
});

describe('Página do jogo: dados da loja (Fase 14D)', () => {
  it('mostra desenvolvedora, publicadora, onde roda e os preços com link oficial', async () => {
    setup({ price: FULL });
    const section = await screen.findByRole('region', { name: 'Sobre o jogo' });
    expect(section).toHaveTextContent('Desenvolvedora');
    expect(section).toHaveTextContent('Supergiant Games');
    expect(section).toHaveTextContent('Private Division');
    expect(section).toHaveTextContent('Windows');
    expect(section).toHaveTextContent('macOS');
    expect(section).not.toHaveTextContent('Linux');
    // PS5 e PS2 viram uma só família.
    expect(section.textContent.match(/PlayStation/g)).toHaveLength(1);
    expect(section).toHaveTextContent(/R\$\s32,50 na GOG \(−56%\)/);
    expect(section).toHaveTextContent(/Menor preço histórico:\s*R\$\s29,90 na Steam/);
    expect(screen.getByRole('link', { name: 'Ver na loja' })).toHaveAttribute(
      'href',
      'https://www.gog.com/game/hades',
    );
    expect(screen.getByRole('link', { name: 'Comparar preços no IsThereAnyDeal' })).toHaveAttribute(
      'href',
      'https://isthereanydeal.com/game/hades/',
    );
    expect(screen.getByRole('link', { name: 'IsThereAnyDeal' })).toBeVisible();
  });

  it('separa "onde roda" (o jogo) de "onde você tem" (a sua cópia)', async () => {
    setup({ price: FULL });
    await screen.findByRole('region', { name: 'Sobre o jogo' });
    await userEvent.setup().click(await screen.findByRole('button', { name: 'Editar detalhes' }));
    expect(await screen.findByRole('group', { name: 'Onde você tem' })).toBeVisible();
  });

  it('demo ou programa avisa que fica fora do valor', async () => {
    setup({ price: catalogPrice({ appType: 'DEMO' }) });
    expect(await screen.findByRole('note')).toHaveTextContent('não entra no valor');
  });

  it('jogo cadastrado à mão ou sem dados de loja não mostra a seção', async () => {
    setup({ manual: true, price: FULL });
    await screen.findByRole('heading', { name: 'Hades', level: 1 });
    expect(screen.queryByRole('region', { name: 'Sobre o jogo' })).not.toBeInTheDocument();
  });
});
