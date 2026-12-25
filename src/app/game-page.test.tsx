import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';

import type { GameDetail } from '../domain/game/types';
import type { LibraryItem } from '../domain/library/library';
import { UUID_V7 } from '../shared/id';
import { createFakeAuth, createFakeDependencies, SESSION_A } from '../features/testing/fake-auth';
import { createFakeCatalog, externalResult } from '../features/testing/fake-catalog';
import { createFakeGame, gameDetail } from '../features/testing/fake-game';
import { completion, createFakeJourney } from '../features/testing/fake-journey';
import { createFakeIntegrations } from '../features/testing/fake-integrations';
import { createFakeLibrary, libraryItem, searchResult } from '../features/testing/fake-library';
import { renderApp } from './test-utils';

const JC3 = libraryItem({
  userGameId: 'ug-jc3',
  gameId: 'game-jc3',
  title: 'Just Cause 3',
  status: 'COMPLETED',
  completionCount: 1,
  playtimeSeconds: 30 * 3600,
  rating: 8,
});

const JC3_DETAIL = gameDetail({
  userGameId: 'ug-jc3',
  review: 'Explosões.',
  platforms: [{ id: 'link-steam', platformId: 'p-steam' }],
  history: [
    {
      id: 'ev-2',
      fromStatus: 'PLAYING',
      toStatus: 'COMPLETED',
      holdReason: null,
      note: null,
      occurredAt: '2026-10-05T12:00:00Z',
      localDate: '2026-10-05',
      datePrecision: 'DAY',
    },
    {
      id: 'ev-1',
      fromStatus: null,
      toStatus: 'PLAYING',
      holdReason: null,
      note: null,
      occurredAt: '2026-09-01T12:00:00Z',
      localDate: '2026-09-01',
      datePrecision: 'DAY',
    },
  ],
  playtime: [
    {
      source: 'STEAM',
      totalSeconds: 20 * 3600,
      asOf: '2026-10-10T12:00:00Z',
      included: true,
      autoExcluded: false,
    },
    {
      source: 'EPIC',
      totalSeconds: 10 * 3600,
      asOf: '2026-10-10T12:00:00Z',
      included: true,
      autoExcluded: false,
    },
  ],
});

function setup(
  path = '/biblioteca/jogo/ug-jc3',
  items: LibraryItem[] = [JC3],
  details: Record<string, GameDetail> = { 'ug-jc3': JC3_DETAIL },
  catalog = [searchResult()],
  sources: Parameters<typeof createFakeIntegrations>[0] = {},
  externals: ReturnType<typeof createFakeCatalog> = createFakeCatalog(),
) {
  const { auth } = createFakeAuth(SESSION_A);
  const library = createFakeLibrary(catalog, items);
  const game = createFakeGame(details);
  const journey = createFakeJourney({ 'ug-jc3': { completions: [completion({ id: 'c-jc3' })] } });
  const integrations = createFakeIntegrations(sources);
  const view = renderApp(
    path,
    createFakeDependencies(
      auth,
      {},
      {
        catalog: externals.catalog,
        library: library.library,
        game: game.game,
        journey: journey.journey,
        integrations: integrations.integrations,
      },
    ),
  );
  return { ...view, library, game, externals, user: userEvent.setup() };
}

describe('página do jogo: tempo das lojas (Fase 13D)', () => {
  it('separa o tempo da Steam (com sincronização e última vez jogado) do tempo real', async () => {
    setup('/biblioteca/jogo/ug-jc3', [JC3], { 'ug-jc3': JC3_DETAIL }, [searchResult()], {
      gameSources: [
        {
          source: 'STEAM',
          store: 'steam',
          playtimeSeconds: 48 * 3600,
          lastPlayedAt: '2026-12-01T12:00:00Z',
          syncedAt: '2026-12-17T15:00:00Z',
          playtime2WeeksSeconds: 2 * 3600,
        },
      ],
    });
    const list = await screen.findByRole('list', { name: 'Tempo por loja importada' });
    expect(list).toHaveTextContent('Steam: 48 h');
    expect(list).toHaveTextContent('sincronizado em 17/12/2026');
    expect(list).toHaveTextContent('última vez jogado: 01/12/2026');
    expect(list).toHaveTextContent('últimas 2 semanas: 2 h');
    expect(screen.queryByText(/Atualizado em/)).toBeNull();
    expect(screen.getAllByText(/Sincronizado em/).length).toBeGreaterThan(0);
  });
});

