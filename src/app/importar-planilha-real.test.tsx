import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';

import { createFakeAuth, createFakeDependencies, SESSION_A } from '../features/testing/fake-auth';
import { createFakeCatalog } from '../features/testing/fake-catalog';
import { createFakeIntegrations, integrationAccount } from '../features/testing/fake-integrations';
import { createFakeLibrary } from '../features/testing/fake-library';
import realCsv from '../features/testing/fixtures/zerados-planilha-real-ficticia.csv?raw';
import { renderApp } from './test-utils';

function setup(options: Parameters<typeof createFakeIntegrations>[0] = {}) {
  const { auth } = createFakeAuth({ ...SESSION_A });
  const fake = createFakeIntegrations({
    accounts: [integrationAccount()],
    entries: [],
    ...options,
  });
  const library = createFakeLibrary();
  const catalog = createFakeCatalog([], {
    health: [
      { source: 'IGDB', status: 'available' },
      { source: 'STEAM', status: 'available' },
    ],
  });
  renderApp(
    '/configuracoes/importar',
    createFakeDependencies(
      auth,
      {},
      { integrations: fake.integrations, catalog: catalog.catalog, library: library.library },
    ),
  );
  return { fake, library: library.library, user: userEvent.setup() };
}

async function readPreview(user: ReturnType<typeof userEvent.setup>) {
  await user.click(await screen.findByRole('button', { name: /^Enviar (outra )?planilha$/ }));
  await user.click(
    await screen.findByLabelText('Ou cole a planilha aqui (com a linha de cabeçalho)'),
  );
  await user.paste(realCsv);
  await user.click(screen.getByRole('button', { name: 'Ler o texto colado' }));
  expect(await screen.findByText(/41 linhas lidas/)).toBeVisible();
  await user.click(await screen.findByRole('button', { name: 'Ver a prévia' }));
  return screen.findByRole('list', { name: 'Prévia das conclusões' });
}

describe('Planilha real (Fase 14.3A)', () => {
  it('mapeia as caixas de seleção nos campos certos e nunca em "Com quem"', async () => {
    const { user } = setup();
    await user.click(await screen.findByRole('button', { name: 'Enviar planilha' }));
    await user.click(
      await screen.findByLabelText('Ou cole a planilha aqui (com a linha de cabeçalho)'),
    );
    await user.paste(realCsv);
    await user.click(screen.getByRole('button', { name: 'Ler o texto colado' }));
    expect(await screen.findByLabelText('Foi co-op? (caixa)')).toHaveDisplayValue('co-op (caixas)');
    expect(screen.getByLabelText('Foi 100%? (caixa)')).toHaveDisplayValue('100% (caixas)');
    expect(screen.getByLabelText('Com quem (nomes)')).toHaveDisplayValue('Não tenho');
    expect(screen.getByLabelText('Ano de lançamento (ajuda a achar o jogo)')).toHaveDisplayValue(
      'Lanç.',
    );
    // A coluna de caixas não pode ser escolhida como "Com quem".
    const option = within(screen.getByLabelText('Com quem (nomes)')).getByRole('option', {
      name: 'co-op (caixas)',
    });
    expect(option).toBeDisabled();
  });

  it('a prévia cabe na tela: resumo por situação, repetidas, plataformas novas e nenhum "TRUE"', async () => {
    const { fake, user } = setup();
    const list = await readPreview(user);
    expect(await screen.findByText(/40 prontas · 1 fica de fora/)).toBeVisible();
    expect(screen.queryByRole('list', { name: 'Linhas com problema' })).not.toBeInTheDocument();
    expect(screen.getByRole('list', { name: 'Linhas repetidas' })).toHaveTextContent(
      'Linha 41: igual à linha 7 · Mario Kart DS',
    );
    expect(
      screen.getByRole('checkbox', { name: /Criar a plataforma “GBA” \(2 linhas\)/ }),
    ).toBeChecked();
    expect(screen.getByRole('checkbox', { name: /Criar a plataforma “Arcade”/ })).toBeChecked();
    expect(screen.getByText(/Vão virar companheiros/)).not.toHaveTextContent(/TRUE/);
    expect(screen.getByText(/Vão virar companheiros/)).toHaveTextContent('Caio Fictício');
    const re5 = within(list)
      .getAllByText('Resident Evil 5')
      .map((node) => node.closest('li') as HTMLElement);
    expect(re5).toHaveLength(3);
    expect(re5[1]).toHaveTextContent('(na planilha: Resident Evil 5 🔁)');
    expect(re5[1]).toHaveTextContent('2ª de 3 vezes na planilha');
    // Uma busca no IGDB por jogo: o Resident Evil 5 vai uma vez, com o ano de lançamento.
    const searched = fake.integrations.igdbSuggest.mock.calls.flatMap(([items]) => items);
    expect(searched.filter((item) => item.title === 'Resident Evil 5')).toEqual([
      expect.objectContaining({ year: 2009 }),
    ]);
  });

  it('importa: cria as plataformas novas, manda dificuldade, ano e console; não manda a repetida', async () => {
    const { fake, library, user } = setup();
    await readPreview(user);
    await user.click(screen.getByRole('checkbox', { name: /Criar a plataforma “Arcade”/ }));
    await user.click(screen.getByRole('button', { name: 'Importar 40 conclusões' }));
    await waitFor(() => {
      expect(fake.integrations.commitCompletions).toHaveBeenCalled();
    });
    expect(library.createCustomPlatform).toHaveBeenCalledTimes(1);
    expect(library.createCustomPlatform).toHaveBeenCalledWith(expect.any(String), 'GBA');
    const sent = fake.integrations.commitCompletions.mock.calls.flatMap(([rows]) => rows);
    expect(sent).toHaveLength(40);
    expect(sent.filter((row) => row.title === 'Mario Kart DS')).toHaveLength(1);
    const pokemon = sent.find((row) => row.title === 'Pokémon Emerald');
    expect(pokemon?.platformId).toEqual(expect.any(String));
    const arcade = sent.find((row) => row.title === 'Metal Slug X');
    expect(arcade).toMatchObject({ platform: 'other', platformId: null });
    expect(sent.find((row) => row.title === 'Halo 5: Guardians')).toMatchObject({
      platform: 'xbox-one',
      difficulty: 'Lendário',
      releaseYear: 2009 + 6,
      kind: 'MAIN',
    });
    expect(sent.filter((row) => row.title === 'Resident Evil 5')).toHaveLength(3);
    expect(sent.flatMap((row) => row.partners ?? [])).not.toContain('TRUE');
  });
});
