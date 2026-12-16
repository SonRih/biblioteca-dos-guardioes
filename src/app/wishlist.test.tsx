import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';

import {
  distanceToRange,
  inRange,
  isUpcoming,
  sortWishlist,
  wishlistFormSchema,
} from '../domain/wishlist/wishlist';
import { createFakeAuth, createFakeDependencies, SESSION_A } from '../features/testing/fake-auth';
import { createFakeLibrary, libraryItem, searchResult } from '../features/testing/fake-library';
import { createFakeWishlist, wishlistItem } from '../features/testing/fake-wishlist';
import { renderApp } from './test-utils';

describe('wishlist (domínio, ADR-048)', () => {
  it('"Na sua faixa!" só com preço atual e máximo, e preço ≤ máximo', () => {
    expect(inRange(wishlistItem())).toBe(true);
    expect(inRange(wishlistItem({ currentPrice: { amount: 20, checkedAt: null } }))).toBe(true);
    expect(inRange(wishlistItem({ currentPrice: { amount: 20.01, checkedAt: null } }))).toBe(false);
    expect(inRange(wishlistItem({ currentPrice: null }))).toBe(false);
    expect(inRange(wishlistItem({ acceptMax: null }))).toBe(false);
  });

  it('"mais perto da faixa": dentro primeiro, sem preço por último', () => {
    const near = wishlistItem({
      id: 'a',
      title: 'A',
      currentPrice: { amount: 22, checkedAt: null },
    });
    const inside = wishlistItem({ id: 'b', title: 'B' });
    const unknown = wishlistItem({ id: 'c', title: 'C', currentPrice: null });
    const far = wishlistItem({
      id: 'd',
      title: 'D',
      currentPrice: { amount: 80, checkedAt: null },
    });
    expect(distanceToRange(near)).toBeCloseTo(0.1);
    expect(sortWishlist([unknown, far, near, inside], 'faixa').map((item) => item.id)).toEqual([
      'b',
      'a',
      'd',
      'c',
    ]);
  });

  it('lançamento futuro usa o fim do período da data parcial', () => {
    expect(isUpcoming({ date: '2026-11-01', precision: 'DAY' }, '2026-10-25')).toBe(true);
    expect(isUpcoming({ date: '2026-10-01', precision: 'MONTH' }, '2026-10-25')).toBe(true);
    expect(isUpcoming({ date: '2026-01-01', precision: 'YEAR' }, '2026-10-25')).toBe(true);
    expect(isUpcoming({ date: '2026-10-01', precision: 'DAY' }, '2026-10-25')).toBe(false);
    expect(isUpcoming({ date: null, precision: 'UNKNOWN' }, '2026-10-25')).toBe(false);
  });

  it('formulário aceita vírgula e recusa faixa invertida', () => {
    const base = {
      priority: '',
      acceptMin: '15',
      acceptMax: '19,90',
      currentPrice: 'R$ 18,5',
      lowestPrice: '',
      lowestOn: '',
      lowestStore: '',
      platformId: '',
      note: '',
    } as const;
    const parsed = wishlistFormSchema.parse(base);
    expect([parsed.acceptMax, parsed.currentPrice, parsed.lowestPrice]).toEqual([19.9, 18.5, null]);
    expect(wishlistFormSchema.safeParse({ ...base, acceptMin: '30' }).success).toBe(false);
    expect(wishlistFormSchema.safeParse({ ...base, currentPrice: 'abc' }).success).toBe(false);
  });
});

function setup(path: string, items = [wishlistItem()]) {
  const { auth } = createFakeAuth(SESSION_A);
  const { library } = createFakeLibrary(
    [searchResult({ id: 'game-hades', title: 'Hades II' })],
    [],
  );
  const { wishlist } = createFakeWishlist(items);
  const view = renderApp(path, createFakeDependencies(auth, {}, { library, wishlist }));
  return { ...view, wishlist, user: userEvent.setup() };
}

