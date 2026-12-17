import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';

import { createFakeAuth, createFakeDependencies, SESSION_A } from '../features/testing/fake-auth';
import {
  createFakePrices,
  libraryValue,
  missingItem,
  valueItem,
} from '../features/testing/fake-prices';
import { createFakePurchases } from '../features/testing/fake-purchases';
import { renderApp } from './test-utils';

const VALUE = libraryValue({
  games: 137,
  played: 100,
  hours: {
    total: 500 * 3600,
    paid: 300 * 3600,
    free: 100 * 3600,
    unknown: 74 * 3600,
    demo: 14 * 3600,
    other: 12 * 3600,
  },
  demos: 1,
  others: 2,
  valueCurrent: 12000,
  valueCurrentKnown: 130,
  valueLow: 4000,
  valueLowKnown: 90,
  valueLowFallback: 40,
  paidTotal: 1500,
  paidKnown: 40,
  costKnown: 130,
  costEstimated: 90,
  averagePriceAll: 40,
  averagePricePaid: 55,
  costPerHour: {
    all: { games: 130, cost: 5200, seconds: 400 * 3600, estimated: 90, perHour: 13 },
    paid: { games: 90, cost: 5000, seconds: 300 * 3600, estimated: 60, perHour: 16.67 },
    played: { games: 100, cost: 5100, seconds: 400 * 3600, estimated: 70, perHour: 12.75 },
  },
  byPlatform: [
    {
      platformId: 'p-steam',
      name: 'Steam',
      games: 120,
      played: 90,
      seconds: 450 * 3600,
      valueCurrent: 11000,
      valueLow: 3500,
      paid: 1400,
      costPerHour: 11,
    },
    {
      platformId: 'p-epic',
      name: 'Epic',
      games: 17,
      played: 10,
      seconds: 50 * 3600,
      valueCurrent: 1000,
      valueLow: 500,
      paid: 100,
      costPerHour: null,
    },
  ],
  itemsTotal: 3,
  items: [
    valueItem({
      userGameId: 'ug-crew',
      title: 'The Crew Motorfest',
      cost: 25,
      basis: 'PAID',
      seconds: 10 * 3600,
      costPerHour: 2.5,
      kind: 'COUNTED',
    }),
    valueItem({
      userGameId: 'ug-demo',
      title: 'Dead as Disco Demo',
      product: 'DEMO',
      cost: 0,
      basis: 'FREE',
      seconds: 13 * 3600,
      costPerHour: null,
      kind: 'DEMO',
    }),
    valueItem({
      userGameId: 'ug-est',
      title: 'Jogo Estimado',
      cost: 30,
      basis: 'LOW',
      seconds: 1800,
      costPerHour: null,
      kind: 'LITTLE_TIME',
    }),
  ],
});

function setup(path: string, prices = createFakePrices({ value: VALUE })) {
  const { auth } = createFakeAuth(SESSION_A);
  const purchases = createFakePurchases();
  const view = renderApp(
    path,
    createFakeDependencies(auth, {}, { prices: prices.prices, purchases: purchases.purchases }),
  );
  return { ...view, prices, purchases, user: userEvent.setup() };
}

