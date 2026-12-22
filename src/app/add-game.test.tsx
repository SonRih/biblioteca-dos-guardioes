import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';

import { CatalogFailure, type ExternalResult } from '../domain/catalog/types';
import { LibraryFailure } from '../domain/library/types';
import { UUID_V7 } from '../shared/id';
import { CoverImage } from '../shared/ui/CoverImage';
import { createFakeAuth, createFakeDependencies, SESSION_A } from '../features/testing/fake-auth';
import {
  createFakeCatalog,
  externalCandidate,
  externalResult,
} from '../features/testing/fake-catalog';
import { createFakeJourney } from '../features/testing/fake-journey';
import { createFakeLibrary, searchResult } from '../features/testing/fake-library';
import { renderApp } from './test-utils';

const CATALOG = [
  searchResult({
    id: 'game-re4',
    title: 'Resident Evil 4',
    related: [
      {
        id: 'game-re4-2005',
        title: 'Resident Evil 4 (2005)',
        relation: 'REMAKE_OF',
        direction: 'to',
      },
    ],
  }),
  searchResult({ id: 'game-cs2', title: 'Counter-Strike 2', trackingHint: 'OPEN_ENDED' }),
  searchResult({ id: 'game-hades', title: 'Hades', userGameId: 'ug-hades' }),
];

function setup(
  catalog = CATALOG,
  external: ReturnType<typeof createFakeCatalog> = createFakeCatalog(),
) {
  const { auth } = createFakeAuth(SESSION_A);
  const fake = createFakeLibrary(catalog);
  const journey = createFakeJourney();
  const view = renderApp(
    '/biblioteca/adicionar',
    createFakeDependencies(
      auth,
      {},
      { library: fake.library, catalog: external.catalog, journey: journey.journey },
    ),
  );
  return { ...view, fake, external, journey, user: userEvent.setup() };
}

