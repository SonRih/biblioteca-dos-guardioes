import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';

import { createFakeAuth, createFakeDependencies, SESSION_A } from '../features/testing/fake-auth';
import { createFakeCatalog } from '../features/testing/fake-catalog';
import { createFakeIntegrations, integrationAccount } from '../features/testing/fake-integrations';
import { renderApp } from './test-utils';

const CSV = [
  'Jogo;Data;Plataforma;Modo;Nota;TMZ;Tipo;Com quem;Observação',
  'Alan Wake;01/05/2024;Steam;Solo;8,5;6h20;100%;Leo e Rafa;Muito bom',
  'Green Hell;2023;Steam;Solo;7,5;30h;;;',
  'Minecraft;2022;PC;Solo;9;1:30;Extras;;',
].join('\n');

function setup(options: Parameters<typeof createFakeIntegrations>[0]) {
  const { auth } = createFakeAuth({ ...SESSION_A });
  const fake = createFakeIntegrations(options);
  const catalog = createFakeCatalog([], {
    health: [
      { source: 'IGDB', status: 'available' },
      { source: 'STEAM', status: 'available' },
    ],
  });
  renderApp(
    '/configuracoes/importar',
    createFakeDependencies(auth, {}, { integrations: fake.integrations, catalog: catalog.catalog }),
  );
  return { fake, user: userEvent.setup() };
}

async function readPreview(user: ReturnType<typeof userEvent.setup>) {
  await user.click(
    await screen.findByLabelText('Ou cole a planilha aqui (com a linha de cabeçalho)'),
  );
  await user.paste(CSV);
  await user.click(screen.getByRole('button', { name: 'Ler o texto colado' }));
  await user.click(await screen.findByRole('button', { name: 'Ver a prévia' }));
  return screen.findByRole('list', { name: 'Prévia das conclusões' });
}

const OPTIONS = {
  accounts: [integrationAccount()],
  entries: [],
  completionStatus: {
    'Alan Wake': 'COMPLETABLE' as const,
    'Green Hell': 'FOUND' as const,
    Minecraft: 'NOT_FOUND' as const,
  },
  completionExtras: {
    'Alan Wake': {
      inLibrary: true,
      gameStatus: 'BACKLOG',
      statusPending: true,
      fills: ['duration', 'kind', 'partners'] as ('duration' | 'kind' | 'partners')[],
      gameRatingWillSet: true,
    },
    'Green Hell': { inLibrary: true, gameStatus: 'DROPPED', statusPending: true },
  },
};

describe('Planilha de zerados completa (Fase 14.1A)', () => {
  it('explica as colunas e oferece a planilha de exemplo', async () => {
    setup(OPTIONS);
    expect(await screen.findByText('Quais colunas a planilha pode ter?')).toBeVisible();
    expect(screen.getByRole('button', { name: 'Baixar planilha de exemplo' })).toBeInTheDocument();
  });

  it('a prévia mostra o que vai acontecer em cada linha', async () => {
    const { user } = setup(OPTIONS);
    const list = await readPreview(user);
    const alan = within(list).getByText('Alan Wake').closest('li') as HTMLElement;
    expect(alan).toHaveTextContent('Já registrada — completar dados');
    expect(alan).toHaveTextContent('nota 8,5');
    expect(alan).toHaveTextContent('tempo 6 h 20 min');
    expect(alan).toHaveTextContent('100%');
    expect(alan).toHaveTextContent('com Leo, Rafa');
    expect(alan).toHaveTextContent('Vai completar só o que está vazio: tempo, tipo, parceiros');
    expect(alan).toHaveTextContent('também vai para "Sua avaliação"');
    expect(within(alan).getByRole('checkbox', { name: /Marcar como Concluído/ })).toBeChecked();
  });

  it('jogo abandonado ou em pausa mostra o aviso e continua marcado por padrão', async () => {
    const { user } = setup(OPTIONS);
    const list = await readPreview(user);
    const green = within(list).getByText('Green Hell').closest('li') as HTMLElement;
    expect(green).toHaveTextContent('Este jogo está como Abandonado');
    expect(within(green).getByRole('checkbox', { name: /Marcar como Concluído/ })).toBeChecked();
  });

  it('cada linha não encontrada tem "Buscar no IGDB" e "Criar como jogo manual" é a última opção', async () => {
    const { fake, user } = setup(OPTIONS);
    const list = await readPreview(user);
    const mine = within(list).getByText('Minecraft').closest('li') as HTMLElement;
    expect(fake.integrations.igdbSuggest).toHaveBeenCalledTimes(1);
    await user.click(within(mine).getByRole('button', { name: 'Buscar Minecraft no IGDB' }));
    await waitFor(() => {
      expect(fake.integrations.igdbSuggest).toHaveBeenCalledTimes(2);
    });
    expect(within(mine).getByRole('checkbox', { name: /Criar como jogo manual/ })).toBeVisible();
  });

  it('envia tempo, tipo, parceiros e a decisão de marcar como Concluído; mostra o resumo', async () => {
    const { fake, user } = setup(OPTIONS);
    const list = await readPreview(user);
    // Green Hell: o dono decide NÃO marcar como Concluído.
    const green = within(list).getByText('Green Hell').closest('li') as HTMLElement;
    await user.click(within(green).getByRole('checkbox', { name: /Marcar como Concluído/ }));
    await user.click(screen.getByRole('button', { name: /Importar \d+ conclusões/ }));
    await waitFor(() => {
      expect(fake.integrations.commitCompletions).toHaveBeenCalled();
    });
    const sent = fake.integrations.commitCompletions.mock.calls[0]?.[0] ?? [];
    expect(sent.find((row) => row.title === 'Alan Wake')).toMatchObject({
      rating: 8.5,
      durationSeconds: 22800,
      kind: 'FULL',
      partners: ['Leo', 'Rafa'],
      markCompleted: true,
    });
    expect(sent.find((row) => row.title === 'Green Hell')).toMatchObject({
      rating: 7.5,
      durationSeconds: 108000,
      markCompleted: false,
    });
    expect(await screen.findByText(/Pronto: \d+ conclus/)).toBeVisible();
  });
  it('com companheiros, sugere co-op online, deixa trocar e mostra quem vira companheiro (14.2A)', async () => {
    const { fake, user } = setup(OPTIONS);
    const list = await readPreview(user);
    expect(screen.getByText(/Vão virar companheiros no Salão dos Heróis: Leo, Rafa/)).toBeVisible();
    const alan = within(list).getByText('Alan Wake').closest('li') as HTMLElement;
    const mode = within(alan).getByRole('combobox', { name: 'Como jogou Alan Wake' });
    expect(mode).toHaveValue('COOP_ONLINE');
    expect(alan).toHaveTextContent('Sugerido: tem companheiros');
    // Sem companheiros, não há o que perguntar.
    const green = within(list).getByText('Green Hell').closest('li') as HTMLElement;
    expect(within(green).queryByRole('combobox', { name: /Como jogou/ })).not.toBeInTheDocument();

    await user.selectOptions(mode, 'COOP_LOCAL');
    await user.click(screen.getByRole('button', { name: /Importar \d+ conclusões/ }));
    await waitFor(() => {
      expect(fake.integrations.commitCompletions).toHaveBeenCalled();
    });
    const sent = fake.integrations.commitCompletions.mock.calls[0]?.[0] ?? [];
    expect(sent.find((row) => row.title === 'Alan Wake')).toMatchObject({ mode: 'COOP_LOCAL' });
    expect(sent.find((row) => row.title === 'Green Hell')).toMatchObject({ mode: 'SOLO' });
  });
});