describe('página do jogo: visão geral', () => {
  it('mostra cabeçalho, tempo com detalhamento e histórico de status', async () => {
    setup();
    expect(await screen.findByRole('heading', { level: 1, name: 'Just Cause 3' })).toBeVisible();
    expect(screen.getByRole('tab', { name: 'Visão geral' })).toHaveAttribute(
      'aria-selected',
      'true',
    );

    expect(await screen.findByLabelText('Total: 30 h')).toBeInTheDocument();
    expect(screen.getByText('Steam 20 h · Epic Games Store 10 h')).toBeInTheDocument();
    const history = screen.getByRole('region', { name: 'Histórico de status' });
    expect(within(history).getByText('Jogando → Concluído')).toBeInTheDocument();
    expect(within(history).getByText('Entrou como Jogando')).toBeInTheDocument();
  });

  it('a aba vai para a URL e as setas trocam de aba', async () => {
    const { user, router } = setup();
    await user.click(await screen.findByRole('tab', { name: 'Conclusões' }));
    expect(router.state.location.search).toBe('?aba=conclusoes');
    expect(await screen.findByText('Concluído 1 vez.')).toBeInTheDocument();

    // Setas trocam de aba (padrão ARIA de abas).
    await user.keyboard('{ArrowRight}');
    expect(screen.getByRole('tab', { name: 'Capturas' })).toHaveAttribute('aria-selected', 'true');
  });

  it('nota privada é marcada como "só você vê" e é guardada', async () => {
    const { user, game } = setup();
    const notes = await screen.findByRole('region', { name: 'Notas privadas' });
    expect(within(notes).getByText('Só você vê')).toBeInTheDocument();

    await user.click(within(notes).getByRole('button', { name: 'Escrever nota' }));
    await user.type(within(notes).getByLabelText('Texto das notas privadas'), 'Save no slot 3');
    await user.click(within(notes).getByRole('button', { name: 'Guardar nota' }));
    expect(game.game.saveNote).toHaveBeenCalledWith(
      'ug-jc3',
      expect.stringMatching(UUID_V7),
      'Save no slot 3',
      false,
    );
    expect(await screen.findByText('Nota guardada. Só você vê.')).toBeInTheDocument();
  });

  it('avaliação 1–10 e review', async () => {
    const { user, game } = setup();
    await user.selectOptions(await screen.findByLabelText('Nota'), '10');
    expect(game.game.update).toHaveBeenCalledWith('ug-jc3', { rating: 10, masterpiece: false });
    // 10+ (ADR-085): nota 10 com o selo de jogo especial.
    await user.selectOptions(screen.getByLabelText('Nota'), '10+');
    expect(game.game.update).toHaveBeenCalledWith('ug-jc3', { rating: 10, masterpiece: true });
    expect(await screen.findByText('Nota 10+ salva. Este é um jogo especial.')).toBeInTheDocument();

    expect(screen.getByText('Explosões.')).toBeVisible();
    await user.click(screen.getByRole('button', { name: 'Editar review' }));
    const review = await screen.findByLabelText('Texto da review');
    expect(review).toHaveValue('Explosões.');
    await user.type(review, ' Muitas.');
    await user.click(screen.getByRole('button', { name: 'Salvar review' }));
    expect(game.game.update).toHaveBeenCalledWith('ug-jc3', { review: 'Explosões. Muitas.' });
  });

  it('sem nota do jogo, mostra a média das conclusões e só grava ao pedir', async () => {
    const semNota = libraryItem({
      ...JC3,
      rating: null,
      completionRatingAvg: 6.7,
      completionRatingCount: 2,
    });
    const { user, game } = setup('/biblioteca/jogo/ug-jc3', [semNota]);
    const note = await screen.findByLabelText('Nota derivada das conclusões');
    expect(note).toHaveTextContent('6,7');
    expect(note).toHaveTextContent('média de 2 conclusões');
    expect(game.game.update).not.toHaveBeenCalled();
    await user.click(within(note).getByRole('button', { name: /como minha nota/ }));
    expect(game.game.update).toHaveBeenCalledWith('ug-jc3', { rating: 6.5 });
  });

  it('com nota do jogo e uma conclusão, a média fica pequena e sem atalho', async () => {
    setup('/biblioteca/jogo/ug-jc3', [
      libraryItem({ ...JC3, rating: 6, completionRatingAvg: 6, completionRatingCount: 1 }),
    ]);
    expect(await screen.findByText(/Média das notas das conclusões/)).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /como minha nota/ })).toBeNull();
  });

  it('zerou de novo (ADR-083): a nota do jogo fica e a média vira opção', async () => {
    const { user, game } = setup('/biblioteca/jogo/ug-jc3', [
      libraryItem({ ...JC3, rating: 10, completionRatingAvg: 8.3, completionRatingCount: 2 }),
    ]);
    await user.click(
      await screen.findByRole('button', { name: 'Usar a média (8,5) como minha nota' }),
    );
    expect(game.game.update).toHaveBeenCalledWith('ug-jc3', { rating: 8.5 });
  });

  it('plataformas: marcar adiciona, desmarcar manda para a lixeira', async () => {
    const { user, game } = setup();
    await user.click(await screen.findByRole('button', { name: 'Editar detalhes' }));
    const group = await screen.findByRole('group', { name: 'Onde você tem' });
    await user.click(await within(group).findByRole('button', { name: 'Steam' }));
    expect(game.game.removePlatform).toHaveBeenCalledWith('link-steam');
    await user.click(within(group).getByRole('button', { name: /Epic/ }));
    await waitFor(() => {
      expect(game.game.addPlatform).toHaveBeenCalledWith(
        'ug-jc3',
        expect.stringMatching(UUID_V7),
        'p-epic',
      );
    });
  });
});

