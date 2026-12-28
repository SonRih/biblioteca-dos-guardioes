import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';

import { createFakeAuth, createFakeDependencies, SESSION_A } from '../features/testing/fake-auth';
import { createFakePrices } from '../features/testing/fake-prices';
import { createFakeStats, franchiseGamesFixture } from '../features/testing/fake-stats';
import { renderApp } from './test-utils';

describe('Franquias (ADR-088)', () => {
  it('em ordem alfabética, com progresso', async () => {
    const { auth } = createFakeAuth(SESSION_A);
    const { stats } = createFakeStats();
    renderApp('/franquias', createFakeDependencies(auth, {}, { stats }));
    expect(await screen.findByRole('heading', { level: 1, name: 'Franquias' })).toBeVisible();
    const names = (await screen.findAllByRole('heading', { level: 2 })).map(
      (item) => item.textContent,
    );
    expect(names).toEqual(["Assassin's Creed", 'Dead Rising']);

    const dr = screen.getByRole('article', { name: 'Dead Rising' });
    expect(within(dr).getByRole('progressbar')).toHaveAttribute('aria-valuenow', '33');
    expect(within(dr).getByText(/3 jogos · você tem 2 · 1 zerado/)).toBeVisible();
    expect(within(dr).getByText('Capcom')).toBeVisible();
    expect(screen.getByRole('article', { name: "Assassin's Creed" })).toHaveTextContent(
      'Concluída',
    );
  });

  const openDeadRising = async () => {
    const user = userEvent.setup();
    const { auth } = createFakeAuth(SESSION_A);
    const { stats } = createFakeStats();
    renderApp('/franquias', createFakeDependencies(auth, {}, { stats }));
    await user.click(await screen.findByRole('button', { name: 'Ver jogos de Dead Rising' }));
    const dialog = screen.getByRole('dialog', { name: 'Dead Rising' });
    await within(dialog).findByRole('button', { name: /Dead Rising 3/ });
    return { user, dialog, stats };
  };

  it('a janela mostra os jogos em cartões e filtra os que faltam', async () => {
    const { user, dialog } = await openDeadRising();
    expect(within(dialog).getByRole('button', { name: /Dead Rising 3.*Não tenho/ })).toBeVisible();
    await user.click(within(dialog).getByRole('button', { name: 'Não tenho 1' }));
    expect(
      within(dialog).queryByRole('button', { name: /Dead Rising 2010/ }),
    ).not.toBeInTheDocument();
    await user.keyboard('{Escape}');
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  it('jogo que não tenho: detalhes, aviso e como adicionar', async () => {
    const { user, dialog } = await openDeadRising();
    await user.click(within(dialog).getByRole('button', { name: /Dead Rising 3/ }));
    expect(within(dialog).getByRole('heading', { name: 'Dead Rising 3' })).toHaveFocus();
    expect(within(dialog).getByText('Você não tem este jogo')).toBeVisible();
    expect(within(dialog).getByText('PC, Xbox 360')).toBeVisible();
    expect(within(dialog).getByText('An open world zombie game.')).toHaveAttribute('lang', 'en');
    expect(within(dialog).getByRole('button', { name: 'Pôr na wishlist' })).toBeEnabled();
    await user.click(within(dialog).getByRole('button', { name: 'Adicionar à biblioteca' }));
    expect(within(dialog).getByRole('button', { name: 'Voltar' })).toBeVisible();
    expect(within(dialog).getByText('Status')).toBeVisible();
  });

  it('tira um jogo da franquia, devolve e volta ao automático (ADR-113)', async () => {
    const { user, dialog, stats } = await openDeadRising();
    await user.click(within(dialog).getByRole('button', { name: /Dead Rising 3/ }));
    await user.click(within(dialog).getByRole('button', { name: 'Tirar desta franquia' }));
    expect(stats.setFranchiseGame).toHaveBeenCalledWith(
      expect.any(String),
      { igdbGameId: '3', gameId: null },
      false,
    );
    expect(await within(dialog).findByRole('button', { name: 'Todos 3' })).toBeVisible();
    expect(screen.getByText('Dead Rising 3 saiu da franquia.')).toBeVisible();
  });

  it('jogo tirado não conta e pode voltar; qualquer outro pode entrar', async () => {
    const user = userEvent.setup();
    const { auth } = createFakeAuth(SESSION_A);
    const { stats } = createFakeStats();
    vi.mocked(stats.franchiseGames).mockResolvedValue(
      franchiseGamesFixture().map((game) =>
        game.igdb_game_id === '3' ? { ...game, hidden: true } : game,
      ),
    );
    renderApp('/franquias', createFakeDependencies(auth, {}, { stats }));
    await user.click(await screen.findByRole('button', { name: 'Ver jogos de Dead Rising' }));
    expect(await screen.findByRole('button', { name: 'Todos 2' })).toBeVisible();
    await user.click(screen.getByRole('button', { name: 'Devolver Dead Rising 3' }));
    expect(stats.setFranchiseGame).toHaveBeenCalledWith(
      expect.any(String),
      { igdbGameId: '3', gameId: null },
      true,
    );
    await user.click(screen.getByRole('button', { name: 'Voltar ao automático' }));
    expect(stats.resetFranchise).toHaveBeenCalled();
    await user.click(screen.getByRole('button', { name: 'Adicionar um jogo' }));
    expect(screen.getByRole('searchbox', { name: 'Buscar jogo' })).toBeVisible();
  });

  it('sem os detalhes, a janela mostra a lista básica', async () => {
    const user = userEvent.setup();
    const { auth } = createFakeAuth(SESSION_A);
    const { stats } = createFakeStats();
    vi.mocked(stats.franchiseGames).mockRejectedValue(new Error('fora do ar'));
    renderApp('/franquias', createFakeDependencies(auth, {}, { stats }));
    await user.click(await screen.findByRole('button', { name: 'Ver jogos de Dead Rising' }));
    expect(await screen.findByText(/Esta é a lista básica/)).toBeVisible();
    expect(screen.getByRole('button', { name: /Dead Rising 4.*Não tenho/ })).toBeVisible();
  });

  it('jogo que tenho: situação, edição e atalho para a Biblioteca', async () => {
    const { user, dialog } = await openDeadRising();
    await user.click(within(dialog).getByRole('button', { name: /Dead Rising 3/ }));
    await user.click(within(dialog).getByRole('button', { name: 'Anterior' }));
    expect(within(dialog).getByText(/Na sua biblioteca/)).toBeVisible();
    expect(
      within(dialog).getByText('Você tem a edição Dead Rising 2: Deluxe Edition.'),
    ).toBeVisible();
    expect(within(dialog).getByRole('link', { name: 'Abrir na biblioteca' })).toHaveAttribute(
      'href',
      '/biblioteca/jogo/ug-dr2',
    );
  });

  it('quando o IGDB não responde, avisa e deixa tentar de novo', async () => {
    const user = userEvent.setup();
    const { auth } = createFakeAuth(SESSION_A);
    const { stats } = createFakeStats();
    const { prices } = createFakePrices({
      refresh: [
        { status: 'error', code: 'source_unavailable' },
        { status: 'ok', updated: 0, remaining: 0, limited: false },
      ],
    });
    renderApp('/franquias', createFakeDependencies(auth, {}, { stats, prices }));
    expect(await screen.findByText(/Não consegui buscar as franquias/)).toBeVisible();
    await user.click(screen.getByRole('button', { name: 'Tentar de novo' }));
    await waitFor(() => {
      expect(screen.queryByText(/Não consegui buscar as franquias/)).not.toBeInTheDocument();
    });
    expect(prices.refresh).toHaveBeenLastCalledWith('franchises', true);
  });
});
