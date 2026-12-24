import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';

import type { IgdbSuggestion } from '../domain/integrations/types';
import { createFakeAuth, createFakeDependencies, SESSION_A } from '../features/testing/fake-auth';
import { createFakeCatalog } from '../features/testing/fake-catalog';
import {
  createFakeIntegrations,
  integrationAccount,
  reviewEntry,
} from '../features/testing/fake-integrations';
import { renderApp } from './test-utils';

function setup(options: Parameters<typeof createFakeIntegrations>[0]) {
  const { auth } = createFakeAuth({ ...SESSION_A });
  const fake = createFakeIntegrations(options);
  const catalog = createFakeCatalog([], {
    health: [
      { source: 'IGDB', status: 'available' },
      { source: 'STEAM', status: 'available' },
    ],
  });
  const view = renderApp(
    '/configuracoes/importar',
    createFakeDependencies(auth, {}, { integrations: fake.integrations, catalog: catalog.catalog }),
  );
  return { ...view, fake };
}

const none = (id: string, title: string, year: number | null = 2018) =>
  reviewEntry({
    id,
    title,
    store: 'gog',
    matchStatus: 'NONE',
    releaseYear: year,
    game: null,
  });

const candidate = (id: string, title: string, year: number | null): IgdbSuggestion => ({
  id,
  title,
  year,
  coverUrl: 'https://images.igdb.com/igdb/image/upload/t_cover_big/x.jpg',
});

const ENTRIES = [
  none('a', 'Hades', 2020),
  none('b', 'Celeste', 2018),
  none('c', 'Hollow Knight', 2017),
  none('d', 'Jogo Que Ninguém Conhece', 2019),
];

const LOOKUP = {
  Hades: 'exact' as const,
  Celeste: candidate('1942', 'Celeste', 2018),
  'Hollow Knight': candidate('14593', 'Hollow Knight: Silksong', 2025),
};