describe('página do jogo: tempo de jogo', () => {
  it('desmarcar uma fonte tira ela do total', async () => {
    const { user, game } = setup();
    const sources = await screen.findByRole('list', { name: 'Fontes de tempo' });
    const [, epic] = within(sources).getAllByLabelText('Contar no total');
    if (!epic) {
      throw new Error('fonte Epic não encontrada');
    }
    await user.click(epic);
    expect(game.game.update).toHaveBeenCalledWith('ug-jc3', {
      excludedSources: ['EPIC'],
      forcedSources: [],
    });
    expect(await screen.findByLabelText('Total: 20 h')).toBeInTheDocument();
  });

  it('avisa possível dupla contagem e edita o total manual', async () => {
    const { user, game } = setup('/biblioteca/jogo/ug-jc3', [JC3], {
      'ug-jc3': {
        ...JC3_DETAIL,
        playtime: [
          {
            source: 'MANUAL',
            totalSeconds: 25 * 3600,
            asOf: null,
            included: true,
            autoExcluded: false,
          },
          {
            source: 'STEAM',
            totalSeconds: 20 * 3600,
            asOf: null,
            included: true,
            autoExcluded: false,
          },
        ],
      },
    });
    expect(await screen.findByText(/Possível dupla contagem/)).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Editar total declarado' }));
    expect(screen.getByLabelText('Horas')).toHaveValue('25');
    await user.clear(screen.getByLabelText('Minutos'));
    await user.type(screen.getByLabelText('Minutos'), '75');
    await user.click(screen.getByRole('button', { name: 'Salvar total' }));
    expect(await screen.findByText('Use números inteiros: horas e minutos (0–59).')).toBeVisible();

    await user.clear(screen.getByLabelText('Minutos'));
    await user.clear(screen.getByLabelText('Horas'));
    await user.type(screen.getByLabelText('Horas'), '30');
    await user.click(screen.getByRole('button', { name: 'Salvar total' }));
    expect(game.game.setManualPlaytime).toHaveBeenCalledWith(
      'ug-jc3',
      expect.stringMatching(UUID_V7),
      108000,
    );
  });
});

