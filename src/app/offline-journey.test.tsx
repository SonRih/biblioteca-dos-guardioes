import { act, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';

import type { OutboxItem } from '../domain/sync/types';
import { createFakeAuth, createFakeDependencies, SESSION_A } from '../features/testing/fake-auth';
import { createFakeGame } from '../features/testing/fake-game';
import { createFakeJourney } from '../features/testing/fake-journey';
import { createFakeLibrary, libraryItem } from '../features/testing/fake-library';
import { createFakeSync } from '../features/testing/fake-sync';
import { activeSession, createFakeTimer } from '../features/testing/fake-timer';
import { renderApp } from './test-utils';

const ALAN = libraryItem({ userGameId: 'ug-alan', title: 'Alan Wake', status: 'PLAYING' });

const CONFLICT: OutboxItem = {
  id: 7,
  op: 'library.setStatus',
  label: 'Mudar o status para Abandonado',
  state: 'CONFLICT',
  attempts: 0,
  error: null,
  createdAt: '2026-12-15T12:00:00Z',
  nextAttemptAt: null,
  conflict: {
    rowVersion: 9,
    fields: [{ field: 'status', base: 'PLAYING', mine: 'DROPPED', server: 'COMPLETED' }],
  },
  userGameId: 'ug-alan',
};

function setup(
  path: string,
  items: OutboxItem[] = [],
  session = null as ReturnType<typeof activeSession> | null,
) {
  const { auth } = createFakeAuth(SESSION_A);
  const fake = createFakeSync({}, items);
  const library = createFakeLibrary([], [ALAN]);
  const view = renderApp(
    path,
    createFakeDependencies(
      auth,
      {},
      {
        sync: fake.sync,
        library: library.library,
        timer: createFakeTimer(session).timer,
        game: createFakeGame().game,
        journey: createFakeJourney({}).journey,
      },
    ),
  );
  return { ...view, fake, user: userEvent.setup() };
}

describe('jornada offline (Fase 10B)', () => {
  it('conflito de status: mostra as duas versões e o usuário escolhe', async () => {
    const { fake, user } = setup('/biblioteca/jogo/ug-alan', [CONFLICT]);
    const notice = await screen.findByRole('region', { name: 'Este jogo mudou em outro aparelho' });
    expect(within(notice).getByText('Status · neste aparelho')).toBeVisible();
    expect(notice).toHaveTextContent('Abandonado');
    expect(notice).toHaveTextContent('Concluído');

    await user.click(within(notice).getByRole('button', { name: 'Manter a minha' }));
    expect(fake.sync.resolveConflict).toHaveBeenCalledWith(7, 'MINE');
    await user.click(within(notice).getByRole('button', { name: 'Usar a do servidor' }));
    expect(fake.sync.resolveConflict).toHaveBeenCalledWith(7, 'SERVER');
  });

  it('sem conflito, nenhum aviso aparece', async () => {
    setup('/biblioteca/jogo/ug-alan');
    await screen.findByRole('heading', { level: 1, name: 'Alan Wake' });
    expect(screen.queryByRole('region', { name: 'Este jogo mudou em outro aparelho' })).toBeNull();
  });

  it('cronômetro só online: offline "Iniciar sessão" fica desabilitado e explica', async () => {
    const { fake } = setup('/biblioteca/jogo/ug-alan');
    await screen.findByRole('heading', { level: 1, name: 'Alan Wake' });
    expect(screen.getByRole('button', { name: 'Iniciar sessão de Alan Wake' })).toBeEnabled();

    act(() => {
      fake.set({ online: false });
    });
    expect(screen.getByRole('button', { name: 'Iniciar sessão de Alan Wake' })).toBeDisabled();
    expect(screen.getByText('Sem conexão — registre a sessão manualmente.')).toBeVisible();
    // O registro manual continua disponível.
    expect(screen.getByRole('button', { name: 'Registrar sessão' })).toBeEnabled();
  });
});
