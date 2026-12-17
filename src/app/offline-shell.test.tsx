import { act, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';

import { createFakeAuth, createFakeDependencies, SESSION_A } from '../features/testing/fake-auth';
import { createFakeSync } from '../features/testing/fake-sync';
import { renderApp } from './test-utils';

function setup(initial: Parameters<typeof createFakeSync>[0] = {}) {
  const { auth } = createFakeAuth(SESSION_A);
  const fake = createFakeSync(initial);
  const listeners = new Set<() => void>();
  const appUpdate = {
    ready: false,
    getSnapshot() {
      return this.ready;
    },
    subscribe(listener: () => void) {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
  };
  const apply = vi.fn<() => void>();
  const dependencies = createFakeDependencies(auth, {}, { sync: fake.sync });
  dependencies.appUpdate = {
    getSnapshot: () => appUpdate.ready,
    subscribe: (listener) => appUpdate.subscribe(listener),
    apply,
  };
  renderApp('/', dependencies);
  return {
    auth,
    fake,
    apply,
    announceUpdate: () => {
      appUpdate.ready = true;
      listeners.forEach((listener) => {
        listener();
      });
    },
  };
}

describe('indicador de conexão (Fase 10)', () => {
  it('mostra "Tudo sincronizado", "Sincronizando…" e "Offline · N alterações pendentes"', async () => {
    const { fake } = setup();
    await screen.findByRole('heading', { level: 1, name: 'Início' });
    expect(screen.getAllByText('Tudo sincronizado').length).toBeGreaterThan(0);

    act(() => {
      fake.set({ syncing: true, pending: 2 });
    });
    expect(screen.getAllByText('Sincronizando…').length).toBeGreaterThan(0);

    act(() => {
      fake.set({ online: false, syncing: false, pending: 3 });
    });
    expect(screen.getAllByText('Offline · 3 alterações pendentes').length).toBeGreaterThan(0);

    act(() => {
      fake.set({ online: false, pending: 1 });
    });
    expect(screen.getAllByText('Offline · 1 alteração pendente').length).toBeGreaterThan(0);

    act(() => {
      fake.set({ online: true, pending: 0, conflicts: 1 });
    });
    expect(screen.getAllByText('1 alteração precisa de você').length).toBeGreaterThan(0);
  });
});

describe('sair com a fila offline (Fase 10)', () => {
  it('sem pendências: limpa os dados deste aparelho e sai', async () => {
    const { fake, auth } = setup();
    await screen.findByRole('heading', { level: 1, name: 'Início' });
    await userEvent.setup().click(screen.getByRole('button', { name: 'Sair' }));
    await userEvent
      .setup()
      .click(await screen.findByRole('button', { name: 'Sair deste aparelho' }));
    await waitFor(() => {
      expect(auth.signOut).toHaveBeenCalled();
    });
    expect(fake.sync.clearLocalData).toHaveBeenCalledTimes(1);
    expect(fake.sync.discardAll).not.toHaveBeenCalled();
  });

  it('com pendências: avisa "N alterações ainda não foram enviadas" e só sai se descartar', async () => {
    const { fake, auth } = setup({ pending: 3 });
    const user = userEvent.setup();
    await screen.findByRole('heading', { level: 1, name: 'Início' });
    await user.click(screen.getByRole('button', { name: 'Sair' }));
    await user.click(await screen.findByRole('button', { name: 'Sair deste aparelho' }));

    const dialog = await screen.findByRole('dialog', { name: 'Há alterações não enviadas' });
    expect(dialog).toHaveTextContent('3 alterações ainda não foram enviadas');
    expect(auth.signOut).not.toHaveBeenCalled();

    await user.click(screen.getByRole('button', { name: 'Cancelar' }));
    expect(auth.signOut).not.toHaveBeenCalled();
    expect(fake.sync.clearLocalData).not.toHaveBeenCalled();

    await user.click(screen.getByRole('button', { name: 'Sair' }));

    await user.click(await screen.findByRole('button', { name: 'Sair deste aparelho' }));
    await user.click(await screen.findByRole('button', { name: 'Sair e descartar' }));
    await waitFor(() => {
      expect(auth.signOut).toHaveBeenCalled();
    });
    expect(fake.sync.discardAll).toHaveBeenCalledTimes(1);
    expect(fake.sync.clearLocalData).toHaveBeenCalledTimes(1);
  });

  it('"Enviar agora" sincroniza e, se tudo foi enviado, sai', async () => {
    const { fake, auth } = setup({ pending: 2 });
    fake.sync.syncNow.mockImplementation(() => {
      fake.set({ pending: 0 });
      return Promise.resolve();
    });
    const user = userEvent.setup();
    await screen.findByRole('heading', { level: 1, name: 'Início' });
    await user.click(screen.getByRole('button', { name: 'Sair' }));
    await user.click(await screen.findByRole('button', { name: 'Sair deste aparelho' }));
    await user.click(await screen.findByRole('button', { name: 'Enviar agora' }));
    await waitFor(() => {
      expect(auth.signOut).toHaveBeenCalled();
    });
    expect(fake.sync.syncNow).toHaveBeenCalledTimes(1);
    expect(fake.sync.discardAll).not.toHaveBeenCalled();
  });

  it('offline com pendências: não oferece enviar, só descartar ou cancelar', async () => {
    setup({ pending: 1, online: false });
    const user = userEvent.setup();
    await screen.findByRole('heading', { level: 1, name: 'Início' });
    await user.click(screen.getByRole('button', { name: 'Sair' }));
    await user.click(await screen.findByRole('button', { name: 'Sair deste aparelho' }));
    const dialog = await screen.findByRole('dialog', { name: 'Há alterações não enviadas' });
    expect(dialog).toHaveTextContent('1 alteração ainda não foi enviada');
    expect(screen.queryByRole('button', { name: 'Enviar agora' })).toBeNull();
    expect(screen.getByText(/Sem conexão no momento/)).toBeVisible();
  });
});

describe('nova versão do app (ADR-059)', () => {
  it('avisa e só troca quando o usuário escolhe recarregar', async () => {
    const { apply, announceUpdate } = setup();
    await screen.findByRole('heading', { level: 1, name: 'Início' });
    expect(screen.queryByText('Nova versão disponível.')).toBeNull();
    act(() => {
      announceUpdate();
    });
    expect(screen.getByText('Nova versão disponível.')).toBeVisible();
    expect(apply).not.toHaveBeenCalled();
    await userEvent.setup().click(screen.getByRole('button', { name: 'Recarregar' }));
    expect(apply).toHaveBeenCalledTimes(1);
  });
});
