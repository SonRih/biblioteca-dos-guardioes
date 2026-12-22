import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';

import type { ConnectionHealth } from '../domain/catalog/types';
import type { GameDetail } from '../domain/game/types';
import type { LibraryItem } from '../domain/library/library';
import { UUID_V7 } from '../shared/id';
import { createFakeAuth, createFakeDependencies, SESSION_A } from '../features/testing/fake-auth';
import { createFakeCatalog, externalResult } from '../features/testing/fake-catalog';
import { createFakeGame, gameDetail } from '../features/testing/fake-game';
import { createFakeLibrary, libraryItem } from '../features/testing/fake-library';
import { renderApp } from './test-utils';

/** Jogo manual do dono: Batman cadastrado à mão, com ano e um gênero. */
const MANUAL = libraryItem({
  userGameId: 'ug-batman',
  gameId: 'game-batman-manual',
  title: 'Batman: Arkham Origins',
  isManual: true,
  firstRelease: { date: '2013-01-01', precision: 'YEAR' },
  genreIds: ['g-acao'],
});

const ORIGINS = externalResult({
  externalId: '2003',
  title: 'Batman: Arkham Origins',
  kind: 'MAIN',
  parent: null,
  firstRelease: { date: '2013-10-25', precision: 'DAY' },
  coverUrl: 'https://images.igdb.com/igdb/image/upload/t_cover_small_2x/co1x7d.jpg',
  genres: ['Aventura', 'Hack and slash / Beat ’em up'],
});

function setup(
  options: {
    items?: LibraryItem[];
    details?: Record<string, GameDetail>;
    catalog?: ReturnType<typeof createFakeCatalog>;
    path?: string;
  } = {},
) {
  const { auth } = createFakeAuth(SESSION_A);
  const library = createFakeLibrary([], options.items ?? [MANUAL]);
  const game = createFakeGame(options.details ?? {});
  const catalog = options.catalog ?? createFakeCatalog([ORIGINS]);
  const view = renderApp(
    options.path ?? '/biblioteca/jogo/ug-batman',
    createFakeDependencies(
      auth,
      {},
      { library: library.library, game: game.game, catalog: catalog.catalog },
    ),
  );
  return { ...view, library, game, catalog, user: userEvent.setup() };
}