describe('Wishlist (Fase 7B)', () => {
  it('card com faixa, preço atual e o selo "Na sua faixa!"; próximos lançamentos à parte', async () => {
    setup('/wishlist', [
      wishlistItem(),
      wishlistItem({
        id: 'wish-2',
        gameId: 'game-gta',
        title: 'Grand Theft Auto VI',
        firstRelease: { date: '2099-01-01', precision: 'YEAR' },
        currentPrice: null,
      }),
    ]);
    const card = await screen.findByRole('article', { name: 'Hollow Knight: Silksong' });
    expect(within(card).getByText('✓ Na sua faixa!')).toBeVisible();
    expect(within(card).getByText(/R\$\s15,00 – R\$\s20,00/)).toBeVisible();
    expect(within(card).getByText(/R\$\s18,90/)).toBeVisible();
    const upcoming = screen.getByRole('region', { name: 'Próximos lançamentos' });
    const gta = within(upcoming).getByRole('article', { name: 'Grand Theft Auto VI' });
    expect(within(gta).getByText('Lança em 2099')).toBeVisible();
    expect(within(gta).queryByText('✓ Na sua faixa!')).toBeNull();
    expect(screen.getByText('2 jogos, 1 na sua faixa.')).toBeVisible();
  });

  it('"Comprei": escolhe status e quanto pagou; o item vai para Comprados', async () => {
    const { wishlist, user } = setup('/wishlist');
    await user.click(await screen.findByRole('button', { name: 'Comprei' }));
    const dialog = screen.getByRole('dialog', { name: 'Comprei Hollow Knight: Silksong' });
    await user.click(within(dialog).getByRole('radio', { name: 'Jogando' }));
    await user.type(within(dialog).getByLabelText('Quanto pagou (R$, opcional)'), '17,50');
    await user.click(within(dialog).getByRole('button', { name: 'Mandar para a biblioteca' }));
    await waitFor(() => {
      expect(wishlist.convert).toHaveBeenCalledWith('wish-1', expect.any(String), {
        status: 'PLAYING',
        platformId: null,
        paidAmount: 17.5,
      });
    });
    expect(
      await screen.findByText('Hollow Knight: Silksong foi para a sua biblioteca.'),
    ).toBeVisible();
    const purchased = await screen.findByRole('region', { name: 'Comprados' });
    expect(within(purchased).getByText(/por R\$\s17,50/)).toBeVisible();
  });

  it('editar o preço atual salva a data da verificação; editar só a nota não', async () => {
    const { wishlist, user } = setup('/wishlist');
    await user.click(await screen.findByRole('button', { name: 'Editar Hollow Knight: Silksong' }));
    const dialog = screen.getByRole('dialog', { name: 'Editar Hollow Knight: Silksong' });
    await user.type(within(dialog).getByLabelText('Nota (opcional)'), 'Esperar promoção');
    await user.click(within(dialog).getByRole('button', { name: 'Salvar' }));
    await waitFor(() => {
      expect(wishlist.update).toHaveBeenLastCalledWith('wish-1', expect.anything(), false);
    });
  });

  it('adicionar pela busca do catálogo com a faixa', async () => {
    const { wishlist, user, router } = setup('/wishlist/adicionar', []);
    await user.type(await screen.findByLabelText('Buscar jogo'), 'Hades');
    await user.click(await screen.findByRole('button', { name: 'Adicionar Hades II' }));
    await user.type(screen.getByLabelText('Máximo (R$)'), '60');
    await user.type(screen.getByLabelText('Mínimo (R$)'), '80');
    await user.click(screen.getByRole('button', { name: 'Adicionar à wishlist' }));
    expect(screen.getByText('O máximo precisa ser maior ou igual ao mínimo.')).toBeVisible();
    await user.clear(screen.getByLabelText('Mínimo (R$)'));
    await user.click(screen.getByRole('button', { name: 'Adicionar à wishlist' }));
    await waitFor(() => {
      expect(wishlist.add).toHaveBeenCalledWith(
        expect.any(String),
        'game-hades',
        expect.objectContaining({ acceptMax: 60, acceptMin: null }),
      );
    });
    await waitFor(() => {
      expect(router.state.location.pathname).toBe('/wishlist');
    });
  });
});

describe('Wishlist: aviso de repetido (11C)', () => {
  it('jogo que já está na biblioteca avisa as lojas e só segue após confirmar', async () => {
    const { auth } = createFakeAuth(SESSION_A);
    const { library } = createFakeLibrary(
      [searchResult({ id: 'game-hades', title: 'Hades II', userGameId: 'ug-hades' })],
      [libraryItem({ userGameId: 'ug-hades', gameId: 'game-hades', platformIds: ['p-steam'] })],
    );
    const { wishlist } = createFakeWishlist([]);
    renderApp('/wishlist/adicionar', createFakeDependencies(auth, {}, { library, wishlist }));
    const user = userEvent.setup();
    await user.type(await screen.findByLabelText('Buscar jogo'), 'Hades');
    await user.click(await screen.findByRole('button', { name: 'Adicionar Hades II' }));
    expect(await screen.findByText('Você já tem este jogo na Steam.')).toBeVisible();
    expect(screen.queryByLabelText('Máximo (R$)')).not.toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Adicionar mesmo assim' }));
    expect(await screen.findByLabelText('Máximo (R$)')).toBeVisible();
  });

  it('o atalho "Pôr na wishlist" já traz o título na busca', async () => {
    setup('/wishlist/adicionar?q=zelda', []);
    expect(await screen.findByLabelText('Buscar jogo')).toHaveValue('zelda');
  });
});
