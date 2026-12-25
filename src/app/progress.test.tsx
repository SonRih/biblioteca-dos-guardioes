import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';

import { formatXp, levelProgress, xpEntryReason } from '../domain/progress/xp';
import { createFakeAuth, createFakeDependencies, SESSION_A } from '../features/testing/fake-auth';
import { createFakeCollections } from '../features/testing/fake-collections';
import { createFakeProgress, xpEntry } from '../features/testing/fake-progress';
import { renderApp } from './test-utils';

const LEVEL_5 = { totalXp: 340, level: 5, levelXp: 240, nextLevelXp: 350 };

const HISTORY = [
  xpEntry({
    id: 'xp-3',
    kind: 'COMPENSATION',
    amount: -150,
    createdAt: '2026-10-21T18:00:00Z',
  }),
  xpEntry({
    id: 'xp-2',
    ruleKey: 'COLLECTION_CREATED',
    description: 'Lista criada',
    amount: 20,
    sourceType: 'collection',
    userGameId: null,
    label: 'No radar',
    createdAt: '2026-10-21T12:00:00Z',
  }),
  xpEntry({ id: 'xp-1', createdAt: '2026-10-20T15:00:00Z' }),
];

function setup(path: string) {
  const { auth } = createFakeAuth(SESSION_A);
  const fake = createFakeProgress(LEVEL_5, HISTORY);
  const { collections } = createFakeCollections([]);
  const view = renderApp(
    path,
    createFakeDependencies(auth, {}, { progress: fake.progress, collections }),
  );
  return { ...view, fake, collections, user: userEvent.setup() };
}

describe('XP (domínio)', () => {
  it('barra do nível atual e frases do histórico', () => {
    expect(levelProgress(LEVEL_5)).toEqual({ earned: 100, needed: 110, percent: 90 });
    expect(
      levelProgress({ totalXp: 99_990, level: 100, levelXp: 99_990, nextLevelXp: null }),
    ).toEqual({ earned: 0, needed: null, percent: 100 });
    expect(xpEntryReason(xpEntry())).toBe('Jogo zerado · Alan Wake');
    expect(xpEntryReason(xpEntry({ kind: 'RESTORATION' }))).toBe(
      'Jogo zerado · Alan Wake voltou da lixeira',
    );
    expect(xpEntryReason(xpEntry({ label: null }))).toBe('Jogo zerado · item removido');
    expect(
      xpEntryReason(
        xpEntry({
          ruleKey: 'LIBRARY_MILESTONE',
          description: 'Marco de tamanho da biblioteca',
          sourceType: 'library',
          userGameId: null,
          label: 'Sua biblioteca chegou a 100 jogos',
        }),
      ),
    ).toBe('Sua biblioteca chegou a 100 jogos');
    expect(formatXp(-150)).toBe('−150 XP');
    expect(formatXp(1500)).toBe('+1.500 XP');
  });
});

describe('Seu progresso (Fase 8A)', () => {
  it('cabeçalho mostra o nível e a barra, e leva a Seu progresso', async () => {
    const { user, router } = setup('/');
    const badge = await screen.findByRole('link', {
      name: 'Seu progresso. Nível 5: 100 de 110 XP para o nível 6',
    });
    expect(within(badge).getByRole('progressbar')).toHaveAttribute('aria-valuenow', '90');
    await user.click(badge);
    await waitFor(() => {
      expect(router.state.location.pathname).toBe('/progresso');
    });
  });

  it('página: nível, quanto falta e o histórico com a compensação da lixeira', async () => {
    setup('/progresso');
    expect(await screen.findByRole('heading', { name: 'Seu progresso' })).toBeVisible();
    expect(await screen.findByText('Faltam 10 XP para o nível 6.')).toBeVisible();
    const events = await screen.findByRole('list', { name: 'Eventos de XP' });
    const items = within(events).getAllByRole('listitem');
    expect(items).toHaveLength(3);
    expect(items[0]).toHaveTextContent('Jogo zerado · Alan Wake foi para a lixeira');
    expect(items[0]).toHaveTextContent('−150 XP');
    expect(within(events).getByRole('link', { name: /foi para a lixeira/ })).toHaveAttribute(
      'href',
      '/biblioteca/jogo/ug-alan',
    );
    expect(items[1]).toHaveTextContent('Lista criada · No radar');
    expect(within(events).queryByRole('link', { name: /No radar/ })).not.toBeInTheDocument();
    expect(items[2]).toHaveTextContent('+150 XP');
    // Sem moeda, ranking nem sequência diária (ADR-028).
    expect(screen.queryByText(/ranking|sequência|moedas?/i)).not.toBeInTheDocument();
  });

  it('vazio explica de onde vem o XP', async () => {
    const { auth } = createFakeAuth(SESSION_A);
    const fake = createFakeProgress();
    renderApp('/progresso', createFakeDependencies(auth, {}, { progress: fake.progress }));
    expect(await screen.findByRole('heading', { name: 'Nenhum XP ainda' })).toBeVisible();
  });

  it('perfil mostra o nível e o caminho para o histórico', async () => {
    setup('/perfil');
    expect(await screen.findByText('Nível 5', { selector: 'span' })).toBeVisible();
    expect(screen.getByRole('link', { name: 'Ver histórico de XP' })).toHaveAttribute(
      'href',
      '/progresso',
    );
    expect(screen.getByRole('link', { name: 'Ver todas as medalhas' })).toHaveAttribute(
      'href',
      '/medalhas',
    );
  });

  it('avisa ao subir de nível depois de uma escrita (o XP vem do servidor)', async () => {
    const { fake, collections, user } = setup('/colecoes');
    await screen.findByRole('link', { name: /Nível 5/ });
    fake.set({ totalXp: 360, level: 6, levelXp: 350, nextLevelXp: 480 });
    await user.click(await screen.findByRole('button', { name: 'Criar a lista No radar' }));
    await waitFor(() => {
      expect(collections.create).toHaveBeenCalled();
    });
    expect(await screen.findByText('Você chegou ao nível 6.')).toBeVisible();
    expect(screen.getByRole('button', { name: 'Ver progresso' })).toBeVisible();
  });
});
