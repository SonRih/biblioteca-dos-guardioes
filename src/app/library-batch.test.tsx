import { fireEvent, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { createFakeAuth, createFakeDependencies, SESSION_A } from '../features/testing/fake-auth';
import { createFakeLibrary, libraryItem } from '../features/testing/fake-library';
import { renderApp } from './test-utils';

const ITEMS = [
  libraryItem({ userGameId: 'ug-1', title: 'Hades', status: 'PLAYING' }),
  libraryItem({ userGameId: 'ug-2', title: 'Celeste', status: 'BACKLOG' }),
  libraryItem({
    userGameId: 'ug-3',
    title: 'Inside',
    status: 'COMPLETED',
    lastCompletedOn: '2026-11-02',
    rating: 9,
  }),
];

function setup(path = '/biblioteca') {
  const { auth } = createFakeAuth(SESSION_A);
  const { library } = createFakeLibrary([], ITEMS);
  renderApp(path, createFakeDependencies(auth, {}, { library }));
  return { library, user: userEvent.setup() };
}

afterEach(() => {
  vi.useRealTimers();
});

describe('Biblioteca: em andamento e lote (26/12)', () => {
  it('"Jogando agora" abre a estante e some quando há filtro; zerado mostra data e nota', async () => {
    const { user } = setup();
    const playing = within(await screen.findByRole('region', { name: 'Jogando agora' }));
    expect(playing.getByRole('link', { name: 'Hades' })).toBeInTheDocument();
    expect(playing.queryByRole('link', { name: 'Celeste' })).not.toBeInTheDocument();
    const done = within(screen.getByRole('article', { name: 'Inside' }));
    expect(done.getByText(/^Zerado em 2026/)).toHaveTextContent('nota 9');
    await user.click(screen.getByRole('button', { name: /^Na fila/ }));
    expect(screen.queryByRole('region', { name: 'Jogando agora' })).not.toBeInTheDocument();
  });

  it('muda o status dos selecionados e pula quem já está assim', async () => {
    const { user, library } = setup();
    await user.click(await screen.findByRole('button', { name: 'Selecionar jogos' }));
    await user.click(screen.getByRole('checkbox', { name: 'Selecionar Hades' }));
    await user.click(screen.getByRole('checkbox', { name: 'Selecionar Celeste' }));
    await user.click(screen.getByRole('button', { name: 'Mudar status' }));
    const dialog = within(screen.getByRole('dialog', { name: 'Mudar 2 jogos' }));
    expect(dialog.queryByRole('radio', { name: 'Concluído' })).not.toBeInTheDocument();
    await user.click(dialog.getByRole('button', { name: /^Mudar para/ }));
    await waitFor(() => {
      expect(library.setStatus).toHaveBeenCalledTimes(1);
    });
    expect(library.setStatus).toHaveBeenCalledWith('ug-1', expect.any(String), 'BACKLOG', null);
    expect(await screen.findByText('1 jogo mudou.')).toBeInTheDocument();
  });

  it('no toque, segurar a capa começa a seleção por ela', async () => {
    setup();
    const card = await screen.findByRole('article', { name: 'Celeste' });
    vi.useFakeTimers({ shouldAdvanceTime: true });
    fireEvent.pointerDown(card, { pointerType: 'touch', clientX: 5, clientY: 5 });
    vi.advanceTimersByTime(600);
    vi.useRealTimers();
    expect(await screen.findByRole('checkbox', { name: 'Selecionar Celeste' })).toBeChecked();
  });

  it('registro rápido: em andamento primeiro, e as janelas de sempre', async () => {
    const { user } = setup('/registrar');
    const list = within(await screen.findByRole('region', { name: 'Escolher o jogo' }));
    const games = await list.findAllByRole('button');
    expect(games[0]).toHaveTextContent('Hades');
    await user.click(list.getByRole('button', { name: /Hades/ }));
    await user.click(screen.getByRole('button', { name: 'Já joguei' }));
    expect(screen.getByRole('dialog')).toHaveTextContent('Hades');
  });
});
