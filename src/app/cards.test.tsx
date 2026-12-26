import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';

import { createFakeAuth, createFakeDependencies, SESSION_A } from '../features/testing/fake-auth';
import { completion, createFakeJourney } from '../features/testing/fake-journey';
import type { CardState } from '../domain/cards/news';
import { createFakeProgress } from '../features/testing/fake-progress';
import { createFakeLibrary, libraryItem } from '../features/testing/fake-library';
import { renderApp } from './test-utils';

function setup(withGames: boolean, path = '/cartas', cards?: CardState) {
  const { auth } = createFakeAuth(SESSION_A);
  const items = withGames
    ? [
        libraryItem({
          userGameId: 'ug-1',
          title: 'Celeste',
          status: 'COMPLETED',
          completionCount: 1,
        }),
        libraryItem({
          userGameId: 'ug-2',
          title: 'Hades',
          status: 'COMPLETED',
          completionCount: 1,
        }),
        libraryItem({ userGameId: 'ug-3', title: 'Days Gone', status: 'PLAYING' }),
      ]
    : [];
  const { library } = createFakeLibrary([], items);
  const on = (date: string) => ({ date, precision: 'DAY' as const });
  const { journey } = createFakeJourney(
    withGames
      ? {
          'ug-1': { completions: [completion({ id: 'c1', completedOn: on('2025-03-01') })] },
          'ug-2': {
            completions: [completion({ id: 'c2', kind: 'FULL', completedOn: on('2026-03-01') })],
          },
        }
      : {},
    {
      gameInfo: (id) => {
        const item = items.find((game) => game.userGameId === id);
        return item && { title: item.title, coverUrl: null, rating: null };
      },
    },
  );
  const { progress } = createFakeProgress(undefined, [], [], [], undefined, cards);
  const deps = createFakeDependencies(auth, {}, { library, journey, progress });
  const view = renderApp(path, deps);
  return { ...view, progress, user: userEvent.setup() };
}

describe('Minhas cartas (ADR-093)', () => {
  it('uma carta por jogo zerado, com raridade explicada, cartas do ano e próximas', async () => {
    const { user, router } = setup(true);
    const album = await screen.findByRole('list', { name: 'Cartas' });
    expect(within(album).getAllByRole('button')).toHaveLength(2);
    expect(screen.getByRole('region', { name: 'Cartas do ano' })).toHaveTextContent('2026');
    expect(await screen.findByRole('region', { name: 'Próximas cartas' })).toHaveTextContent(
      'Days Gone',
    );

    await user.click(screen.getByRole('button', { name: 'Épicas (1)' }));
    expect(router.state.location.search).toBe('?raridade=EPICA');
    await user.click(within(album).getByRole('button', { name: /Nº 2.*Hades.*Épica/ }));
    const card = screen.getByRole('dialog', { name: 'Hades' });
    // Vira para o verso (ADR-102).
    await user.click(within(card).getByRole('button', { name: 'Ver o verso da carta' }));
    expect(within(card).getByText('Quando')).toBeInTheDocument();
    expect(within(card).getByRole('button', { name: 'Ver a frente da carta' })).toBeInTheDocument();
    expect(within(card).getByText('Moldura nível 1 de 4')).toBeInTheDocument();
    expect(within(card).getByText('Você fez 100%')).toBeInTheDocument();
    expect(within(card).getByRole('link', { name: 'Abrir a página do jogo' })).toHaveAttribute(
      'href',
      '/biblioteca/jogo/ug-2',
    );
  });

  it('sem jogos zerados, diz como a primeira carta aparece', async () => {
    setup(false);
    expect(await screen.findByText('Seu álbum começa no primeiro jogo zerado')).toBeInTheDocument();
  });

  it('envelope: aparece no Início, abre a carta, marca como vista e pode ir para o perfil', async () => {
    localStorage.setItem('bdg.efeitos', JSON.stringify({ motion: false, sound: false }));
    const { user, progress } = setup(true, '/', {
      since: '1999-01-01T00:00:00Z',
      seen: { 'ug-1': '2999-01-01T00:00:00Z' },
      showcase: [],
    });
    await user.click(await screen.findByRole('link', { name: /Você ganhou uma carta.*Hades/ }));
    await user.click(await screen.findByRole('button', { name: 'Abrir o envelope' }));
    expect(progress.markCardsSeen).toHaveBeenCalledWith(['ug-2']);
    expect(screen.getByRole('heading', { name: 'Hades' })).toBeInTheDocument();
    await user.click(await screen.findByRole('button', { name: 'Mostrar no perfil' }));
    expect(progress.setCardShowcase).toHaveBeenCalledWith(['ug-2']);
    expect(await screen.findByRole('button', { name: 'Tirar do perfil' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Ver o álbum' })).toBeInTheDocument();
    localStorage.clear();
  });
});