describe('página do jogo: vínculo com o catálogo', () => {
  const MANUAL = libraryItem({
    userGameId: 'ug-sos',
    gameId: 'game-sos-manual',
    title: 'SOS OPS!',
    isManual: true,
  });

  it('jogo manual pode ser vinculado com confirmação explícita', async () => {
    const { user, game } = setup('/biblioteca/jogo/ug-sos', [MANUAL], {}, [
      searchResult({ id: 'game-sos', title: 'SOS OPS!' }),
      searchResult({ id: 'game-sos-manual', title: 'SOS OPS!', isManual: true }),
    ]);
    // O campo já abre com o título e mostra os resultados sem digitar nada.
    expect(await screen.findByLabelText('Buscar no catálogo e no IGDB')).toHaveValue('SOS OPS!');
    const results = await screen.findByRole('list', { name: 'Catálogo' });
    expect(within(results).getAllByRole('listitem')).toHaveLength(1);
    await user.click(within(results).getByRole('button', { name: 'Vincular SOS OPS!' }));

    const dialog = screen.getByRole('dialog', { name: 'Vincular a SOS OPS!?' });
    expect(game.game.mergeIntoCatalog).not.toHaveBeenCalled();
    await user.click(within(dialog).getByRole('button', { name: 'Vincular' }));
    expect(game.game.mergeIntoCatalog).toHaveBeenCalledWith(
      expect.stringMatching(UUID_V7),
      'game-sos-manual',
      'game-sos',
      null,
    );
  });

  it('com os dois na biblioteca, pergunta qual registro continua', async () => {
    const { user, game, router } = setup('/biblioteca/jogo/ug-sos', [MANUAL], {}, [
      searchResult({ id: 'game-sos', title: 'SOS OPS!', userGameId: 'ug-sos-catalogo' }),
    ]);
    await user.click(await screen.findByRole('button', { name: 'Vincular SOS OPS!' }));
    await user.click(screen.getByRole('radio', { name: 'O que já é do catálogo' }));
    await user.click(screen.getByRole('button', { name: 'Vincular' }));
    expect(game.game.mergeIntoCatalog).toHaveBeenCalledWith(
      expect.stringMatching(UUID_V7),
      'game-sos-manual',
      'game-sos',
      'ug-sos-catalogo',
    );
    await waitFor(() => {
      expect(router.state.location.pathname).toBe('/biblioteca/jogo/ug-sos-catalogo');
    });
  });

  it('acha pelo IGDB e vincula: importa o jogo e funde, sem perder a jornada', async () => {
    const externals = createFakeCatalog([
      externalResult({ externalId: '121', title: 'Minecraft', catalogGameId: null }),
    ]);
    const manual = libraryItem({
      userGameId: 'ug-mc',
      gameId: 'game-mc-manual',
      title: 'Minecraft',
      isManual: true,
    });
    const { user, game } = setup(
      '/biblioteca/jogo/ug-mc',
      [manual],
      {},
      [searchResult({ id: 'game-mc-manual', title: 'Minecraft', isManual: true })],
      {},
      externals,
    );
    // A sugestão automática aparece primeiro; "Não é nenhum desses" abre a busca no topo.
    await user.click(await screen.findByRole('button', { name: 'Não é nenhum desses' }));
    const igdb = await screen.findByRole('list', { name: 'Do IGDB' });
    await user.click(within(igdb).getByRole('button', { name: /^Vincular Minecraft/ }));
    const dialog = await screen.findByRole('dialog', { name: /^Vincular a Minecraft/ });
    expect(game.game.mergeIntoCatalog).not.toHaveBeenCalled();
    await user.click(within(dialog).getByRole('button', { name: 'Vincular' }));
    await waitFor(() => {
      expect(externals.catalog.importExternal).toHaveBeenCalledWith('IGDB', '121');
    });
    await waitFor(() => {
      expect(game.game.mergeIntoCatalog).toHaveBeenCalledWith(
        expect.stringMatching(UUID_V7),
        'game-mc-manual',
        'catalogo-121',
        null,
      );
    });
  });

  it('busca ampla: ignora ™, acento e o "Marvel\'s" do título', async () => {
    const externals = createFakeCatalog([
      externalResult({
        externalId: '9',
        title: 'Spider-Man Miles Morales',
        catalogGameId: null,
      }),
    ]);
    const manual = libraryItem({
      userGameId: 'ug-sp',
      gameId: 'game-sp-manual',
      title: "Marvel's Spider-Man: Miles Morales",
      isManual: true,
    });
    setup('/biblioteca/jogo/ug-sp', [manual], {}, [], {}, externals);
    const igdb = await screen.findByRole('list', { name: 'Do IGDB' });
    expect(within(igdb).getByText('Spider-Man Miles Morales')).toBeInTheDocument();
  });

  it('vínculo ativo pode ser desfeito', async () => {
    const { user, game } = setup('/biblioteca/jogo/ug-jc3', [JC3], {
      'ug-jc3': {
        ...JC3_DETAIL,
        merges: [
          {
            id: 'merge-1',
            kind: 'MERGE',
            fromGameId: 'game-jc3-manual',
            fromTitle: 'just cause 3 (manual)',
            toGameId: 'game-jc3',
            mergedAt: '2026-10-08T12:00:00Z',
            revertedAt: null,
          },
        ],
      },
    });
    expect(await screen.findByText(/a partir de “just cause 3 \(manual\)”/)).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Desfazer vínculo…' }));
    await user.click(screen.getByRole('button', { name: 'Sim, desfazer' }));
    expect(game.game.revertMerge).toHaveBeenCalledWith('merge-1');
    expect(
      await screen.findByText('Vínculo desfeito. O jogo de antes voltou.'),
    ).toBeInTheDocument();
  });

  it('jogo do catálogo errado: troca pelo certo, com a jornada junto (ADR-084)', async () => {
    const tombRaider = libraryItem({
      userGameId: 'ug-tr',
      gameId: 'game-tr96',
      title: 'Tomb Raider',
      firstRelease: { date: '1996-10-25', precision: 'DAY' },
      status: 'COMPLETED',
      completionCount: 1,
    });
    const { user, game } = setup(
      '/biblioteca/jogo/ug-tr',
      [tombRaider],
      { 'ug-tr': gameDetail({ userGameId: 'ug-tr' }) },
      [
        searchResult({
          id: 'game-tr13',
          title: 'Tomb Raider',
          firstRelease: { date: '2013-03-05', precision: 'DAY' },
          userGameId: null,
        }),
      ],
    );
    await user.click(await screen.findByRole('button', { name: 'Trocar o jogo do IGDB' }));
    await user.click(await screen.findByRole('button', { name: /^Trocar Tomb Raider/ }));
    const dialog = await screen.findByRole('dialog', { name: 'Trocar por Tomb Raider (2013)?' });
    expect(dialog).toHaveTextContent('deixa de ser Tomb Raider (1996)');
    await user.click(within(dialog).getByRole('button', { name: 'Trocar' }));
    expect(game.game.relinkGame).toHaveBeenCalledWith(
      expect.stringMatching(UUID_V7),
      'ug-tr',
      'game-tr13',
    );
    expect(
      await screen.findByText('Jogo trocado. Dá para desfazer aqui mesmo.'),
    ).toBeInTheDocument();
  });
});

