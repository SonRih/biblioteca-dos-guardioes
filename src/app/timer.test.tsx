import { act, fireEvent, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';

import {
  formatClock,
  playedSeconds,
  resolveStoppedAt,
  runningSegmentSeconds,
} from '../domain/journey/active-session';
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
    const session = activeSession({
      startedAt: '2026-10-22T10:00:00Z',
      resumedAt: '2026-10-22T10:00:00Z',
      clockOffsetMs: 5000,
    });
    // Relógio local 5 s atrasado em relação ao servidor.
    expect(playedSeconds(session, Date.parse('2026-10-22T11:11:55Z'))).toBe(4320);
    expect(playedSeconds(session, Date.parse('2026-10-22T09:00:00Z'))).toBe(0);
    expect(formatClock(4325)).toBe('1:12:05');
    expect(formatClock(65)).toBe('01:05');
  });

  it('pausada, o relógio para; retomada, soma só o trecho atual (ADR-060)', () => {
    const paused = activeSession({
      state: 'PAUSED',
      accumulatedSeconds: 5400,
      resumedAt: '2026-10-22T10:00:00Z',
      pausedAt: '2026-10-22T11:30:00Z',
    });
    expect(playedSeconds(paused, Date.parse('2026-10-22T20:00:00Z'))).toBe(5400);
    const running = activeSession({
      accumulatedSeconds: 5400,
      resumedAt: '2026-10-22T14:00:00Z',
      clockOffsetMs: 0,
    });
    expect(playedSeconds(running, Date.parse('2026-10-22T14:30:00Z'))).toBe(5400 + 1800);
    expect(runningSegmentSeconds(running, Date.parse('2026-10-22T14:30:00Z'))).toBe(1800);
    expect(runningSegmentSeconds(paused, Date.parse('2026-10-22T20:00:00Z'))).toBe(0);
  });

  it('"parei às": o instante mais recente com a hora, dentro do intervalo jogado', () => {
    const now = new Date(2026, 9, 22, 15, 0, 0);
    const resumed = new Date(2026, 9, 22, 11, 0, 0);
    const session = activeSession({ resumedAt: resumed.toISOString(), accumulatedSeconds: 600 });
    const ok = resolveStoppedAt('12:30', session, now.getTime());
    expect(ok).toEqual({
      ok: true,
      iso: new Date(2026, 9, 22, 12, 30, 0).toISOString(),
      playedSeconds: 600 + 90 * 60,
    });
    expect(resolveStoppedAt('10:00', session, now.getTime())).toEqual({
      ok: false,
      reason: 'out_of_range',
    });
    // Depois do "agora" volta para ontem, que fica antes do retomar.
    expect(resolveStoppedAt('16:00', session, now.getTime())).toEqual({
      ok: false,
      reason: 'out_of_range',
    });
    expect(resolveStoppedAt('abc', session, now.getTime())).toEqual({
      ok: false,
      reason: 'format',
    });
    expect(resolveStoppedAt('11:00', { ...session, accumulatedSeconds: 0 }, now.getTime())).toEqual(
      {
        ok: false,
        reason: 'too_short',
      },
    );
    expect(resolveStoppedAt('12:00', { ...session, state: 'PAUSED' }, now.getTime())).toEqual({
      ok: false,
      reason: 'out_of_range',
    });
  });

  it('"parei às" atravessa a meia-noite', () => {
    const now = new Date(2026, 9, 23, 1, 0, 0);
    const session = activeSession({ resumedAt: new Date(2026, 9, 22, 22, 0, 0).toISOString() });
    expect(resolveStoppedAt('23:30', session, now.getTime())).toMatchObject({
      ok: true,
      playedSeconds: 90 * 60,
    });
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
    const ago = new Date(Date.now() - 14 * 3600_000).toISOString();
    const long = activeSession({ startedAt: ago, resumedAt: ago });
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

describe('sessão com pausa (Fase 11B)', () => {
  it('cartão: pausar para o relógio e mostra "Pausada"; retomar volta a correr', async () => {
    const { timer, user } = setup('/', activeSession());
    const card = await screen.findByRole('region', { name: 'Sessão atual' });
    await user.click(within(card).getByRole('button', { name: 'Pausar sessão de Alan Wake' }));
    await waitFor(() => {
      expect(timer.pause).toHaveBeenCalledTimes(1);
    });
    expect(await within(card).findByText('Pausada')).toBeVisible();
    const clock = within(card).getByText(/^1:12:\d\d$/);
    const frozen = clock.textContent;
    await new Promise((resolve) => setTimeout(resolve, 1300));
    expect(within(card).getByText(/^1:12:\d\d$/).textContent).toBe(frozen);

    await user.click(within(card).getByRole('button', { name: 'Retomar sessão de Alan Wake' }));
    await waitFor(() => {
      expect(timer.resume).toHaveBeenCalledTimes(1);
    });
    expect(await within(card).findByRole('button', { name: /^Pausar sessão/ })).toBeVisible();
    expect(within(card).queryByText('Pausada')).toBeNull();
  });

  it('widget flutuante mostra "Pausada" com Retomar e Encerrar', async () => {
    setup(
      '/biblioteca',
      activeSession({
        state: 'PAUSED',
        accumulatedSeconds: 3600,
        pausedAt: new Date().toISOString(),
      }),
    );
    const widget = await screen.findByRole('complementary', { name: 'Sessão em andamento' });
    expect(within(widget).getByText('Pausada')).toBeVisible();
    expect(within(widget).getByText('1:00:00')).toBeVisible();
    expect(
      within(widget).getByRole('button', { name: 'Retomar sessão de Alan Wake' }),
    ).toBeVisible();
    expect(
      within(widget).getByRole('button', { name: 'Encerrar sessão de Alan Wake' }),
    ).toBeVisible();
  });

  it('página do jogo: pausar e encerrar na própria página', async () => {
    const { timer, user } = setup('/biblioteca/jogo/ug-alan', activeSession());
    const pauseButtons = await screen.findAllByRole('button', {
      name: 'Pausar sessão de Alan Wake',
    });
    const [firstPause] = pauseButtons;
    if (!firstPause) {
      throw new Error('sem botão Pausar');
    }
    await user.click(firstPause);
    await waitFor(() => {
      expect(timer.pause).toHaveBeenCalled();
    });
    expect(
      screen.getAllByRole('button', { name: 'Encerrar sessão de Alan Wake' })[0],
    ).toBeVisible();
  });

  it('"Parei às…": envia a hora e registra só o tempo jogado até ali', async () => {
    const resumed = new Date(Date.now() - 5 * 3600_000);
    const { timer, user } = setup(
      '/',
      activeSession({ startedAt: resumed.toISOString(), resumedAt: resumed.toISOString() }),
    );
    const card = await screen.findByRole('region', { name: 'Sessão atual' });
    await user.click(within(card).getByRole('button', { name: 'Parei às…' }));
    const dialog = await screen.findByRole('dialog', { name: 'Parei de jogar às…' });
    const stopped = new Date(Date.now() - 3 * 3600_000);
    const hhmm = `${String(stopped.getHours()).padStart(2, '0')}:${String(stopped.getMinutes()).padStart(2, '0')}`;
    fireEvent.change(within(dialog).getByLabelText('Parei de jogar às'), {
      target: { value: hhmm },
    });
    await user.click(within(dialog).getByRole('button', { name: 'Encerrar e registrar' }));
    await waitFor(() => {
      expect(timer.stop).toHaveBeenCalledTimes(1);
    });
    const options = timer.stop.mock.calls[0]?.[1];
    expect(options?.stoppedAt).toMatch(/^\d{4}-\d\d-\d\dT/);
    expect(
      await screen.findByText(/Sessão de Alan Wake registrada: (2 h|1 h 59 min)/),
    ).toBeVisible();
  });

  it('"Parei às…" fora do intervalo mostra o erro e não encerra', async () => {
    const { timer, user } = setup('/', activeSession());
    const card = await screen.findByRole('region', { name: 'Sessão atual' });
    await user.click(within(card).getByRole('button', { name: 'Parei às…' }));
    const dialog = await screen.findByRole('dialog', { name: 'Parei de jogar às…' });
    // Sessão de 72 min: 5 h atrás nunca está dentro do intervalo.
    const early = new Date(Date.now() - 5 * 3600_000);
    const hhmm = `${String(early.getHours()).padStart(2, '0')}:${String(early.getMinutes()).padStart(2, '0')}`;
    fireEvent.change(within(dialog).getByLabelText('Parei de jogar às'), {
      target: { value: hhmm },
    });
    await user.click(within(dialog).getByRole('button', { name: 'Encerrar e registrar' }));
    expect(await within(dialog).findByRole('alert')).toHaveTextContent(/precisa ficar entre/);
    expect(timer.stop).not.toHaveBeenCalled();
  });

  it('lembrete: sessão correndo há mais de 3 h pergunta "Ainda jogando?" e deixa pausar', async () => {
    const ago = new Date(Date.now() - 4 * 3600_000).toISOString();
    const { timer, user } = setup('/biblioteca', activeSession({ startedAt: ago, resumedAt: ago }));
    const dialog = await screen.findByRole('dialog', { name: 'Ainda jogando Alan Wake?' });
    expect(within(dialog).getByRole('button', { name: 'Ajustar fim' })).toBeVisible();
    expect(
      within(dialog).getByRole('button', { name: 'Encerrar sessão de Alan Wake' }),
    ).toBeVisible();
    await user.click(within(dialog).getByRole('button', { name: 'Pausar' }));
    await waitFor(() => {
      expect(timer.pause).toHaveBeenCalledTimes(1);
    });
    await waitFor(() => {
      expect(screen.queryByRole('dialog', { name: 'Ainda jogando Alan Wake?' })).toBeNull();
    });
  });

  it('lembrete: sem passar do limite, ou pausada, não aparece; o limite é configurável', async () => {
    const recent = new Date(Date.now() - 2 * 3600_000).toISOString();
    const first = setup('/biblioteca', activeSession({ startedAt: recent, resumedAt: recent }));
    await screen.findByRole('complementary', { name: 'Sessão em andamento' });
    expect(screen.queryByRole('dialog', { name: /Ainda jogando/ })).toBeNull();
    first.unmount();

    localStorage.setItem(`bdg.sessionReminderHours.${SESSION_A.userId}`, '1');
    setup('/biblioteca', activeSession({ startedAt: recent, resumedAt: recent }));
    expect(await screen.findByRole('dialog', { name: 'Ainda jogando Alan Wake?' })).toBeVisible();
    localStorage.clear();
  });

  it('lembrete: "Agora não" fecha sem mexer na sessão', async () => {
    const ago = new Date(Date.now() - 4 * 3600_000).toISOString();
    const { timer, user } = setup('/biblioteca', activeSession({ startedAt: ago, resumedAt: ago }));
    const dialog = await screen.findByRole('dialog', { name: 'Ainda jogando Alan Wake?' });
    await user.click(within(dialog).getByRole('button', { name: 'Agora não' }));
    expect(screen.queryByRole('dialog', { name: /Ainda jogando/ })).toBeNull();
    expect(timer.pause).not.toHaveBeenCalled();
    expect(timer.stop).not.toHaveBeenCalled();
  });
});

describe('lembrete configurável (Fase 11B)', () => {
  it('Configurações: escolher o limite grava neste aparelho', async () => {
    const { user } = setup('/configuracoes/preferencias');
    const select = await screen.findByRole('combobox', { name: 'Perguntar depois de' });
    expect(select).toHaveValue('3');
    await user.selectOptions(select, '6');
    expect(localStorage.getItem(`bdg.sessionReminderHours.${SESSION_A.userId}`)).toBe('6');
    localStorage.clear();
  });
});

/** IntersectionObserver controlável: o teste decide quando o cartão entra e sai da vista. */
function mockObserver() {
  const callbacks: ((entries: { isIntersecting: boolean }[]) => void)[] = [];
  class FakeObserver {
    constructor(callback: (entries: { isIntersecting: boolean }[]) => void) {
      callbacks.push(callback);
    }
    observe() {
      return undefined;
    }
    disconnect() {
      return undefined;
    }
  }
  vi.stubGlobal('IntersectionObserver', FakeObserver);
  return (isIntersecting: boolean) => {
    act(() => {
      callbacks.forEach((callback) => {
        callback([{ isIntersecting }]);
      });
    });
  };
}

describe('widget no Início (Fase 11.1A)', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('só aparece no Início quando o cartão "Sessão atual" sai da vista', async () => {
    const setVisible = mockObserver();
    setup('/', activeSession());
    await screen.findByRole('region', { name: 'Sessão atual' });
    setVisible(true);
    expect(screen.queryByRole('complementary', { name: 'Sessão em andamento' })).toBeNull();
    setVisible(false);
    const widget = await screen.findByRole('complementary', { name: 'Sessão em andamento' });
    expect(within(widget).getByRole('button', { name: /^Pausar sessão de/ })).toBeVisible();
    setVisible(true);
    await waitFor(() => {
      expect(screen.queryByRole('complementary', { name: 'Sessão em andamento' })).toBeNull();
    });
  });

  it('pausada também aparece fora da vista', async () => {
    const setVisible = mockObserver();
    setup('/', activeSession({ state: 'PAUSED', accumulatedSeconds: 600 }));
    await screen.findByRole('region', { name: 'Sessão atual' });
    setVisible(false);
    const widget = await screen.findByRole('complementary', { name: 'Sessão em andamento' });
    expect(within(widget).getByText('Pausada')).toBeVisible();
  });
});

describe('Início sem repetição (Fase 11.1A)', () => {
  it('o jogo principal em sessão troca os botões por "Sessão em andamento acima"', async () => {
    const main = libraryItem({
      userGameId: 'ug-alan',
      title: 'Alan Wake',
      status: 'PLAYING',
      featuredSlot: 1,
    });
    setup('/', activeSession(), [main, DIV2]);
    const mission = await screen.findByRole('article', { name: 'Jogo principal: Alan Wake' });
    expect(within(mission).getByText('Sessão em andamento acima')).toBeVisible();
    expect(within(mission).queryByRole('button')).toBeNull();
    // Controles num lugar só: o cartão "Sessão atual".
    expect(screen.getAllByRole('button', { name: 'Encerrar sessão de Alan Wake' })).toHaveLength(1);
  });

  it('em "Continuar jogando", o jogo da sessão ganha só o selo "Em sessão"', async () => {
    const main = libraryItem({
      userGameId: 'ug-main',
      title: 'Hades',
      status: 'PLAYING',
      featuredSlot: 1,
    });
    const alan = libraryItem({ userGameId: 'ug-alan', title: 'Alan Wake', status: 'PLAYING' });
    setup('/', activeSession(), [main, alan]);
    const strip = await screen.findByRole('region', { name: 'Continuar jogando' });
    expect(within(strip).getByText('Em sessão')).toBeVisible();
    expect(within(strip).queryByRole('button', { name: /sessão de Alan Wake/ })).toBeNull();
  });
});
