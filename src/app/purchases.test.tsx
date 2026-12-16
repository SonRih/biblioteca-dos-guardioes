import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';

import {
  costPerHour,
  formatCostPerHour,
  formatMoney,
  parseAmount,
  totalSpent,
} from '../domain/purchases/purchases';
import type { LibraryItem } from '../domain/library/library';
import { createFakeAuth, createFakeDependencies, SESSION_A } from '../features/testing/fake-auth';
import { createFakeGame } from '../features/testing/fake-game';
import { createFakeLibrary, libraryItem } from '../features/testing/fake-library';
import {
  createFakePurchases,
  EMPTY_COST_STATS,
  purchase,
} from '../features/testing/fake-purchases';
import { renderApp } from './test-utils';

const DIV2 = libraryItem({
  userGameId: 'ug-div2',
  title: 'The Division 2',
  status: 'PLAYING',
  playtimeSeconds: 37 * 3600,
});
const HADES = libraryItem({ userGameId: 'ug-hades', title: 'Hades II', playtimeSeconds: 1800 });

function setup(path: string, purchases = [purchase()], items: LibraryItem[] = [DIV2, HADES]) {
  const { auth } = createFakeAuth(SESSION_A);
  const { library } = createFakeLibrary([], items);
  const fake = createFakePurchases(purchases, {
    ...EMPTY_COST_STATS,
    totalSpent: 139.89,
    lifetimeSpent: 139.89,
    byYear: [
      { year: 2023, spent: 29.9 },
      { year: 2025, spent: 89.99 },
    ],
    averageCostPerHour: 1.35,
    countedGames: 1,
    freeGames: 1,
    littleTimeGames: 1,
    best: [
      {
        userGameId: 'ug-div2',
        title: 'The Division 2',
        coverUrl: null,
        spent: 49.9,
        seconds: 37 * 3600,
        costPerHour: 1.35,
      },
    ],
    worst: [
      {
        userGameId: 'ug-div2',
        title: 'The Division 2',
        coverUrl: null,
        spent: 49.9,
        seconds: 37 * 3600,
        costPerHour: 1.35,
      },
    ],
  });
  const view = renderApp(
    path,
    createFakeDependencies(
      auth,
      {},
      { library, purchases: fake.purchases, game: createFakeGame().game },
    ),
  );
  return { ...view, purchases: fake.purchases, user: userEvent.setup() };
}

describe('custo por hora (domínio)', () => {
  it('formata R$/h, grátis e pouco tempo, e lê valores em pt-BR', () => {
    // Intl separa a moeda com espaço não separável.
    const nbsp = (text: string) => text.replace(/\s/g, ' ');
    expect(nbsp(formatCostPerHour(costPerHour(49.9, 37 * 3600)))).toBe('R$ 1,35/h');
    expect(formatCostPerHour(costPerHour(0, 10 * 3600))).toBe('grátis');
    expect(formatCostPerHour(costPerHour(89.99, 1800))).toBe('pouco tempo jogado');
    expect(formatCostPerHour(costPerHour(null, 3600))).toBe('sem preço informado');
    expect(nbsp(formatMoney(49.9))).toBe('R$ 49,90');
    expect(parseAmount('49,90')).toBe(49.9);
    expect(parseAmount('R$ 0')).toBe(0);
    expect(parseAmount('-3')).toBeNull();
    expect(parseAmount('abc')).toBeNull();
    // Várias lojas somam; outra moeda não é convertida.
    expect(
      totalSpent([
        purchase({ amount: 29.9 }),
        purchase({ id: 'c2', amount: 20, store: 'Epic' }),
        purchase({ id: 'c3', amount: 10, currency: 'USD' }),
      ]),
    ).toBe(49.9);
  });
});