describe('adicionar jogo: busca', () => {
  it('mostra resultados com relacionados e o que já está na biblioteca', async () => {
    const { user } = setup();
    await user.type(await screen.findByLabelText('Buscar jogo'), 'resident');

    const results = await screen.findByRole('list', { name: 'Catálogo' });
    expect(
      within(results).getByRole('button', { name: 'Adicionar Resident Evil 4' }),
    ).toBeInTheDocument();
    expect(within(results).getByText('remake de Resident Evil 4 (2005)')).toBeInTheDocument();

    await user.clear(screen.getByLabelText('Buscar jogo'));
    await user.type(screen.getByLabelText('Buscar jogo'), 'hades');
    const inLibrary = await screen.findByRole('list', { name: 'Na sua biblioteca' });
    expect(within(inLibrary).getByRole('img', { name: 'Capa de Hades' })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Adicionar Hades' })).toBeNull();
    expect(
      within(inLibrary).getByRole('link', { name: 'Abrir Hades na biblioteca' }),
    ).toHaveAttribute('href', '/biblioteca/jogo/ug-hades');
  });

  it('avisa quando nada é encontrado', async () => {
    const { user } = setup();
    await user.type(await screen.findByLabelText('Buscar jogo'), 'zzzz');
    expect(await screen.findByText('Nada encontrado para “zzzz”.')).toBeInTheDocument();
  });
});

describe('adicionar jogo existente', () => {
  it('usa os padrões (fila, modo sugerido, visibilidade do usuário) e chaves v7', async () => {
    const { user, fake, router } = setup();
    await user.type(await screen.findByLabelText('Buscar jogo'), 'counter');
    await user.click(await screen.findByRole('button', { name: 'Adicionar Counter-Strike 2' }));

    expect(screen.getByRole('radio', { name: 'Na fila' })).toBeChecked();
    expect(screen.getByRole('radio', { name: 'Contínuo' })).toBeChecked();
    expect(screen.getByText(/Sugestão: Contínuo/)).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Steam' }));
    await user.click(screen.getByRole('button', { name: 'Adicionar à biblioteca' }));

    await waitFor(() => {
      expect(router.state.location.pathname).toBe('/biblioteca');
    });
    expect(
      await screen.findByText('Counter-Strike 2 entrou na sua biblioteca.'),
    ).toBeInTheDocument();
    const [userGameId, completionId, input] = fake.library.addToLibrary.mock.calls[0] ?? [];
    expect(userGameId).toMatch(UUID_V7);
    expect(completionId).toBeNull();
    expect(input).toEqual({
      gameId: 'game-cs2',
      status: 'BACKLOG',
      holdReason: null,
      trackingMode: 'OPEN_ENDED',
      platformIds: ['p-steam'],
      visibility: 'PRIVATE',
      completion: null,
    });
  });

  it('já concluído com "não lembro a data" vai com conclusão sem data', async () => {
    const { user, fake, journey } = setup();
    await user.type(await screen.findByLabelText('Buscar jogo'), 'resident');
    await user.click(await screen.findByRole('button', { name: 'Adicionar Resident Evil 4' }));
    await user.click(screen.getByRole('radio', { name: 'Concluído' }));
    await user.click(screen.getByRole('radio', { name: 'Não lembro' }));
    await user.click(screen.getByRole('button', { name: 'Adicionar à biblioteca' }));

    await waitFor(() => {
      expect(fake.library.addToLibrary).toHaveBeenCalled();
    });
    const [, completionId, input] = fake.library.addToLibrary.mock.calls[0] ?? [];
    expect(completionId).toMatch(UUID_V7);
    expect(input?.completion).toEqual({ date: null, precision: 'UNKNOWN' });
    // Sem mais nada declarado, a conclusão não é editada depois.
    expect(journey.journey.saveCompletion).not.toHaveBeenCalled();
  });

  it('concluído com o zeramento completo: data, tipo, modo, tempo, nota e dificuldade (14.6B)', async () => {
    const { user, fake, journey } = setup();
    await user.type(await screen.findByLabelText('Buscar jogo'), 'resident');
    await user.click(await screen.findByRole('button', { name: 'Adicionar Resident Evil 4' }));
    await user.click(screen.getByRole('radio', { name: 'Concluído' }));
    const draft = screen.getByRole('group', { name: 'Seu zeramento' });
    expect(within(draft).getByRole('radio', { name: 'Dia' })).toBeChecked();
    await user.selectOptions(within(draft).getByLabelText('Tipo'), 'FULL');
    await user.click(within(draft).getByRole('radio', { name: 'Co-op online' }));
    await user.type(within(draft).getByLabelText('Horas'), '12');
    await user.type(within(draft).getByLabelText('Minutos'), '30');
    await user.selectOptions(within(draft).getByLabelText('Nota (opcional)'), '9');
    await user.click(within(draft).getByRole('button', { name: 'Difícil' }));
    await user.click(screen.getByRole('button', { name: 'Adicionar à biblioteca' }));

    await waitFor(() => {
      expect(journey.journey.saveCompletion).toHaveBeenCalled();
    });
    const [, completionId, input] = fake.library.addToLibrary.mock.calls[0] ?? [];
    expect(input?.completion?.precision).toBe('DAY');
    const [, savedId, saved] = journey.journey.saveCompletion.mock.calls[0] ?? [];
    expect(savedId).toBe(completionId);
    expect(saved).toMatchObject({
      completedOn: input?.completion,
      kind: 'FULL',
      mode: 'COOP_ONLINE',
      durationSeconds: 45000,
      rating: 9,
      difficulty: 'Difícil',
    });
  });

  it('valida o tempo do zeramento', async () => {
    const { user, fake } = setup();
    await user.type(await screen.findByLabelText('Buscar jogo'), 'resident');
    await user.click(await screen.findByRole('button', { name: 'Adicionar Resident Evil 4' }));
    await user.click(screen.getByRole('radio', { name: 'Concluído' }));
    await user.type(screen.getByLabelText('Minutos'), '75');
    await user.click(screen.getByRole('button', { name: 'Adicionar à biblioteca' }));

    expect(await screen.findByText(/Minutos/, { selector: 'p.text-danger' })).toBeInTheDocument();
    expect(fake.library.addToLibrary).not.toHaveBeenCalled();
  });

  it('repetir depois de erro reusa as mesmas chaves (idempotência)', async () => {
    const { user, fake } = setup();
    fake.library.addToLibrary.mockRejectedValueOnce(new LibraryFailure('network'));
    await user.type(await screen.findByLabelText('Buscar jogo'), 'resident');
    await user.click(await screen.findByRole('button', { name: 'Adicionar Resident Evil 4' }));
    await user.click(screen.getByRole('button', { name: 'Adicionar à biblioteca' }));

    expect(await screen.findByRole('alert')).toHaveTextContent('Verifique sua conexão');
    await user.click(screen.getByRole('button', { name: 'Adicionar à biblioteca' }));
    await waitFor(() => {
      expect(fake.library.addToLibrary).toHaveBeenCalledTimes(2);
    });
    const [first, second] = fake.library.addToLibrary.mock.calls;
    expect(first?.[0]).toBe(second?.[0]);
  });
});

describe('cadastro manual', () => {
  it('vem com o termo buscado, valida a capa e cria o jogo antes de adicionar', async () => {
    const { user, fake, router } = setup();
    await user.type(await screen.findByLabelText('Buscar jogo'), 'SOS OPS!');
    await user.click(screen.getByRole('button', { name: 'Não encontrei — cadastrar manualmente' }));

    expect(screen.getByLabelText('Título')).toHaveValue('SOS OPS!');
    await user.type(screen.getByLabelText('Ano de lançamento (opcional)'), '2024');
    await user.type(
      screen.getByLabelText('Endereço da capa (opcional)'),
      'http://inseguro.example/capa.jpg',
    );
    await user.click(screen.getByRole('button', { name: 'Tiro' }));
    await user.click(screen.getByRole('button', { name: 'Cadastrar e adicionar' }));
    expect(await screen.findByText('Use um endereço https://')).toBeInTheDocument();
    expect(fake.library.createManualGame).not.toHaveBeenCalled();

    await user.clear(screen.getByLabelText('Endereço da capa (opcional)'));
    await user.type(
      screen.getByLabelText('Endereço da capa (opcional)'),
      'https://exemplo.com/capa.jpg',
    );
    expect(screen.getByRole('img', { name: 'Capa de SOS OPS!' })).toHaveAttribute(
      'src',
      'https://exemplo.com/capa.jpg',
    );
    await user.click(screen.getByRole('button', { name: 'Cadastrar e adicionar' }));

    await waitFor(() => {
      expect(router.state.location.pathname).toBe('/biblioteca');
    });
    const [gameId, game] = fake.library.createManualGame.mock.calls[0] ?? [];
    expect(gameId).toMatch(UUID_V7);
    expect(game).toMatchObject({
      title: 'SOS OPS!',
      firstRelease: { date: '2024-01-01', precision: 'YEAR' },
      coverUrl: 'https://exemplo.com/capa.jpg',
      bannerUrl: null,
      genreIds: ['g-tiro'],
      primaryGenreId: 'g-tiro',
    });
    expect(fake.library.addToLibrary.mock.calls[0]?.[2].gameId).toBe(gameId);
  });

  it('exige o ano junto com o mês', async () => {
    const { user, fake } = setup();
    await user.click(
      await screen.findByRole('button', { name: 'Não encontrei — cadastrar manualmente' }),
    );
    await user.type(screen.getByLabelText('Título'), 'Jogo X');
    await user.type(screen.getByLabelText('Mês (opcional)'), '5');
    await user.click(screen.getByRole('button', { name: 'Cadastrar e adicionar' }));

    expect(await screen.findByText('Informe o ano junto com o mês.')).toBeInTheDocument();
    expect(fake.library.createManualGame).not.toHaveBeenCalled();
  });
});

describe('CoverImage', () => {
  it('usa a capa gerada quando a imagem falha, sem Referer', () => {
    render(<CoverImage title="Borderlands 2" url="https://exemplo.com/quebrada.jpg" eager />);
    const image = screen.getByRole('img', { name: 'Capa de Borderlands 2' });
    expect(image).toHaveAttribute('referrerpolicy', 'no-referrer');

    fireEvent.error(image);
    const fallback = screen.getByRole('img', { name: 'Capa de Borderlands 2' });
    expect(fallback.tagName).toBe('DIV');
    expect(fallback).toHaveTextContent('B2');
  });

  it('sem URL, mostra as iniciais', () => {
    render(<CoverImage title="The Division 2" url={null} />);
    expect(screen.getByRole('img', { name: 'Capa de The Division 2' })).toHaveTextContent('TD');
  });
});

const RE4_IGDB: ExternalResult[] = [
  externalResult(
    {
      externalId: '974',
      title: 'Resident Evil 4',
      kind: 'MAIN',
      parent: null,
      firstRelease: { date: '2005-01-11', precision: 'DAY' },
      platforms: ['PC (Windows)', 'PS2', 'GameCube'],
    },
    [
      externalCandidate({
        externalId: '24211',
        title: 'Resident Evil 4: Edição de Colecionador',
        kind: 'EDITION',
        parent: { externalId: '974', title: 'Resident Evil 4' },
        firstRelease: { date: '2005-03-24', precision: 'DAY' },
      }),
    ],
  ),
  externalResult({ externalId: '132181' }),
];

describe('adicionar jogo: três grupos (biblioteca, catálogo, IGDB)', () => {
  it('separa os grupos, com tipo, plataformas, edições recolhidas e atribuição', async () => {
    const { user } = setup(CATALOG, createFakeCatalog(RE4_IGDB));
    await user.type(await screen.findByLabelText('Buscar jogo'), 'resident evil');

    const igdb = await screen.findByRole('list', { name: 'Do IGDB' });
    expect(screen.getByRole('list', { name: 'Catálogo' })).toBeInTheDocument();
    expect(
      within(igdb).getByRole('button', { name: 'Adicionar Resident Evil 4 (2005) do IGDB' }),
    ).toBeInTheDocument();
    expect(
      within(igdb).getByRole('button', { name: 'Adicionar Resident Evil 4 (2023) do IGDB' }),
    ).toBeInTheDocument();
    expect(within(igdb).getByText('Remake de Resident Evil 4')).toBeInTheDocument();
    expect(within(igdb).getByText('PC (Windows), PS2, GameCube')).toBeInTheDocument();
    expect(within(igdb).getByText('Edições e extras (1)')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'IGDB.com' })).toHaveAttribute(
      'href',
      'https://www.igdb.com',
    );
  });

  it('resultado do IGDB que já está no catálogo aparece uma vez só, no grupo certo', async () => {
    const external = createFakeCatalog([
      externalResult({
        externalId: '974',
        title: 'Resident Evil 4',
        kind: 'MAIN',
        catalogGameId: 'game-re4',
      }),
      externalResult({
        externalId: '8187',
        title: 'Resident Evil 4 Just Cause',
        kind: 'MAIN',
        catalogGameId: 'game-outro',
        userGameId: 'ug-outro',
      }),
    ]);
    const { user } = setup(CATALOG, external);
    await user.type(await screen.findByLabelText('Buscar jogo'), 'resident');

    const catalog = await screen.findByRole('list', { name: 'Catálogo' });
    expect(within(catalog).getAllByRole('img', { name: 'Capa de Resident Evil 4' })).toHaveLength(
      1,
    );
    const inLibrary = await screen.findByRole('list', { name: 'Na sua biblioteca' });
    expect(
      within(inLibrary).getByRole('img', { name: 'Capa de Resident Evil 4 Just Cause' }),
    ).toBeInTheDocument();
    expect(screen.queryByRole('list', { name: 'Do IGDB' })).toBeNull();
  });

  it('jogo já no catálogo com edições fora dele: cabeçalho sem botão, edições recolhidas', async () => {
    const [original] = RE4_IGDB;
    if (!original) {
      throw new Error('fixture');
    }
    const external = createFakeCatalog([{ ...original, catalogGameId: 'game-re4-2005' }]);
    const { user } = setup(CATALOG, external);
    await user.type(await screen.findByLabelText('Buscar jogo'), 'resident evil');

    const igdb = await screen.findByRole('list', { name: 'Do IGDB' });
    expect(within(igdb).getByText('Já no catálogo')).toBeInTheDocument();
    expect(
      within(igdb).queryByRole('button', { name: 'Adicionar Resident Evil 4 (2005) do IGDB' }),
    ).toBeNull();
    const editions = within(igdb).getByRole('list', {
      name: 'Edições e extras de Resident Evil 4',
      hidden: true,
    });
    expect(
      within(editions).getByRole('button', {
        name: 'Adicionar Resident Evil 4: Edição de Colecionador (2005) do IGDB',
        hidden: true,
      }),
    ).toBeInTheDocument();
  });

  it('escolher do IGDB importa para o catálogo e segue o fluxo de adicionar', async () => {
    const { user, fake, external, router } = setup(CATALOG, createFakeCatalog(RE4_IGDB));
    await user.type(await screen.findByLabelText('Buscar jogo'), 'resident evil');
    await user.click(
      await screen.findByRole('button', { name: 'Adicionar Resident Evil 4 (2023) do IGDB' }),
    );

    expect(screen.getByRole('heading', { name: 'Resident Evil 4' })).toBeInTheDocument();
    expect(screen.getByText('Remake')).toBeInTheDocument();
    // Nada é importado só por escolher: só ao confirmar.
    expect(external.catalog.importExternal).not.toHaveBeenCalled();
    await user.click(screen.getByRole('button', { name: 'Adicionar à biblioteca' }));

    await waitFor(() => {
      expect(router.state.location.pathname).toBe('/biblioteca');
    });
    expect(external.catalog.importExternal).toHaveBeenCalledWith('IGDB', '132181');
    expect(fake.library.addToLibrary.mock.calls[0]?.[2]).toMatchObject({
      gameId: 'catalogo-132181',
      status: 'BACKLOG',
    });
  });

  it('IGDB fora do ar na hora de importar: explica e não adiciona', async () => {
    const external = createFakeCatalog(RE4_IGDB);
    external.catalog.importExternal.mockResolvedValueOnce({
      status: 'unavailable',
      reason: 'unstable',
    });
    const { user, fake } = setup(CATALOG, external);
    await user.type(await screen.findByLabelText('Buscar jogo'), 'resident evil');
    await user.click(
      await screen.findByRole('button', { name: 'Adicionar Resident Evil 4 (2005) do IGDB' }),
    );
    await user.click(screen.getByRole('button', { name: 'Adicionar à biblioteca' }));

    expect(await screen.findByRole('alert')).toHaveTextContent('O IGDB não respondeu agora');
    expect(fake.library.addToLibrary).not.toHaveBeenCalled();
  });

  it.each([
    ['unconfigured' as const, /A busca no IGDB não está ligada neste ambiente/],
    ['unstable' as const, /O IGDB não respondeu agora/],
  ])('sem IGDB (%s), o catálogo e o cadastro manual seguem', async (reason, message) => {
    const { user } = setup(
      CATALOG,
      createFakeCatalog([], { outcome: { status: 'unavailable', reason } }),
    );
    await user.type(await screen.findByLabelText('Buscar jogo'), 'resident');

    expect(await screen.findByText(message)).toBeInTheDocument();
    expect(screen.getByRole('list', { name: 'Catálogo' })).toBeInTheDocument();
    expect(
      screen.getByRole('button', { name: 'Não encontrei — cadastrar manualmente' }),
    ).toBeEnabled();
  });

  it('cota de buscas no IGDB esgotada: aviso calmo', async () => {
    const external = createFakeCatalog();
    external.catalog.searchExternal.mockRejectedValue(new CatalogFailure('rate_limited'));
    const { user } = setup(CATALOG, external);
    await user.type(await screen.findByLabelText('Buscar jogo'), 'resident');
    expect(await screen.findByText(/Muitas buscas seguidas no IGDB/)).toBeInTheDocument();
  });
});