describe('página do jogo: navegação', () => {
  it('o cartão da biblioteca leva à página do jogo', async () => {
    const { user, router } = setup('/biblioteca');
    await user.click(await screen.findByRole('link', { name: 'Just Cause 3' }));
    await waitFor(() => {
      expect(router.state.location.pathname).toBe('/biblioteca/jogo/ug-jc3');
    });
  });

  it('sem tempo de jogo, mostra a duração das conclusões à parte, sem somar', async () => {
    const { auth } = createFakeAuth(SESSION_A);
    const library = createFakeLibrary([], [{ ...JC3, playtimeSeconds: 0, completionCount: 2 }]);
    const journey = createFakeJourney({
      'ug-jc3': {
        completions: [
          completion({ id: 'c-1', durationSeconds: 14 * 3600 }),
          completion({ id: 'c-2', durationSeconds: 11 * 3600 }),
        ],
      },
    });
    renderApp(
      '/biblioteca/jogo/ug-jc3',
      createFakeDependencies(
        auth,
        {},
        {
          library: library.library,
          game: createFakeGame({ 'ug-jc3': JC3_DETAIL }).game,
          journey: journey.journey,
        },
      ),
    );
    expect(await screen.findByText('14 h (1ª) · 11 h (2ª)')).toBeVisible();
    expect(await screen.findByText('Tempo real 0 h · Steam 20 h')).toBeVisible();
  });

  it('jogo que não está na biblioteca', async () => {
    setup('/biblioteca/jogo/outro');
    expect(await screen.findByText('Este jogo não está na sua biblioteca')).toBeInTheDocument();
  });
});
