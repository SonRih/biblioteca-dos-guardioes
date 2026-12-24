import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';

import { createFakeAuth, createFakeDependencies, SESSION_A } from '../features/testing/fake-auth';
import {
  createFakeIntegrations,
  integrationAccount,
  reviewEntry,
} from '../features/testing/fake-integrations';
import { createFakeCatalog } from '../features/testing/fake-catalog';
import { renderApp } from './test-utils';

function setup(
  options: Parameters<typeof createFakeIntegrations>[0],
  steamHealth: 'available' | 'unconfigured' | 'unstable' = 'available',
) {
  const { auth } = createFakeAuth({ ...SESSION_A });
  const fake = createFakeIntegrations(options);
  const catalog = createFakeCatalog([], {
    health: [
      { source: 'IGDB', status: 'available' },
      { source: 'STEAM', status: steamHealth },
    ],
  });
  const view = renderApp(
    '/configuracoes/importar',
    createFakeDependencies(auth, {}, { integrations: fake.integrations, catalog: catalog.catalog }),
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

  describe('Steam', () => {
    it('conecta pelo perfil, lê a biblioteca e manda para a revisão', async () => {
      const { fake } = setup({});
      const user = userEvent.setup();
      await user.click(await screen.findByRole('button', { name: /^Steam/ }));
      await user.type(
        await screen.findByLabelText(/SteamID64, link do perfil/),
        'https://steamcommunity.com/id/guardiao-fake',
      );
      await user.click(screen.getByRole('button', { name: 'Conectar e ler a biblioteca' }));
      expect(fake.integrations.steamConnect).toHaveBeenCalledWith(
        'https://steamcommunity.com/id/guardiao-fake',
      );
      expect(await screen.findByText(/3 jogos lidos da Steam/)).toBeInTheDocument();
      expect(await screen.findByRole('button', { name: 'Sincronizar agora' })).toBeInTheDocument();
    });

    it('perfil privado: explica como deixar os detalhes de jogos públicos', async () => {
      setup({ steamOutcome: { status: 'error', code: 'profile_private' } });
      const user = userEvent.setup();
      await user.click(await screen.findByRole('button', { name: /^Steam/ }));
      await user.type(await screen.findByLabelText(/SteamID64, link do perfil/), 'guardiao-fake');
      await user.click(screen.getByRole('button', { name: 'Conectar e ler a biblioteca' }));
      expect(await screen.findByRole('alert')).toHaveTextContent('Detalhes de jogos');
      expect(screen.getByRole('alert')).toHaveTextContent('Público');
    });

    it('conta com erro mostra o motivo e "Sincronizar agora"', async () => {
      const { fake } = setup({
        accounts: [
          integrationAccount({
            id: 'acc-steam',
            source: 'STEAM',
            displayName: 'Steam',
            externalAccountId: '76561198000000001',
            status: 'ERROR',
            lastErrorCode: 'unavailable',
          }),
        ],
      });
      const user = userEvent.setup();
      expect(await screen.findByRole('alert')).toHaveTextContent('A Steam não respondeu');
      await user.click(screen.getByRole('button', { name: 'Sincronizar agora' }));
      expect(fake.integrations.steamSync).toHaveBeenCalled();
    });

    it('sem credencial neste ambiente: avisa e não deixa conectar', async () => {
      setup({}, 'unconfigured');
      await userEvent.setup().click(await screen.findByRole('button', { name: /^Steam/ }));
      expect((await screen.findAllByText(/ainda não está configurada/)).length).toBeGreaterThan(0);
      expect(screen.getByRole('button', { name: 'Conectar e ler a biblioteca' })).toBeDisabled();
    });
  });

  describe('assistente (13E)', () => {
    it('sem fontes, mostra os 5 passos e a escolha da fonte, com o guia e "jogos de fora"', async () => {
      setup({});
      const steps = await screen.findByRole('list', { name: 'Passos da importação' });
      expect(within(steps).getAllByRole('listitem')).toHaveLength(5);
      expect(within(steps).getByText('Escolher a fonte').closest('li')).toHaveAttribute(
        'aria-current',
        'step',
      );
      expect(await screen.findByRole('button', { name: /^Playnite/ })).toBeInTheDocument();
      expect(screen.getByRole('button', { name: /^Planilha/ })).toBeInTheDocument();
      expect(screen.getByRole('link', { name: /Jogos de fora/ })).toHaveAttribute(
        'href',
        '/biblioteca/adicionar',
      );
      expect(screen.getByRole('link', { name: 'Como importar sua biblioteca' })).toHaveAttribute(
        'href',
        '/ajuda/importar',
      );
    });

    it('"Mostrar todas as opções" abre o modo detalhado', async () => {
      setup({});
      const user = userEvent.setup();
      await user.click(
        await screen.findByRole('button', { name: 'Mostrar todas as opções de uma vez' }),
      );
      expect(await screen.findByLabelText(/SteamID64, link do perfil/)).toBeInTheDocument();
      expect(screen.getByLabelText('Arquivo do Playnite')).toBeInTheDocument();
    });

    it('com jogos esperando, o passo é "Revisar o que precisa" e o modo detalhado aparece', async () => {
      setup({
        accounts: [integrationAccount({ id: 'acc-steam', source: 'STEAM', displayName: 'Steam' })],
        entries: ENTRIES.slice(0, 2),
      });
      const steps = await screen.findByRole('list', { name: 'Passos da importação' });
      await screen.findByRole('button', { name: 'Sincronizar agora' });
      await waitFor(() => {
        expect(within(steps).getByText('Revisar o que precisa').closest('li')).toHaveAttribute(
          'aria-current',
          'step',
        );
      });
    });

    it('central: conectada separada das disponíveis; o formulário só abre quando pedido', async () => {
      setup({
        accounts: [integrationAccount({ id: 'acc-steam', source: 'STEAM', displayName: 'Steam' })],
        entries: ENTRIES.slice(0, 2),
      });
      const user = userEvent.setup();
      const connected = await screen.findByRole('region', { name: 'Conectadas' });
      expect(await within(connected).findByText('esperam você')).toBeInTheDocument();
      const available = screen.getByRole('region', { name: 'Disponíveis' });
      expect(screen.queryByLabelText('Arquivo do Playnite')).not.toBeInTheDocument();
      await user.click(within(available).getByRole('button', { name: 'Enviar arquivo' }));
      expect(screen.getByLabelText('Arquivo do Playnite')).toBeInTheDocument();
      await user.click(screen.getByRole('button', { name: /Importar os 1/ }));
      expect(await screen.findByText('Histórico de importações (1)')).toBeInTheDocument();
    });

    it('Playnite: copia o script com um clique', async () => {
      setup({});
      const user = userEvent.setup();
      await user.click(await screen.findByRole('button', { name: /^Playnite/ }));
      await user.click(screen.getByText('Como gerar o arquivo no Playnite'));
      await user.click(screen.getByRole('button', { name: 'Copiar script' }));
      expect(await screen.findByText('Copiado. Agora cole no Playnite.')).toBeVisible();
      expect(await navigator.clipboard.readText()).toContain('$PlayniteApi.Database.Games');
    });
  });
});
