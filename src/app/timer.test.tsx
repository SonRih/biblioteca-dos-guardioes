import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';

import { elapsedSeconds, formatClock } from '../domain/journey/active-session';
import type { ActiveSession } from '../domain/journey/active-session';
import type { LibraryItem } from '../domain/library/library';
import { createFakeAuth, createFakeDependencies, SESSION_A } from '../features/testing/fake-auth';
import { createFakeGame } from '../features/testing/fake-game';
import { createFakeJourney } from '../features/testing/fake-journey';
import { createFakeLibrary, libraryItem } from '../features/testing/fake-library';
import { activeSession, createFakeTimer } from '../features/testing/fake-timer';
import { renderApp } from './test-utils';

const ALAN = libraryItem({
  userGameId: 'ug-alan',
  title: 'Alan Wake',
  status: 'BACKLOG',
  playtimeSeconds: 37 * 3600,
});
const DIV2 = libraryItem({ userGameId: 'ug-div2', title: 'The Division 2', status: 'PLAYING' });

function setup(
  path: string,
  session: ActiveSession | null = null,
  items: LibraryItem[] = [ALAN, DIV2],
) {
  const { auth } = createFakeAuth(SESSION_A);
  const library = createFakeLibrary([], items);
  const { timer } = createFakeTimer(session);
  const view = renderApp(
    path,
    createFakeDependencies(
      auth,
      {},
      {
        library: library.library,
        timer,
        game: createFakeGame().game,
        journey: createFakeJourney({}).journey,
      },
    ),
  );
  return { ...view, timer, library, user: userEvent.setup() };
}

describe('cronômetro (domínio)', () => {
  it('relógio a partir de started_at, corrigido pela diferença entre os relógios', () => {
    const session = activeSession({ startedAt: '2026-10-22T10:00:00Z', clockOffsetMs: 5000 });
    // Relógio local 5 s atrasado em relação ao servidor.
    expect(elapsedSeconds(session, Date.parse('2026-10-22T11:11:55Z'))).toBe(4320);
    expect(elapsedSeconds(session, Date.parse('2026-10-22T09:00:00Z'))).toBe(0);
    expect(formatClock(4325)).toBe('1:12:05');
    expect(formatClock(65)).toBe('01:05');
  });
});

