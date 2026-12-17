import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';

import { createFakeAuth, createFakeDependencies, SESSION_A } from '../features/testing/fake-auth';
import { createFakeData } from '../features/testing/fake-data';
import { createFakeIntegrations } from '../features/testing/fake-integrations';
import { createFakeLibrary, libraryItem } from '../features/testing/fake-library';
import { renderApp } from './test-utils';

function setup(importVisibility: Parameters<typeof createFakeIntegrations>[0] = {}) {
  const { auth } = createFakeAuth(SESSION_A);
  const library = createFakeLibrary(
    [],
    [
      libraryItem({ userGameId: 'ug1', title: 'Hades', visibility: 'PRIVATE' }),
      libraryItem({ userGameId: 'ug2', title: 'Celeste', visibility: 'PRIVATE' }),
      libraryItem({ userGameId: 'ug3', title: 'Dredge', visibility: 'FRIENDS' }),
    ],
  );
  const { data } = createFakeData();
  const integrations = createFakeIntegrations(importVisibility);
  renderApp(
    '/biblioteca',
    createFakeDependencies(
      auth,
      {},
      { library: library.library, data, integrations: integrations.integrations },
    ),
  );
  return { library, integrations, user: userEvent.setup() };
}

describe('visibilidade dos importados (13.1A)', () => {
  it('avisa quantos importados estão mais restritos que o padrão e aplica só com o clique', async () => {
    const { integrations, user } = setup({
      importVisibility: { games: 137, defaultGame: 'FRIENDS', targetGame: 'FRIENDS' },
    });
    const notice = await screen.findByRole('region', {
      name: 'Visibilidade dos jogos importados',
    });
    expect(notice).toHaveTextContent('137 jogos importados estão como Só eu');
    expect(notice).toHaveTextContent('o seu padrão é Amigos');
    expect(integrations.integrations.applyImportVisibilityDefault).not.toHaveBeenCalled();

    await user.click(within(notice).getByRole('button', { name: 'Aplicar o padrão a esses 137' }));
    expect(integrations.integrations.applyImportVisibilityDefault).toHaveBeenCalledOnce();
    await waitFor(() => {
      expect(
        screen.queryByRole('region', { name: 'Visibilidade dos jogos importados' }),
      ).not.toBeInTheDocument();
    });
  });

  it('"Manter como está" some com o aviso e não altera nada', async () => {
    const { integrations, user } = setup({ importVisibility: { games: 3 } });
    await user.click(await screen.findByRole('button', { name: 'Manter como está' }));
    expect(integrations.integrations.dismissImportVisibilityPrompt).toHaveBeenCalledOnce();
    expect(integrations.integrations.applyImportVisibilityDefault).not.toHaveBeenCalled();
    await waitFor(() => {
      expect(
        screen.queryByRole('region', { name: 'Visibilidade dos jogos importados' }),
      ).not.toBeInTheDocument();
    });
  });

  it('sem candidatos ou já decidido, não mostra o aviso', async () => {
    setup({ importVisibility: { games: 0 } });
    await screen.findByRole('article', { name: 'Hades' });
    expect(
      screen.queryByRole('region', { name: 'Visibilidade dos jogos importados' }),
    ).not.toBeInTheDocument();
  });

  it('o teto da biblioteca no perfil é explicado quando limita o resultado', async () => {
    setup({
      importVisibility: {
        games: 5,
        defaultGame: 'PUBLIC',
        targetGame: 'FRIENDS',
        librarySection: 'FRIENDS',
      },
    });
    expect(
      await screen.findByText(/A visibilidade da sua biblioteca no perfil é Amigos e limita/),
    ).toBeInTheDocument();
  });

  it('visibilidade em lote: seleciona, confirma a quantidade e muda só os escolhidos', async () => {
    const { library, user } = setup();
    await user.click(await screen.findByRole('button', { name: 'Selecionar jogos' }));
    await user.click(screen.getByRole('checkbox', { name: 'Selecionar Hades' }));
    await user.click(screen.getByRole('checkbox', { name: 'Selecionar Celeste' }));
    expect(screen.getByText('2 selecionados')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Mudar visibilidade' }));

    const dialog = await screen.findByRole('dialog', { name: 'Mudar a visibilidade' });
    expect(dialog).toHaveTextContent('Isto muda 2 jogos de uma vez');
    await user.click(within(dialog).getByRole('radio', { name: /Amigos/ }));
    await user.click(within(dialog).getByRole('button', { name: 'Mudar 2 jogos para Amigos' }));

    expect(library.library.setGamesVisibility).toHaveBeenCalledWith(
      expect.arrayContaining(['ug1', 'ug2']),
      'FRIENDS',
    );
    const [ids] = library.library.setGamesVisibility.mock.calls[0] ?? [[]];
    expect(ids).toHaveLength(2);
    await waitFor(() => {
      expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    });
  });

  it('"Selecionar todos do filtro" usa a quantidade exata do filtro', async () => {
    const { user } = setup();
    await user.click(await screen.findByRole('button', { name: 'Selecionar jogos' }));
    await user.click(screen.getByRole('button', { name: 'Selecionar todos os 3 do filtro' }));
    expect(screen.getByText('3 selecionados')).toBeInTheDocument();
  });
});
