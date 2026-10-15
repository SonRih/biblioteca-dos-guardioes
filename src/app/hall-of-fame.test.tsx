import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';

import type { Journey } from '../domain/journey/types';
import type { LibraryItem } from '../domain/library/library';
import { createFakeAuth, createFakeDependencies, SESSION_A } from '../features/testing/fake-auth';
import { completion, createFakeJourney } from '../features/testing/fake-journey';
import { createFakeLibrary, libraryItem } from '../features/testing/fake-library';
import { renderApp } from './test-utils';

const ITEMS: LibraryItem[] = [
  libraryItem({
    userGameId: 'ug-gh',
    title: 'Green Hell',
    status: 'COMPLETED',
    completionCount: 1,
  }),
  libraryItem({
    userGameId: 'ug-alan',
    title: 'Alan Wake',
    status: 'COMPLETED',
    completionCount: 2,
    rating: 9,
  }),
  libraryItem({
    userGameId: 'ug-batman',
    title: 'Batman: Arkham Origins',
    status: 'COMPLETED',
    completionCount: 1,
  }),
  libraryItem({
    userGameId: 'ug-div2',
    title: 'The Division 2',
    status: 'PLAYING',
    featuredSlot: 1,
  }),
];

const JOURNEYS: Record<string, Partial<Journey>> = {
  'ug-gh': {
    completions: [
      completion({
        id: 'c-gh',
        completedOn: { date: '2024-06-12', precision: 'DAY' },
        durationSeconds: 30 * 3600,
        platformId: 'p-steam',
      }),
    ],
  },
  'ug-alan': {
    completions: [
      completion({ id: 'c-a1', completedOn: { date: '2012-01-01', precision: 'YEAR' } }),
      completion({
        id: 'c-a2',
        completedOn: { date: '2024-03-01', precision: 'MONTH' },
        mode: 'COOP_ONLINE',
        createdAt: '2024-03-20T12:00:00Z',
      }),
    ],
    captures: [
      {
        id: 'cap-a',
        caption: 'O farol',
        takenOn: { date: '2024-03-01', precision: 'MONTH' },
        completionId: 'c-a2',
        momentId: null,
        visibility: 'PRIVATE',
        width: 1920,
        height: 1080,
        url: 'blob:original',
        thumbUrl: 'blob:thumb-farol',
        createdAt: '2024-03-02T12:00:00Z',
      },
    ],
  },
  'ug-batman': {
    completions: [completion({ id: 'c-b', completedOn: { date: null, precision: 'UNKNOWN' } })],
  },
};

function setup(path: string, journeys = JOURNEYS) {
  const { auth } = createFakeAuth(SESSION_A);
  const library = createFakeLibrary([], ITEMS);
  const journey = createFakeJourney(journeys, {
    gameInfo: (userGameId) => {
      const item = library.items().find((candidate) => candidate.userGameId === userGameId);
      return item ? { title: item.title, coverUrl: item.coverUrl, rating: item.rating } : undefined;
    },
    markCompleted: (userGameId) =>
      void library.library.completeGame(userGameId, 'x', { date: null, precision: 'UNKNOWN' }),
  });
  const view = renderApp(
    path,
    createFakeDependencies(auth, {}, { library: library.library, journey: journey.journey }),
  );
  return { ...view, user: userEvent.setup() };
}

describe('Hall da Fama', () => {
  it('estante por ano, cards informativos e "Sem data" no fim', async () => {
    setup('/hall-da-fama');
    expect(await screen.findByRole('heading', { level: 1, name: 'Hall da Fama' })).toBeVisible();
    expect(screen.getByText('3 jogos zerados.')).toBeInTheDocument();
    const years = screen
      .getAllByRole('heading', { level: 2 })
      .map((heading) => heading.textContent);
    expect(years).toEqual(['20242 jogos', 'Sem data1 jogo']);

    const alan = screen.getByRole('article', { name: 'Alan Wake' });
    expect(within(alan).getByText('Zerado 2×')).toBeInTheDocument();
    expect(within(alan).getByText('2012')).toBeInTheDocument();
    expect(within(alan).getByText('março de 2024')).toBeInTheDocument();
    expect(within(alan).getByText('Co-op online')).toBeInTheDocument();
    expect(within(alan).getByText('9/10')).toBeInTheDocument();
    expect(within(alan).getByRole('img', { name: 'O farol' })).toHaveAttribute(
      'src',
      'blob:thumb-farol',
    );

    const greenHell = screen.getByRole('article', { name: 'Green Hell' });
    expect(within(greenHell).getByText('Concluído em')).toBeInTheDocument();
    expect(within(greenHell).getByText('30 h')).toBeInTheDocument();

    const undated = screen.getByRole('region', { name: /Sem data/ });
    expect(within(undated).getByRole('article', { name: 'Batman: Arkham Origins' })).toBeVisible();
  });

  it('filtra por ano, plataforma e modo, com a URL', async () => {
    const { user, router } = setup('/hall-da-fama');
    await user.selectOptions(await screen.findByLabelText('Ano'), '2012');
    expect(router.state.location.search).toBe('?ano=2012');
    expect(
      screen.getAllByRole('article').map((card) => within(card).getByRole('heading').textContent),
    ).toEqual(['Alan Wake']);

    await user.click(screen.getByRole('button', { name: 'Limpar filtros' }));
    await user.selectOptions(screen.getByLabelText('Plataforma'), 'p-steam');
    expect(screen.getAllByRole('article')).toHaveLength(1);
    expect(screen.getByRole('article', { name: 'Green Hell' })).toBeVisible();

    await user.click(screen.getByRole('button', { name: 'Limpar filtros' }));
    await user.selectOptions(screen.getByLabelText('Modo'), 'COOP_LOCAL');
    expect(screen.getByText('Nenhum jogo com esses filtros')).toBeInTheDocument();
  });

  it('estante vazia convida a concluir', async () => {
    setup('/hall-da-fama', {});
    expect(await screen.findByText('A estante ainda está vazia')).toBeInTheDocument();
  });
});

describe('Início: últimos zerados', () => {
  it('mostra a prévia com link para o Hall da Fama', async () => {
    setup('/');
    const section = await screen.findByRole('region', { name: 'Últimos zerados' });
    expect(await within(section).findByRole('article', { name: 'Green Hell' })).toBeVisible();
    expect(within(section).getAllByRole('article')).toHaveLength(3);
    expect(within(section).getByText('Zerado 2×')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Ver Hall da Fama' })).toHaveAttribute(
      'href',
      '/hall-da-fama',
    );
  });

  it('rejogar e concluir de novo vira "Zerado 2×"', async () => {
    const { user } = setup('/biblioteca/jogo/ug-gh?aba=conclusoes');
    await user.click(await screen.findByRole('button', { name: 'Registrar conclusão' }));
    const dialog = await screen.findByRole('dialog', { name: 'Registrar conclusão' });
    await user.click(within(dialog).getByRole('button', { name: 'Registrar conclusão' }));
    expect(await screen.findByText('2ª — replay')).toBeInTheDocument();

    await user.click(screen.getByRole('link', { name: 'Hall da Fama' }));
    const card = await screen.findByRole('article', { name: 'Green Hell' });
    expect(await within(card).findByText('Zerado 2×')).toBeInTheDocument();
  });
});