describe('Compras (Fase 8.5C)', () => {
  it('página do jogo: "Você pagou R$ 49,90 · 37 h · R$ 1,35/h"', async () => {
    setup('/biblioteca/jogo/ug-div2');
    const section = await screen.findByRole('region', { name: 'Compras' });
    expect(
      await within(section).findByText(/Você pagou R\$\s49,90 · 37 h · R\$\s1,35\/h/),
    ).toBeVisible();
    expect(section).toHaveTextContent('Steam');
  });

  it('registra uma compra (0 = grátis) e avisa que só o dono vê', async () => {
    const { purchases, user } = setup('/biblioteca/jogo/ug-hades', []);
    const section = await screen.findByRole('region', { name: 'Compras' });
    expect(await within(section).findByText(/Sem preço informado/)).toBeVisible();
    await user.click(within(section).getByRole('button', { name: 'Registrar compra' }));
    const dialog = await screen.findByRole('dialog', { name: 'Registrar compra' });
    const amount = within(dialog).getByLabelText('Quanto você pagou (R$)');
    expect(amount).toHaveAccessibleDescription('0 se foi grátis ou presente. Só você vê.');
    await user.click(within(dialog).getByRole('button', { name: 'Registrar compra' }));
    expect(within(dialog).getByText(/Informe o valor/)).toBeVisible();
    await user.type(amount, '89,99');
    await user.type(within(dialog).getByLabelText('Loja (opcional)'), 'Steam');
    await user.click(within(dialog).getByRole('button', { name: 'Registrar compra' }));
    await waitFor(() => {
      expect(purchases.save).toHaveBeenCalledWith(
        expect.any(String),
        'ug-hades',
        expect.objectContaining({ amount: 89.99, store: 'Steam', currency: 'BRL' }),
        true,
      );
    });
    expect(await within(section).findByText(/pouco tempo jogado/)).toBeVisible();
  });

  it('aviso de repetido: comprar de novo na plataforma que o jogo já tem pede confirmação', async () => {
    const owned = libraryItem({
      userGameId: 'ug-hades',
      title: 'Hades II',
      platformIds: ['p-steam'],
    });
    const { purchases, user } = setup('/biblioteca/jogo/ug-hades', [], [owned]);
    const section = await screen.findByRole('region', { name: 'Compras' });
    await user.click(await within(section).findByRole('button', { name: 'Registrar compra' }));
    const dialog = await screen.findByRole('dialog', { name: 'Registrar compra' });
    await user.type(within(dialog).getByLabelText('Quanto você pagou (R$)'), '50');
    await user.selectOptions(
      await within(dialog).findByLabelText('Plataforma (opcional)'),
      'p-steam',
    );
    await user.click(within(dialog).getByRole('button', { name: 'Registrar compra' }));
    expect(await within(dialog).findByText(/Você já tem este jogo na Steam\./)).toBeVisible();
    expect(purchases.save).not.toHaveBeenCalled();
    await user.click(within(dialog).getByRole('button', { name: 'Registrar mesmo assim' }));
    await waitFor(() => {
      expect(purchases.save).toHaveBeenCalled();
    });
  });

  it('biblioteca: filtro "Sem preço informado"', async () => {
    const { user } = setup('/biblioteca');
    await screen.findByRole('article', { name: 'Hades II' });
    await user.click(screen.getByLabelText('Sem preço informado'));
    await waitFor(() => {
      expect(screen.queryByRole('article', { name: 'The Division 2' })).toBeNull();
    });
    expect(screen.getByRole('article', { name: 'Hades II' })).toBeVisible();
  });

  it('Estatísticas: custo por hora, gasto por ano e rankings', async () => {
    setup('/estatisticas?visao=custo&periodo=vida');
    const numbers = await screen.findByLabelText('Gasto e custo por hora');
    expect(numbers).toHaveTextContent(/R\$\s1,35\/h/);
    expect(numbers).toHaveTextContent('1 jogo com 1 h ou mais');
    expect(screen.getByRole('list', { name: 'Gasto por ano' })).toHaveTextContent('2025');
    expect(screen.getByRole('list', { name: 'Valeram cada centavo' })).toHaveTextContent(
      'The Division 2',
    );
    expect(screen.getByRole('list', { name: 'Ainda não se pagaram' })).toBeVisible();
  });
});