describe('vínculo sugerido pelo IGDB (jogo manual)', () => {
  it('sugere com o título e o ano do jogo manual, sem vincular sozinho', async () => {
    const { catalog, game } = setup();
    expect(
      await screen.findByRole('heading', { name: 'Encontramos este jogo no IGDB — vincular?' }),
    ).toBeInTheDocument();
    expect(catalog.catalog.searchExternal).toHaveBeenCalledWith('Batman: Arkham Origins', {
      year: 2013,
      link: true,
    });
    expect(catalog.catalog.importExternal).not.toHaveBeenCalled();
    expect(game.game.mergeIntoCatalog).not.toHaveBeenCalled();
  });

  it('mostra lado a lado o que muda (capa, gêneros, ano) e só vincula ao confirmar', async () => {
    const { user, catalog, game } = setup();
    await user.click(
      await screen.findByRole('button', {
        name: 'Ver o que muda com Batman: Arkham Origins (2013)',
      }),
    );

    const dialog = screen.getByRole('dialog', {
      name: 'Vincular a Batman: Arkham Origins (2013)?',
    });
    const table = within(dialog).getByRole('table', { name: 'O que muda ao vincular' });
    const genres = within(table).getByRole('row', { name: /Gêneros/ });
    expect(within(genres).getByText('Aventura, Hack and slash / Beat ’em up')).toBeInTheDocument();
    expect(within(table).getAllByRole('img', { name: /Capa de Batman/ })).toHaveLength(2);
    expect(within(dialog).queryByRole('radio')).toBeNull();
    expect(catalog.catalog.importExternal).not.toHaveBeenCalled();

    await user.click(within(dialog).getByRole('button', { name: 'Vincular' }));
    await waitFor(() => {
      expect(game.game.mergeIntoCatalog).toHaveBeenCalled();
    });
    expect(catalog.catalog.importExternal).toHaveBeenCalledWith('IGDB', '2003');
    const [mergeId, from, to, keep] = game.game.mergeIntoCatalog.mock.calls[0] ?? [];
    expect(mergeId).toMatch(UUID_V7);
    expect([from, to, keep]).toEqual(['game-batman-manual', 'catalogo-2003', null]);
    expect(await screen.findByText(/Jogo vinculado ao IGDB/)).toBeInTheDocument();
  });

  it('se o jogo do IGDB já está na biblioteca, pergunta qual registro continua', async () => {
    const catalog = createFakeCatalog([{ ...ORIGINS, userGameId: 'ug-origins' }]);
    catalog.catalog.importExternal.mockResolvedValue({
      status: 'ok',
      gameId: 'game-origins',
      userGameId: 'ug-origins',
    });
    const { user, game, router } = setup({
      catalog,
      items: [MANUAL, libraryItem({ userGameId: 'ug-origins', title: 'Batman: Arkham Origins' })],
    });
    await user.click(await screen.findByRole('button', { name: /Ver o que muda com Batman/ }));
    await user.click(screen.getByRole('radio', { name: 'O que já é do catálogo' }));
    await user.click(screen.getByRole('button', { name: 'Vincular' }));

    await waitFor(() => {
      expect(game.game.mergeIntoCatalog).toHaveBeenCalledWith(
        expect.stringMatching(UUID_V7),
        'game-batman-manual',
        'game-origins',
        'ug-origins',
      );
    });
    await waitFor(() => {
      expect(router.state.location.pathname).toBe('/biblioteca/jogo/ug-origins');
    });
  });

  it('IGDB fora do ar ao confirmar: nada muda e o aviso explica', async () => {
    const catalog = createFakeCatalog([ORIGINS]);
    catalog.catalog.importExternal.mockResolvedValue({ status: 'unavailable', reason: 'unstable' });
    const { user, game } = setup({ catalog });
    await user.click(await screen.findByRole('button', { name: /Ver o que muda com Batman/ }));
    await user.click(screen.getByRole('button', { name: 'Vincular' }));

    expect(await screen.findByText(/O IGDB não respondeu. Nada mudou/)).toBeInTheDocument();
    expect(game.game.mergeIntoCatalog).not.toHaveBeenCalled();
  });

  it('"Não é nenhum desses" troca a sugestão pela busca no IGDB, já com o título (14.5)', async () => {
    const { user } = setup();
    await user.click(await screen.findByRole('button', { name: 'Não é nenhum desses' }));
    expect(screen.queryByText('Encontramos este jogo no IGDB — vincular?')).toBeNull();
    expect(await screen.findByRole('heading', { name: 'Procurar no IGDB' })).toBeInTheDocument();
  });

  it('IGDB indisponível: sem sugestão, a busca no IGDB continua à vista no topo', async () => {
    setup({
      catalog: createFakeCatalog([], {
        outcome: { status: 'unavailable', reason: 'unconfigured' },
      }),
    });
    expect(await screen.findByRole('heading', { name: 'Procurar no IGDB' })).toBeInTheDocument();
    expect(screen.queryByText('Encontramos este jogo no IGDB — vincular?')).toBeNull();
  });

  it('jogo de catálogo não recebe sugestão; o que veio do IGDB mostra a atribuição', async () => {
    const catalog = createFakeCatalog([ORIGINS]);
    setup({
      catalog,
      items: [libraryItem({ userGameId: 'ug-re4', title: 'Resident Evil 4' })],
      details: {
        'ug-re4': gameDetail({
          userGameId: 'ug-re4',
          externalLinks: [{ source: 'IGDB', url: 'https://www.igdb.com/games/resident-evil-4' }],
        }),
      },
      path: '/biblioteca/jogo/ug-re4',
    });
    expect(await screen.findByRole('link', { name: 'IGDB.com' })).toHaveAttribute(
      'href',
      'https://www.igdb.com/games/resident-evil-4',
    );
    expect(catalog.catalog.searchExternal).not.toHaveBeenCalled();
  });
});

describe('Configurações → Saúde das conexões', () => {
  it.each([
    ['available' as const, 'Funcionando'],
    ['unconfigured' as const, 'Sem credencial'],
    ['unstable' as const, 'Instável'],
  ])('IGDB %s → "%s", sem detalhes técnicos', async (status, label) => {
    const health: ConnectionHealth[] = [{ source: 'IGDB', status }];
    setup({ catalog: createFakeCatalog([], { health }), path: '/configuracoes/importar' });
    const list = await screen.findByRole('list', { name: 'Conexões' });
    expect(within(list).getByText(label)).toBeInTheDocument();
    expect(within(list).getByText('IGDB (catálogo de jogos)')).toBeInTheDocument();
  });

  it('erro ao consultar não afeta o resto das configurações', async () => {
    const catalog = createFakeCatalog();
    catalog.catalog.connectionsHealth.mockRejectedValue(new Error('falhou'));
    setup({ catalog, path: '/configuracoes/importar' });
    expect(
      await screen.findByText(/Não foi possível ver o estado das conexões agora/),
    ).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Importar e conectar' })).toBeInTheDocument();
  });
});
