import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';

import { createFakeAuth, createFakeDependencies, SESSION_A } from '../features/testing/fake-auth';
import {
  createFakeIntegrations,
  integrationAccount,
  reviewEntry,
} from '../features/testing/fake-integrations';
import { renderApp } from './test-utils';

function setup(options: Parameters<typeof createFakeIntegrations>[0]) {
  const { auth } = createFakeAuth({ ...SESSION_A });
  const fake = createFakeIntegrations(options);
  const view = renderApp(
    '/configuracoes/importar',
    createFakeDependencies(auth, {}, { integrations: fake.integrations }),
  );
  return { ...view, fake };
}

const ENTRIES = [
  reviewEntry({ id: 'e1', title: 'Hades', store: 'steam' }),
  reviewEntry({
    id: 'e2',
    title: 'Celeste',
    store: 'gog',
    matchStatus: 'SUGGESTED',
    playtimeSeconds: 7200,
    game: {
      id: 'g2',
      title: 'Celeste',
      coverUrl: null,
      year: 2018,
      isManual: false,
      inLibrary: false,
    },
  }),
  reviewEntry({ id: 'e3', title: 'Jogo Obscuro', store: 'epic', matchStatus: 'NONE', game: null }),
];

describe('importar e conectar', () => {
  it('mostra o resumo e importa os já ligados com o status escolhido', async () => {
    const { fake } = setup({ accounts: [integrationAccount()], entries: ENTRIES });
    const user = userEvent.setup();

    expect(await screen.findByLabelText('Resumo da importação')).toHaveTextContent(
      '3 jogos · 1 já ligados ao catálogo · 1 sugestões · 1 sem par',
    );
    expect(await screen.findByText('Hades')).toBeInTheDocument();

    await user.selectOptions(
      screen.getByLabelText('Status inicial dos jogos importados'),
      'PLAYING',
    );
    await user.click(screen.getByRole('button', { name: 'Importar os 1 já ligados' }));

    expect(fake.integrations.accept).toHaveBeenCalledWith('acc-1', null, 'PLAYING');
    expect(await screen.findByLabelText('Resumo da importação')).toHaveTextContent('1 importados');
  });

  it('nunca oferece "Concluído" como status inicial', async () => {
    setup({ accounts: [integrationAccount()], entries: ENTRIES });
    const select = await screen.findByLabelText('Status inicial dos jogos importados');
    expect(within(select).queryByRole('option', { name: /conclu/i })).not.toBeInTheDocument();
    expect(within(select).getAllByRole('option')).toHaveLength(4);
  });

  it('sugestões de título+ano esperam a confirmação do dono', async () => {
    const { fake } = setup({ accounts: [integrationAccount()], entries: ENTRIES });
    const user = userEvent.setup();
    await user.click(await screen.findByRole('tab', { name: 'Sugestões' }));
    expect(await screen.findByText(/Parece ser/)).toHaveTextContent('Celeste');
    await user.click(screen.getByRole('button', { name: 'É esse jogo' }));
    expect(fake.integrations.resolveEntry).toHaveBeenCalledWith('e2', 'confirm', undefined);
  });

  it('"Concluído" na fonte vira sugestão que o dono aceita ou dispensa', async () => {
    const { fake } = setup({
      accounts: [integrationAccount()],
      entries: ENTRIES,
      suggestions: [
        { id: 's1', kind: 'MARK_COMPLETED', title: 'Hades', source: 'PLAYNITE', hint: null },
      ],
    });
    const user = userEvent.setup();
    expect(await screen.findByText('Marcar “Hades” como concluído?')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Dispensar' }));
    expect(fake.integrations.resolveSuggestion).toHaveBeenCalledWith('s1', false);
  });

  it('desfaz a última importação e explica o que ficou', async () => {
    const { fake } = setup({ accounts: [integrationAccount()], entries: ENTRIES });
    const user = userEvent.setup();
    await user.click(await screen.findByRole('button', { name: /Importar os 1/ }));
    await user.click(await screen.findByRole('button', { name: 'Desfazer a última importação' }));
    expect(fake.integrations.undoLast).toHaveBeenCalled();
    expect(await screen.findByText(/Desfeito: 1 jogos/)).toBeInTheDocument();
  });
});