describe('adicionar jogo: plataformas (Fase 13B)', () => {
  async function openAddForm(user: ReturnType<typeof userEvent.setup>) {
    await user.type(await screen.findByLabelText('Buscar jogo'), 'resident');
    await user.click(await screen.findByRole('button', { name: 'Adicionar Resident Evil 4' }));
  }

  it('escolhe o console específico dentro da família', async () => {
    const { user, fake } = setup();
    await openAddForm(user);
    const group = await screen.findByRole('group', { name: 'Onde você tem ou joga' });
    await user.click(within(group).getByRole('button', { name: /PlayStation/ }));
    await user.click(within(group).getByRole('button', { name: 'PS2' }));
    expect(within(group).getByRole('button', { name: 'PS2' })).toHaveAttribute(
      'aria-pressed',
      'true',
    );
    expect(fake.library.createCustomPlatform).not.toHaveBeenCalled();
  });

  it('cria a plataforma "Mega Drive" e já a seleciona', async () => {
    const { user, fake } = setup();
    await openAddForm(user);
    await user.type(await screen.findByLabelText('Outra plataforma'), 'Mega Drive');
    await user.click(screen.getByRole('button', { name: 'Adicionar plataforma' }));
    await waitFor(() => {
      expect(fake.library.createCustomPlatform).toHaveBeenCalledWith(
        expect.stringMatching(UUID_V7),
        'Mega Drive',
      );
    });
    const group = screen.getByRole('group', { name: 'Onde você tem ou joga' });
    expect(await within(group).findByRole('button', { name: 'Mega Drive' })).toHaveAttribute(
      'aria-pressed',
      'true',
    );
  });
});
