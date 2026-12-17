import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';

import { createFakeAuth, createFakeDependencies, SESSION_A } from '../features/testing/fake-auth';
import { createFakeData } from '../features/testing/fake-data';
import {
  createFakeIntegrations,
  integrationAccount,
  reviewEntry,
} from '../features/testing/fake-integrations';
import { createFakeLibrary, libraryItem } from '../features/testing/fake-library';
import { renderApp } from './test-utils';

function setup(path: string, integrationsOptions: Parameters<typeof createFakeIntegrations>[0]) {
  const { auth } = createFakeAuth(SESSION_A);
  const library = createFakeLibrary([], [libraryItem({ userGameId: 'ug1', title: 'Hades' })]);
  const { data } = createFakeData();
  const integrations = createFakeIntegrations(integrationsOptions);
  return renderApp(
    path,
    createFakeDependencies(
      auth,
      {},
      { library: library.library, data, integrations: integrations.integrations },
    ),
  );
}

describe('importação guiada (13E)', () => {
  it('a página "Como importar sua biblioteca" explica cada fonte e mostra as capturas', async () => {
    setup('/ajuda/importar', {});
    expect(
      await screen.findByRole('heading', { level: 1, name: 'Como importar sua biblioteca' }),
    ).toBeInTheDocument();
    for (const name of [/Steam/, /Playnite/, /Planilha de jogos zerados/, /Jogos de fora/]) {
      expect(screen.getByRole('heading', { level: 2, name })).toBeInTheDocument();
    }
    expect(screen.getAllByRole('img').length).toBeGreaterThanOrEqual(2);
    expect(screen.getByText(/Interactive SDK PowerShell/)).toBeInTheDocument();
  });

  it('a Biblioteca avisa quantos jogos esperam revisão e leva à revisão', async () => {
    setup('/biblioteca', {
      accounts: [integrationAccount({ id: 'acc-steam', source: 'STEAM', displayName: 'Steam' })],
      entries: [
        reviewEntry({ id: 'e1', title: 'Hades', store: 'steam' }),
        reviewEntry({ id: 'e2', title: 'Celeste', store: 'steam' }),
      ],
    });
    const note = await screen.findByRole('note');
    expect(note).toHaveTextContent('2 jogos esperando sua revisão');
    expect(screen.getByRole('link', { name: 'Revisar agora' })).toHaveAttribute(
      'href',
      '/configuracoes/importar',
    );
  });

  it('sem nada esperando, a Biblioteca não mostra o aviso', async () => {
    setup('/biblioteca', {});
    await screen.findByRole('article', { name: 'Hades' });
    expect(screen.queryByRole('note')).not.toBeInTheDocument();
  });

  it('o "?" abre e fecha a explicação', async () => {
    setup('/configuracoes/importar', {});
    const user = userEvent.setup();
    const help = await screen.findByRole('button', { name: 'Ajuda: o que cada passo faz' });
    expect(help).toHaveAttribute('aria-expanded', 'false');
    await user.click(help);
    expect(help).toHaveAttribute('aria-expanded', 'true');
    expect(screen.getByText(/Nada entra sem a sua confirmação/)).toBeInTheDocument();
    await user.click(help);
    expect(screen.queryByText(/Nada entra sem a sua confirmação/)).not.toBeInTheDocument();
  });
});
