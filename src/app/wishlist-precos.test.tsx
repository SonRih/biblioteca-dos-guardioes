import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';

import { onSale, withAutoPrice } from '../domain/prices/wishlist-prices';
import { inRange } from '../domain/wishlist/wishlist';
import { createFakeAuth, createFakeDependencies, SESSION_A } from '../features/testing/fake-auth';
import { createFakePrices, catalogPrice } from '../features/testing/fake-prices';
import { createFakeWishlist, wishlistItem } from '../features/testing/fake-wishlist';
import { renderApp } from './test-utils';

const SALE = catalogPrice({
  best: {
    amount: 17.5,
    regular: 25,
    discount: 30,
    store: 'gog',
    source: 'ITAD',
    url: 'https://www.gog.com/game/silksong',
    observedAt: '2026-12-16T12:00:00Z',
  },
  low: { amount: 14.9, store: 'steam', on: '2026-06-20', observedAt: '2026-12-16T12:00:00Z' },
});

describe('wishlist com preço automático (domínio)', () => {
  it('o melhor preço automático vira o preço atual; sem catálogo, vale o que foi digitado', () => {
    const manual = wishlistItem({ currentPrice: { amount: 40, checkedAt: null } });
    expect(withAutoPrice(manual, undefined)).toBe(manual);
    const priced = withAutoPrice(manual, SALE);
    expect(priced.currentPrice?.amount).toBe(17.5);
    expect(inRange(priced)).toBe(true);
    expect(onSale(priced)).toBe(true);
    expect(onSale(manual)).toBe(false);
  });

  it('só menor histórico: o preço digitado continua sendo o atual', () => {
    const manual = wishlistItem({ currentPrice: { amount: 40, checkedAt: null } });
    const priced = withAutoPrice(manual, catalogPrice({ low: SALE.low }));
    expect(priced.currentPrice?.amount).toBe(40);
    expect(priced.auto?.low?.amount).toBe(14.9);
  });
});

function setup(
  items = [wishlistItem()],
  prices = createFakePrices({ catalog: { 'game-silksong': SALE } }),
) {
  const { auth } = createFakeAuth(SESSION_A);
  const { wishlist } = createFakeWishlist(items);
  const view = renderApp(
    '/wishlist',
    createFakeDependencies(auth, {}, { wishlist, prices: prices.prices }),
  );
  return { ...view, prices, user: userEvent.setup() };
}

describe('Wishlist com preços automáticos (Fase 14C)', () => {
  it('mostra melhor preço com loja e desconto, menor histórico e o link oficial da loja', async () => {
    setup();
    const card = await screen.findByRole('article', { name: 'Hollow Knight: Silksong' });
    await waitFor(() => {
      expect(card).toHaveTextContent('Melhor preço:');
    });
    expect(card).toHaveTextContent(/R\$\s17,50/);
    expect(card).toHaveTextContent('na GOG');
    expect(card).toHaveTextContent('−30%');
    expect(card).toHaveTextContent('Menor histórico:');
    expect(card).toHaveTextContent(/R\$\s14,90/);
    expect(card).toHaveTextContent('✓ Na sua faixa!');
    expect(within(card).getByRole('link', { name: /Abrir .* na loja/ })).toHaveAttribute(
      'href',
      'https://www.gog.com/game/silksong',
    );
    expect(screen.getByRole('link', { name: 'IsThereAnyDeal' })).toBeVisible();
  });

  it('sem preço automático, o preço digitado continua aparecendo', async () => {
    setup([wishlistItem()], createFakePrices());
    const card = await screen.findByRole('article', { name: 'Hollow Knight: Silksong' });
    expect(card).toHaveTextContent('Preço atual:');
    expect(card).toHaveTextContent(/R\$\s18,90/);
    expect(screen.queryByRole('link', { name: 'IsThereAnyDeal' })).not.toBeInTheDocument();
  });

  it('atualiza ao abrir e pelo botão', async () => {
    const prices = createFakePrices({ catalog: { 'game-silksong': SALE } });
    const { user } = setup([wishlistItem()], prices);
    await screen.findByRole('article', { name: 'Hollow Knight: Silksong' });
    await waitFor(() => {
      expect(prices.prices.refresh).toHaveBeenCalledWith('wishlist', false);
    });
    await user.click(screen.getByRole('button', { name: 'Atualizar preços' }));
    await waitFor(() => {
      expect(prices.prices.refresh).toHaveBeenCalledWith('wishlist', true);
    });
  });

  it('o filtro "Em promoção" esconde o que não tem desconto', async () => {
    const { user } = setup(
      [
        wishlistItem(),
        wishlistItem({ id: 'wish-2', gameId: 'game-outro', title: 'Jogo Sem Desconto' }),
      ],
      createFakePrices({
        catalog: {
          'game-silksong': SALE,
          'game-outro': catalogPrice({
            best: {
              ...(SALE.best ?? {
                amount: 0,
                store: 'steam',
                source: 'STEAM',
                url: null,
                observedAt: '',
              }),
              discount: null,
              regular: null,
            },
          }),
        },
      }),
    );
    await screen.findByRole('article', { name: 'Jogo Sem Desconto' });
    await user.click(await screen.findByRole('checkbox', { name: /Em promoção \(1\)/ }));
    await waitFor(() => {
      expect(screen.queryByRole('article', { name: 'Jogo Sem Desconto' })).not.toBeInTheDocument();
    });
    expect(screen.getByRole('article', { name: 'Hollow Knight: Silksong' })).toBeVisible();
  });
});
