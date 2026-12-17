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

const FAILED: OutboxItem = {
  id: 3,
  op: 'journey.logSession',
  label: 'Registrar uma sessão',
  state: 'FAILED',
  attempts: 8,
  error: 'O servidor não aceitou esta alteração.',
  createdAt: '2026-12-15T12:00:00Z',
  nextAttemptAt: null,
  conflict: null,
  userGameId: 'ug-alan',
};
const WAITING: OutboxItem = {
  ...FAILED,
  id: 4,
  state: 'PENDING',
  error: null,
  label: 'Salvar um momento',
};

describe('experiência offline (Fase 10D)', () => {
  it('Configurações → Sincronização: fila, falha com "tentar de novo"/"descartar" e conflito', async () => {
    const { fake, user } = setup('/configuracoes/sincronizacao', [FAILED, WAITING, CONFLICT]);
    const section = await screen.findByRole('region', { name: 'Sincronização' });
    expect(within(section).getByText('Registrar uma sessão')).toBeVisible();
    expect(within(section).getByText('Salvo neste aparelho — aguardando envio')).toBeVisible();
    expect(within(section).getByText('O servidor não aceitou esta alteração.')).toBeVisible();
    expect(
      within(section).getByRole('region', { name: 'Este jogo mudou em outro aparelho' }),
    ).toBeVisible();

    await user.click(within(section).getByRole('button', { name: 'Tentar de novo' }));
    expect(fake.sync.retry).toHaveBeenCalledWith(3);
    await user.click(within(section).getByRole('button', { name: 'Descartar' }));
    expect(fake.sync.discard).toHaveBeenCalledWith(3);
    await user.click(within(section).getByRole('button', { name: 'Sincronizar agora' }));
    expect(fake.sync.syncNow).toHaveBeenCalled();
    expect(within(section).getByText(/usados de/)).toBeVisible();
  });

  it('"descartar tudo" pede confirmação antes de perder as pendências', async () => {
    const { fake, user } = setup('/configuracoes/sincronizacao', [WAITING]);
    const section = await screen.findByRole('region', { name: 'Sincronização' });
    await user.click(
      await within(section).findByRole('button', { name: 'Descartar tudo o que não foi enviado' }),
    );
    expect(fake.sync.discardAll).not.toHaveBeenCalled();
    const dialog = await screen.findByRole('dialog', { name: 'Descartar o que não foi enviado?' });
    await user.click(within(dialog).getByRole('button', { name: 'Descartar tudo' }));
    expect(fake.sync.discardAll).toHaveBeenCalled();
  });

  it('exportar e excluir a conta exigem conexão e tudo enviado', async () => {
    const { fake, user } = setup('/configuracoes/dados');
    const exportButton = await screen.findByRole('button', { name: 'Exportar meus dados' });
    const deleteButton = screen.getByRole('button', { name: 'Quero excluir minha conta' });
    expect(exportButton).toBeEnabled();
    expect(deleteButton).toBeEnabled();

    act(() => {
      fake.set({ online: false });
    });
    expect(exportButton).toBeDisabled();
    expect(deleteButton).toBeDisabled();
    expect(screen.getAllByText(/é preciso estar com conexão/).length).toBeGreaterThan(0);

    act(() => {
      fake.set({ online: true, pending: 1 }, [WAITING]);
    });
    expect(await screen.findAllByText(/ainda não foi enviada/)).not.toHaveLength(0);
    expect(screen.getByRole('button', { name: 'Exportar meus dados' })).toBeDisabled();
    const [sendNow] = screen.getAllByRole('button', { name: 'Enviar agora' });
    if (!sendNow) throw new Error('botão não encontrado');
    await user.click(sendNow);
    expect(fake.sync.syncNow).toHaveBeenCalled();
  });

  it('sem conexão, gravar avisa que ficou salvo neste aparelho', async () => {
    const { fake } = setup('/');
    await screen.findByRole('heading', { level: 1, name: 'Início' });
    act(() => {
      fake.set({ online: false, pending: 0 });
    });
    act(() => {
      fake.set({ pending: 1 });
    });
    expect(await screen.findByText('Salvo neste aparelho')).toBeVisible();
    expect(screen.getByText('Será enviado quando a conexão voltar.')).toBeVisible();
  });
});