describe('importar: procurar no IGDB (Fase 12.1)', () => {
  it('procura os sem par em lotes e o resumo muda de "sem par" para ligados e sugestões', async () => {
    const { fake } = setup({
      accounts: [integrationAccount()],
      entries: ENTRIES,
      igdbLookup: LOOKUP,
    });
    const user = userEvent.setup();

    expect(await screen.findByLabelText('Resumo da importação')).toHaveTextContent(
      '4 jogos · 0 já ligados ao catálogo · 0 sugestões · 4 sem par',
    );
    await user.click(
      await screen.findByRole('button', { name: 'Procurar no IGDB os 4 jogos sem par' }),
    );

    expect(await screen.findByText(/a busca no IGDB terminou/)).toBeInTheDocument();
    expect(fake.integrations.igdbSearchBatch).toHaveBeenCalledTimes(1);
    expect(screen.getByLabelText('Resumo da importação')).toHaveTextContent(
      '4 jogos · 1 já ligados ao catálogo · 2 sugestões · 1 sem par',
    );
  });

  it('em vários lotes, só continua enquanto falta e termina', async () => {
    const many = Array.from({ length: 20 }, (_, index) =>
      none(`m${String(index)}`, `Jogo ${String(index)}`),
    );
    const { fake } = setup({ accounts: [integrationAccount()], entries: many });
    const user = userEvent.setup();
    await user.click(
      await screen.findByRole('button', { name: 'Procurar no IGDB os 20 jogos sem par' }),
    );
    expect(await screen.findByText(/a busca no IGDB terminou/)).toBeInTheDocument();
    expect(fake.integrations.igdbSearchBatch).toHaveBeenCalledTimes(2);
  });

  it('IGDB fora do ar: mensagem calma e nada é perdido', async () => {
    const { fake } = setup({
      accounts: [integrationAccount()],
      entries: ENTRIES,
      igdbLookup: LOOKUP,
      igdbDown: true,
    });
    const user = userEvent.setup();
    await user.click(
      await screen.findByRole('button', { name: 'Procurar no IGDB os 4 jogos sem par' }),
    );
    expect(await screen.findByText(/O IGDB não respondeu agora/)).toBeInTheDocument();
    expect(fake.integrations.igdbSearchBatch).toHaveBeenCalledTimes(1);
    expect(screen.getByLabelText('Resumo da importação')).toHaveTextContent('4 sem par');
  });

  it('sugestões aparecem lado a lado e o dono escolhe "É este" ou "Não é"', async () => {
    const { fake } = setup({
      accounts: [integrationAccount()],
      entries: ENTRIES,
      igdbLookup: LOOKUP,
    });
    const user = userEvent.setup();
    await user.click(
      await screen.findByRole('button', { name: 'Procurar no IGDB os 4 jogos sem par' }),
    );
    await screen.findByText(/a busca no IGDB terminou/);
    await user.click(screen.getByRole('tab', { name: 'Sugestões' }));

    const celeste = await screen.findByRole('group', { name: 'Comparar Celeste com o IGDB' });
    expect(within(celeste).getByText('Na sua biblioteca (GOG)')).toBeInTheDocument();
    expect(within(celeste).getByText('No IGDB')).toBeInTheDocument();
    expect(screen.getByText(/Alta confiança/)).toBeInTheDocument();

    const hollow = screen.getByRole('group', { name: 'Comparar Hollow Knight com o IGDB' });
    expect(within(hollow).getByText('Hollow Knight: Silksong')).toBeInTheDocument();
    expect(within(hollow).getByText('2025')).toBeInTheDocument();

    const hollowRow = hollow.closest('li');
    expect(hollowRow).not.toBeNull();
    await user.click(within(hollowRow as HTMLElement).getByRole('button', { name: 'Não é' }));
    expect(fake.integrations.igdbReject).toHaveBeenCalledWith('c');

    const celesteRow = celeste.closest('li');
    await user.click(within(celesteRow as HTMLElement).getByRole('button', { name: 'É este' }));
    expect(fake.integrations.igdbAcceptEntry).toHaveBeenCalledWith('b');
  });

  it('alta confiança: mostra a contagem antes e aceita só título idêntico e ano igual', async () => {
    const { fake } = setup({
      accounts: [integrationAccount()],
      entries: ENTRIES,
      igdbLookup: LOOKUP,
    });
    const user = userEvent.setup();
    await user.click(
      await screen.findByRole('button', { name: 'Procurar no IGDB os 4 jogos sem par' }),
    );
    await screen.findByText(/a busca no IGDB terminou/);

    await user.click(
      await screen.findByRole('button', { name: 'Aceitar as 1 sugestões de alta confiança' }),
    );
    const confirm = screen.getByRole('group', { name: 'Confirmar alta confiança' });
    expect(confirm).toHaveTextContent(
      'Vou aceitar 1 sugestões em que o título é idêntico e o ano é igual',
    );
    expect(fake.integrations.igdbAcceptHigh).not.toHaveBeenCalled();

    await user.click(within(confirm).getByRole('button', { name: 'Aceitar 1' }));
    await waitFor(() => {
      expect(fake.integrations.igdbAcceptHigh).toHaveBeenCalledTimes(1);
    });
    expect(
      await screen.findByText(/sugestões de alta confiança foram aceitas/),
    ).toBeInTheDocument();
    // Hades (exato) e Celeste (aceita) estão ligados; Hollow Knight segue como sugestão.
    expect(screen.getByLabelText('Resumo da importação')).toHaveTextContent(
      '4 jogos · 2 já ligados ao catálogo · 1 sugestões · 1 sem par',
    );
  });

  it('sem par: dá para buscar à mão no IGDB', async () => {
    setup({ accounts: [integrationAccount()], entries: [none('d', 'Jogo Obscuro')] });
    const user = userEvent.setup();
    await user.click(await screen.findByRole('tab', { name: 'Sem par' }));
    await user.click(await screen.findByRole('button', { name: 'Buscar no IGDB' }));
    expect(await screen.findByLabelText('Buscar no IGDB')).toHaveValue('Jogo Obscuro');
  });

  it('jogos criados à mão: sugere o vínculo lado a lado, sem ligar sozinho', async () => {
    const { fake } = setup({
      accounts: [integrationAccount()],
      entries: [],
      igdbLookup: { 'Torre Antiga': candidate('77', 'Torre Antiga', 2015) },
      manualGames: [{ gameId: 'm1', userGameId: 'u1', title: 'Torre Antiga', year: 2015 }],
    });
    const user = userEvent.setup();
    expect(await screen.findByText(/Você tem 1 jogos cadastrados à mão/)).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Procurar no IGDB' }));
    const group = await screen.findByRole('group', { name: 'Comparar Torre Antiga com o IGDB' });
    expect(within(group).getByText('Jogo criado à mão')).toBeInTheDocument();
    expect(fake.integrations.igdbSuggest).toHaveBeenCalledTimes(1);
  });

  it('planilha de zerados: linha não encontrada ganha a sugestão do IGDB e só entra com a escolha', async () => {
    const { fake } = setup({
      accounts: [integrationAccount()],
      entries: [],
      igdbLookup: { 'Farol de Vidro': candidate('555', 'Farol de Vidro', 2021) },
    });
    const user = userEvent.setup();
    await user.click(await screen.findByRole('button', { name: 'Enviar planilha' }));
    await user.type(
      await screen.findByLabelText('Ou cole a planilha aqui (com a linha de cabeçalho)'),
      'Jogo,Data\nFarol de Vidro,15/03/2023',
    );
    await user.click(screen.getByRole('button', { name: 'Ler o texto colado' }));
    await user.click(await screen.findByRole('button', { name: 'Ver a prévia' }));
    // A prévia já procura no IGDB e deixa a sugestão escolhida; o dono confirma ao importar.
    const pick = await screen.findByLabelText(/É o jogo Farol de Vidro \(2021\) do IGDB/);
    expect(fake.integrations.igdbSuggest).toHaveBeenCalledTimes(1);
    await waitFor(() => {
      expect(pick).toBeChecked();
    });
    await user.click(await screen.findByRole('button', { name: 'Importar 1 conclusões' }));
    await waitFor(() => {
      expect(fake.integrations.commitCompletions).toHaveBeenCalled();
    });
    expect(fake.integrations.commitCompletions.mock.calls[0]?.[0][0]).toMatchObject({
      title: 'Farol de Vidro',
      gameId: 'catalogo-555',
      create: false,
    });
  });
});
