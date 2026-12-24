import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import type { Journey } from '../domain/journey/types';
import type { LibraryItem } from '../domain/library/library';
import { createFakeAuth, createFakeDependencies, SESSION_A } from '../features/testing/fake-auth';
import { completion, createFakeJourney } from '../features/testing/fake-journey';
import { createFakeLibrary, libraryItem } from '../features/testing/fake-library';
import { completionsFixture, createFakeStats } from '../features/testing/fake-stats';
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
        kind: 'FULL',
      }),
    ],
  },
  'ug-alan': {
    completions: [
      completion({
        id: 'c-a1',
        completedOn: { date: '2012-01-01', precision: 'YEAR' },
        durationSeconds: 12 * 3600,
        participants: [{ id: 'p-1', name: 'Bruno' }],
      }),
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
  const { stats } = createFakeStats();
  stats.completions.mockImplementation((_query, bucket) =>
    Promise.resolve(
      completionsFixture({
        bucket,
        series: [
          {
            start: '2012-01-01',
            total: 1,
            first: 1,
            replays: 0,
            coop: 0,
            duration_seconds: 0,
            with_duration: 0,
          },
          {
            start: '2024-01-01',
            total: 2,
            first: 1,
            replays: 1,
            coop: 1,
            duration_seconds: 0,
            with_duration: 0,
          },
        ],
      }),
    ),
  );
  const view = renderApp(
    path,
    createFakeDependencies(auth, {}, { library: library.library, journey: journey.journey, stats }),
  );
  return { ...view, stats, user: userEvent.setup() };
}

beforeEach(() => {
  localStorage.clear();
});

describe('Zerados', () => {
  it('compacto por padrão: selo de replay, co-op com rótulo e uma linha de detalhes', async () => {
    setup('/zerados');
    const alan = await screen.findByRole('article', { name: 'Alan Wake' });
    expect(within(alan).getByText('Zerado 2×')).toBeInTheDocument();
    expect(within(alan).getByRole('img', { name: 'Co-op online' })).toBeInTheDocument();
    expect(within(alan).getByText('março de 2024')).toBeInTheDocument();
    expect(within(alan).getByText('9/10')).toBeInTheDocument();
    expect(within(alan).queryByRole('img', { name: 'O farol' })).not.toBeInTheDocument();

    const greenHell = screen.getByRole('article', { name: 'Green Hell' });
    expect(within(greenHell).queryByText(/Zerado/)).not.toBeInTheDocument();
    expect(within(greenHell).getByText('30 h')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Compacta' })).toHaveAttribute(
      'aria-pressed',
      'true',
    );
  });

  it('passar o mouse abre, ao lado, o painel com mais informação (14.6F)', async () => {
    vi.stubGlobal('matchMedia', (query: string) => ({
      matches: query.includes('hover'),
      media: query,
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
    }));
    try {
      const { user } = setup('/zerados');
      const alan = await screen.findByRole('article', { name: 'Alan Wake' });
      await user.hover(alan);
      const panel = await screen.findByTestId('game-hover-preview', {}, { timeout: 2000 });
      expect(panel).toHaveTextContent('Zerado 2×');
      expect(await within(panel).findByText('Concluído')).toBeInTheDocument();
      expect(panel).toHaveTextContent('9/10');
      await user.unhover(alan);
      expect(screen.queryByTestId('game-hover-preview')).not.toBeInTheDocument();
    } finally {
      vi.unstubAllGlobals();
    }
  });

  it('a escolha de densidade fica lembrada', async () => {
    const first = setup('/zerados');
    await first.user.click(await screen.findByRole('button', { name: 'Detalhada' }));
    expect(screen.getByRole('button', { name: 'Detalhada' })).toHaveAttribute(
      'aria-pressed',
      'true',
    );
    first.unmount();

    setup('/zerados');
    expect(await screen.findByRole('button', { name: 'Detalhada' })).toHaveAttribute(
      'aria-pressed',
      'true',
    );
    expect(screen.getByRole('article', { name: 'Green Hell' })).toHaveTextContent('Concluído em');
  });

  it('estante por ano, cards informativos e "Sem data" no fim', async () => {
    const { user } = setup('/zerados');
    await user.click(await screen.findByRole('button', { name: 'Detalhada' }));
    expect(await screen.findByRole('heading', { level: 1, name: 'Zerados' })).toBeVisible();
    expect(screen.getByText('3 jogos zerados.')).toBeInTheDocument();
    const years = screen
      .getAllByRole('heading', { level: 2 })
      .filter((heading) => heading.id.startsWith('hall-'))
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
    const { user, router } = setup('/zerados');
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

  it('filtra por tipo e ordena por nota, tempo ou replays, sem agrupar', async () => {
    const { user, router } = setup('/zerados');
    await user.selectOptions(await screen.findByLabelText('Tipo'), 'FULL');
    expect(screen.getAllByRole('article')).toHaveLength(1);
    expect(screen.getByRole('article', { name: 'Green Hell' })).toBeVisible();
    await user.click(screen.getByRole('button', { name: 'Limpar filtros' }));

    await user.selectOptions(screen.getByLabelText('Agrupar'), 'nenhum');
    await user.selectOptions(screen.getByLabelText('Ordenar'), 'tempo');
    expect(router.state.location.search).toBe('?agrupar=nenhum&ordem=tempo');
    const titles = () =>
      screen.getAllByRole('article').map((card) => within(card).getByRole('heading').textContent);
    expect(titles()).toEqual(['Green Hell', 'Alan Wake', 'Batman: Arkham Origins']);
    await user.selectOptions(screen.getByLabelText('Ordenar'), 'nota');
    expect(titles()[0]).toBe('Alan Wake');
    await user.selectOptions(screen.getByLabelText('Ordenar'), 'replays');
    expect(titles()).toEqual(['Alan Wake', 'Green Hell', 'Batman: Arkham Origins']);
  });

  it('estante por ano vem da série anual e filtra o Hall pelo ano escolhido', async () => {
    const { user, router, stats } = setup('/zerados');
    const shelf = await screen.findByRole('region', { name: 'Estante por ano' });
    const y2024 = await within(shelf).findByRole('button', { name: /2024/ });
    // Replays somam nas conclusões; o rótulo não diz 'zerados' para não contar o mesmo jogo duas vezes.
    expect(y2024).toHaveTextContent('2 conclusões');
    expect(y2024).toHaveTextContent('1 replay · 1 em co-op');
    expect(y2024).not.toHaveTextContent('zerados');
    expect(within(shelf).getByRole('button', { name: /2012/ })).toHaveTextContent('1 conclusão');
    expect(stats.completions).toHaveBeenCalledWith(
      expect.objectContaining({ period: null }),
      'year',
    );

    await user.click(within(shelf).getByRole('button', { name: /2012/ }));
    expect(router.state.location.search).toBe('?ano=2012');
    expect(screen.getAllByRole('article')).toHaveLength(1);
    expect(within(shelf).getByRole('button', { name: /2012/ })).toHaveAttribute(
      'aria-pressed',
      'true',
    );
  });

  it('detalhe: linha do tempo com replay, com quem, duração, tipo e captura ligada', async () => {
    const { user } = setup('/zerados');
    const alan = await screen.findByRole('article', { name: 'Alan Wake' });
    await user.click(within(alan).getByRole('link', { name: 'Alan Wake' }));

    expect(await screen.findByRole('heading', { level: 1, name: 'Alan Wake' })).toBeVisible();
    const timeline = await screen.findByRole('list', { name: 'Linha do tempo das conclusões' });
    const first = within(timeline).getByRole('article', { name: '1ª conclusão' });
    expect(within(first).getByText('Bruno')).toBeInTheDocument();
    expect(within(first).getByText('12 h')).toBeInTheDocument();
    expect(within(first).queryByRole('img')).not.toBeInTheDocument();
    const replay = within(timeline).getByRole('article', { name: '2ª — replay' });
    expect(within(replay).getByText('Co-op online')).toBeInTheDocument();
    expect(within(replay).getByRole('img', { name: 'O farol' })).toBeVisible();
    expect(screen.getByRole('link', { name: 'Editar na página do jogo' })).toHaveAttribute(
      'href',
      '/biblioteca/jogo/ug-alan?aba=conclusoes',
    );
  });

  it('detalhe de jogo sem conclusões explica e volta ao Hall', async () => {
    setup('/zerados/ug-div2');
    expect(await screen.findByText('Este jogo não está nos Zerados')).toBeInTheDocument();
  });

  it('estante vazia convida a concluir', async () => {
    setup('/zerados', {});
    expect(await screen.findByText('A estante ainda está vazia')).toBeInTheDocument();
  });
});

describe('Início: últimos zerados', () => {
  it('mostra a prévia com link para o Zerados', async () => {
    setup('/');
    const section = await screen.findByRole('region', { name: 'Últimos zerados' });
    expect(await within(section).findByRole('article', { name: 'Green Hell' })).toBeVisible();
    expect(within(section).getAllByRole('article')).toHaveLength(3);
    expect(within(section).getByText('Zerado 2×')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Ver Zerados' })).toHaveAttribute('href', '/zerados');
  });

  it('rejogar e concluir de novo vira "Zerado 2×"', async () => {
    const { user } = setup('/biblioteca/jogo/ug-gh?aba=conclusoes');
    await user.click(await screen.findByRole('button', { name: 'Registrar conclusão' }));
    const dialog = await screen.findByRole('dialog', { name: 'Registrar conclusão' });
    await user.click(within(dialog).getByRole('button', { name: 'Registrar conclusão' }));
    expect(await screen.findByText('2ª — replay')).toBeInTheDocument();

    await user.click(screen.getByRole('link', { name: 'Zerados' }));
    const card = await screen.findByRole('article', { name: 'Green Hell' });
    expect(await within(card).findByText('Zerado 2×')).toBeInTheDocument();
  });
});