describe('Valor da biblioteca (Fase 14B)', () => {
  it('mostra o que vale, o que foi pago com a cobertura e o custo por hora nas três leituras', async () => {
    setup('/estatisticas?visao=valor');
    const numbers = await screen.findByLabelText('Números da biblioteca');
    expect(numbers).toHaveTextContent(/R\$\s12\.000,00/);
    expect(numbers).toHaveTextContent('Vale hoje');
    expect(numbers).toHaveTextContent(/R\$\s4\.000,00/);
    expect(numbers).toHaveTextContent('Pelo menor preço');
    expect(numbers).toHaveTextContent('preço informado em 40 de 137 jogos');
    expect(numbers).toHaveTextContent('73% jogados');
    const cost = screen.getByLabelText('Custo por hora');
    expect(cost).toHaveTextContent('todos os jogos');
    expect(cost).toHaveTextContent('só os pagos');
    expect(cost).toHaveTextContent('só os jogados');
    expect(cost).toHaveTextContent(/R\$\s16,67\/h/);
  });

  it('horas separadas: pagos, grátis, demos e outros produtos, com a demo fora das contas', async () => {
    setup('/estatisticas?visao=valor');
    const hours = await screen.findByLabelText('Horas jogadas');
    expect(hours).toHaveTextContent('Em demos');
    expect(hours).toHaveTextContent('14 h');
    expect(hours).toHaveTextContent('fora do valor e do custo');
    expect(hours).toHaveTextContent('em jogos pagos');
    expect(hours).toHaveTextContent('em jogos grátis');
    expect(hours).toHaveTextContent('em outros produtos');
  });

  it('o filtro por loja pede só aquela loja ao servidor', async () => {
    const { prices, user } = setup('/estatisticas?visao=valor');
    await screen.findByLabelText('Números da biblioteca');
    expect(prices.prices.libraryValue).toHaveBeenCalledWith(null);
    await user.selectOptions(screen.getByLabelText('Loja ou plataforma'), 'Epic Games Store');
    await waitFor(() => {
      expect(prices.prices.libraryValue).toHaveBeenLastCalledWith(expect.stringMatching(/.+/));
    });
  });

  it('por loja: uma linha por loja, com o aviso de que o jogo em duas lojas conta nas duas', async () => {
    setup('/estatisticas?visao=valor');
    const table = await screen.findByRole('table', { name: /valor e horas por loja/i });
    expect(within(table).getByRole('rowheader', { name: 'Steam' })).toBeVisible();
    expect(within(table).getByRole('rowheader', { name: 'Epic' })).toBeVisible();
    expect(screen.getByText(/conta nas duas linhas/)).toBeVisible();
  });

  it('"Valeu a pena?": preço pago, estimado marcado com ~, demo sinalizada e pouco tempo jogado', async () => {
    setup('/estatisticas?visao=valor');
    const table = await screen.findByRole('table', { name: /valeu a pena/i });
    const rows = within(table).getAllByRole('row');
    const crew = rows.find((row) => row.querySelector('a[href="/biblioteca/jogo/ug-crew"]'));
    expect(crew).toHaveTextContent(/R\$\s25,00/);
    expect(crew).toHaveTextContent('pago');
    expect(crew).toHaveTextContent(/R\$\s2,50\/h/);
    const demo = rows.find((row) => row.querySelector('a[href="/biblioteca/jogo/ug-demo"]'));
    expect(demo).toHaveTextContent('demo (fora da conta)');
    const estimated = rows.find((row) => row.querySelector('a[href="/biblioteca/jogo/ug-est"]'));
    expect(estimated).toHaveTextContent(/~R\$\s30,00/);
    expect(estimated).toHaveTextContent('estimado pelo menor preço');
    expect(estimated).toHaveTextContent('pouco tempo jogado');
    expect(crew?.querySelector('a')).toHaveAttribute('href', '/biblioteca/jogo/ug-crew');
  });

  it('a tabela ordena pela coluna escolhida', async () => {
    const { user } = setup('/estatisticas?visao=valor');
    const table = await screen.findByRole('table', { name: /valeu a pena/i });
    await user.click(within(table).getByRole('button', { name: /Horas/ }));
    const titles = () =>
      within(table)
        .getAllByRole('row')
        .slice(1)
        .map((row) => row.querySelector('a')?.getAttribute('href'));
    expect(titles()).toEqual([
      '/biblioteca/jogo/ug-demo',
      '/biblioteca/jogo/ug-crew',
      '/biblioteca/jogo/ug-est',
    ]);
  });

  it('atualiza os preços ao abrir e pelo botão, e mostra a atribuição', async () => {
    const prices = createFakePrices({
      value: VALUE,
      refresh: [
        { status: 'ok', updated: 20, remaining: 5, limited: false },
        { status: 'ok', updated: 5, remaining: 0, limited: false },
      ],
    });
    const { user } = setup('/estatisticas?visao=valor', prices);
    await screen.findByLabelText('Números da biblioteca');
    await waitFor(() => {
      expect(prices.prices.refresh).toHaveBeenCalledTimes(2);
    });
    expect(prices.prices.refresh).toHaveBeenCalledWith('library', false);
    await user.click(screen.getByRole('button', { name: 'Atualizar preços' }));
    await waitFor(() => {
      expect(prices.prices.refresh).toHaveBeenCalledWith('library', true);
    });
    expect(screen.getByRole('link', { name: 'IsThereAnyDeal' })).toHaveAttribute(
      'href',
      'https://isthereanydeal.com/',
    );
  });

  it('quando a loja pede calma, avisa e para de insistir', async () => {
    const prices = createFakePrices({
      value: VALUE,
      refresh: [{ status: 'ok', updated: 3, remaining: 10, limited: true }],
    });
    setup('/estatisticas?visao=valor', prices);
    expect(await screen.findByText(/A loja pediu calma/)).toBeVisible();
    expect(prices.prices.refresh).toHaveBeenCalledTimes(1);
  });
});