describe('cronômetro (Fase 8.5A)', () => {
  it('Início: cartão "Sessão atual" com tempo, sessão nº e total; encerrar registra', async () => {
    const { timer, user } = setup('/', activeSession());
    const card = await screen.findByRole('region', { name: 'Sessão atual' });
    expect(within(card).getByRole('link', { name: 'Alan Wake' })).toBeVisible();
    expect(within(card).getByText(/^1:12:0\d$/)).toBeVisible();
    expect(card).toHaveTextContent('Sessão nº 3 · 37 h no jogo');
    // No Início, o cartão já mostra: sem widget flutuante.
    expect(screen.queryByRole('complementary', { name: 'Sessão em andamento' })).toBeNull();

    await user.click(within(card).getByRole('button', { name: 'Encerrar sessão de Alan Wake' }));
    await waitFor(() => {
      expect(timer.stop).toHaveBeenCalledWith('sessao-1', undefined);
    });
    expect(await screen.findByText('Sessão de Alan Wake registrada: 1 h 12 min')).toBeVisible();
    expect(screen.getByRole('button', { name: 'Ver no histórico' })).toBeVisible();
    await waitFor(() => {
      expect(screen.queryByRole('region', { name: 'Sessão atual' })).toBeNull();
    });
  });

  it('widget flutuante nas outras telas, com o tempo e encerrar', async () => {
    setup('/biblioteca', activeSession());
    const widget = await screen.findByRole('complementary', { name: 'Sessão em andamento' });
    expect(within(widget).getByText('Alan Wake')).toBeVisible();
    expect(
      within(widget).getByRole('button', { name: 'Encerrar sessão de Alan Wake' }),
    ).toBeVisible();
  });

  it('iniciar num jogo fora de "Jogando" só sugere marcar (o status não muda sozinho)', async () => {
    const { timer, library, user } = setup('/biblioteca');
    const card = await screen.findByRole('article', { name: 'Alan Wake' });
    await user.click(within(card).getByRole('button', { name: 'Iniciar sessão de Alan Wake' }));
    await waitFor(() => {
      expect(timer.start).toHaveBeenCalledWith(expect.any(String), 'ug-alan', null);
    });
    expect(await screen.findByText('Sessão de Alan Wake iniciada.')).toBeVisible();
    expect(screen.getByText('O status continua o mesmo. Marcar como Jogando?')).toBeVisible();
    expect(library.library.setStatus).not.toHaveBeenCalled();

    await user.click(screen.getByRole('button', { name: 'Marcar como Jogando' }));
    await waitFor(() => {
      expect(library.library.setStatus).toHaveBeenCalledWith(
        'ug-alan',
        expect.any(String),
        'PLAYING',
        null,
        undefined,
      );
    });
  });

  it('já em "Jogando": inicia sem sugerir mudança', async () => {
    const { user } = setup('/biblioteca');
    const card = await screen.findByRole('article', { name: 'The Division 2' });
    await user.click(
      within(card).getByRole('button', { name: 'Iniciar sessão de The Division 2' }),
    );
    expect(await screen.findByText('Sessão de The Division 2 iniciada.')).toBeVisible();
    expect(screen.queryByText(/Marcar como Jogando/)).toBeNull();
  });

  it('com outra sessão rodando: oferece encerrar a atual ou trocar o jogo', async () => {
    const { timer, user } = setup('/biblioteca', activeSession());
    const card = await screen.findByRole('article', { name: 'The Division 2' });
    await user.click(
      within(card).getByRole('button', { name: 'Iniciar sessão de The Division 2' }),
    );
    const dialog = await screen.findByRole('dialog', { name: 'Já há uma sessão em andamento' });
    expect(
      within(dialog).getByRole('button', { name: 'Encerrar Alan Wake e começar The Division 2' }),
    ).toBeVisible();
    await user.click(within(dialog).getByRole('button', { name: /Trocar o jogo da sessão atual/ }));
    await waitFor(() => {
      expect(timer.switchGame).toHaveBeenCalledWith('ug-div2');
    });
    expect(await screen.findByText('A sessão agora é de The Division 2.')).toBeVisible();
  });

  it('mais de 12 h: pede confirmação ou a duração real antes de gravar', async () => {
    const long = activeSession({ startedAt: new Date(Date.now() - 14 * 3600_000).toISOString() });
    const { timer, user } = setup('/', long);
    const card = await screen.findByRole('region', { name: 'Sessão atual' });
    await user.click(within(card).getByRole('button', { name: 'Encerrar sessão de Alan Wake' }));
    const dialog = await screen.findByRole('dialog', { name: 'Esqueceu o cronômetro ligado?' });
    const hours = within(dialog).getByRole('textbox', { name: 'Horas' });
    expect(hours).toHaveValue('14');
    await user.clear(hours);
    await user.type(hours, '2');
    await user.clear(within(dialog).getByRole('textbox', { name: 'Minutos' }));
    await user.click(within(dialog).getByRole('button', { name: 'Registrar' }));
    await waitFor(() => {
      expect(timer.stop).toHaveBeenLastCalledWith('sessao-1', {
        confirmLong: true,
        durationSeconds: 7200,
      });
    });
    expect(await screen.findByText('Sessão de Alan Wake registrada: 2 h')).toBeVisible();
  });

  it('sem sessão: Início sem cartão e a página do jogo oferece iniciar', async () => {
    setup('/biblioteca/jogo/ug-alan');
    expect(
      await screen.findByRole('button', { name: 'Iniciar sessão de Alan Wake' }),
    ).toBeVisible();
    expect(screen.queryByRole('complementary', { name: 'Sessão em andamento' })).toBeNull();
  });
});