describe('Quanto paguei? (Fase 14B)', () => {
  const MISSING = {
    currency: 'BRL',
    total: 2,
    items: [
      missingItem({ userGameId: 'ug-a', title: 'Jogo A', suggested: 29.9, suggestedBasis: 'LOW' }),
      missingItem({ userGameId: 'ug-b', title: 'Jogo B', seconds: 600 }),
    ],
  };

  function page() {
    return setup('/estatisticas/quanto-paguei', createFakePrices({ missing: MISSING }));
  }

  it('lista os jogos sem preço e grava o valor digitado como compra', async () => {
    const { purchases, user } = page();
    expect(await screen.findByRole('list', { name: 'Jogos sem preço' })).toBeVisible();
    await user.type(screen.getByLabelText('Quanto paguei em Jogo A'), '22,50');
    const row = screen.getByLabelText('Quanto paguei em Jogo A').closest('li') as HTMLElement;
    await user.click(within(row).getByRole('button', { name: 'Salvar' }));
    await waitFor(() => {
      expect(purchases.purchases.save).toHaveBeenCalledTimes(1);
    });
    const call = purchases.purchases.save.mock.calls[0];
    expect(call?.[1]).toBe('ug-a');
    expect(call?.[2]).toMatchObject({ amount: 22.5, currency: 'BRL', store: null });
    expect(call?.[3]).toBe(true);
  });

  it('"Grátis" e "Presente" gravam R$ 0 com o motivo', async () => {
    const { purchases, user } = page();
    await screen.findByRole('list', { name: 'Jogos sem preço' });
    const rowB = screen.getByLabelText('Quanto paguei em Jogo B').closest('li') as HTMLElement;
    await user.click(within(rowB).getByRole('button', { name: 'Grátis' }));
    await user.click(within(rowB).getByRole('button', { name: 'Presente' }));
    await waitFor(() => {
      expect(purchases.purchases.save).toHaveBeenCalledTimes(2);
    });
    expect(purchases.purchases.save.mock.calls[0]?.[2]).toMatchObject({
      amount: 0,
      store: 'Grátis',
    });
    expect(purchases.purchases.save.mock.calls[1]?.[2]).toMatchObject({
      amount: 0,
      store: 'Presente',
    });
  });

  it('a sugestão só preenche o campo: nada é gravado sem confirmar', async () => {
    const { purchases, user } = page();
    await screen.findByRole('list', { name: 'Jogos sem preço' });
    await user.click(screen.getByRole('button', { name: /Usar R\$\s29,90 \(menor preço\)/ }));
    expect(screen.getByLabelText('Quanto paguei em Jogo A')).toHaveValue('29,9');
    expect(purchases.purchases.save).not.toHaveBeenCalled();
  });

  it('valor inválido não grava', async () => {
    const { purchases, user } = page();
    await screen.findByRole('list', { name: 'Jogos sem preço' });
    await user.type(screen.getByLabelText('Quanto paguei em Jogo A'), 'abc{Enter}');
    expect(await screen.findByRole('alert')).toHaveTextContent('Informe um valor');
    expect(purchases.purchases.save).not.toHaveBeenCalled();
  });
});
