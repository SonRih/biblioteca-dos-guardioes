import { screen, within } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import { describeTier, nextTier, tierProgress } from '../domain/progress/achievements';
import { createFakeAuth, createFakeDependencies, SESSION_A } from '../features/testing/fake-auth';
import { achievement, createFakeProgress } from '../features/testing/fake-progress';
import { renderApp } from './test-utils';

const ZERADOR = achievement({
  key: 'ZERADOR',
  name: 'Zerador',
  description: 'Zerou {n} {jogo|jogos}',
  icon: 'zerador',
  value: 7,
  tiers: [
    { tier: 'BRONZE', threshold: 1, unlockedAt: '2026-10-01T12:00:00Z', unlockId: 'u-z-b' },
    { tier: 'SILVER', threshold: 10, unlockedAt: null, unlockId: null },
    { tier: 'GOLD', threshold: 30, unlockedAt: null, unlockId: null },
  ],
});
const SQUAD = achievement();
const FOTOGRAFO = achievement({
  key: 'FOTOGRAFO',
  name: 'Fotógrafo',
  description: 'Guardou {n} {captura|capturas}',
  icon: 'fotografo',
  value: 1,
  tiers: [
    { tier: 'BRONZE', threshold: 3, unlockedAt: null, unlockId: null },
    { tier: 'SILVER', threshold: 25, unlockedAt: null, unlockId: null },
    { tier: 'GOLD', threshold: 100, unlockedAt: null, unlockId: null },
  ],
});

function setup(list = [ZERADOR, SQUAD, FOTOGRAFO]) {
  const { auth } = createFakeAuth(SESSION_A);
  const fake = createFakeProgress(undefined, [], list);
  return renderApp('/medalhas', createFakeDependencies(auth, {}, { progress: fake.progress }));
}

describe('medalhas (domínio)', () => {
  it('descreve o tier com concordância e calcula o progresso até o próximo', () => {
    expect(describeTier('Zerou {n} {jogo|jogos} em co-op', 1)).toBe('Zerou 1 jogo em co-op');
    expect(describeTier('Zerou {n} {jogo|jogos} em co-op', 15)).toBe('Zerou 15 jogos em co-op');
    expect(nextTier(ZERADOR)?.tier).toBe('SILVER');
    expect(tierProgress(ZERADOR)).toEqual({ value: 7, threshold: 10, percent: 70 });
    // Valor atual menor que um tier já obtido (critério deixou de valer): a medalha fica.
    expect(tierProgress({ ...SQUAD, value: 0 })).toEqual({ value: 0, threshold: 5, percent: 0 });
    const complete = {
      ...SQUAD,
      tiers: SQUAD.tiers.map((tier) => ({ ...tier, unlockedAt: '2026-10-01T00:00:00Z' })),
    };
    expect(tierProgress(complete)).toBeNull();
  });
});

describe('Medalhas (Fase 8B)', () => {
  it('obtidas com tier, descrição e data; por obter com progresso', async () => {
    setup();
    const earned = await screen.findByRole('region', { name: 'Obtidas (2)' });
    const zerador = within(earned).getByRole('article', { name: 'Zerador Bronze' });
    expect(zerador).toHaveTextContent('Zerou 1 jogo');
    expect(zerador).toHaveTextContent('Desde');
    expect(within(zerador).getByRole('progressbar', { name: 'Prata: 7 de 10' })).toHaveAttribute(
      'aria-valuenow',
      '7',
    );
    expect(zerador).toHaveTextContent('Próximo: Prata · 7 de 10');
    expect(within(earned).getByRole('article', { name: 'Squad Bronze' })).toHaveTextContent(
      'Zerou 1 jogo em co-op',
    );

    const pending = screen.getByRole('region', { name: 'Por obter (1)' });
    const photo = within(pending).getByRole('article', { name: 'Fotógrafo' });
    expect(photo).toHaveTextContent('Por obter: Guardou 3 capturas');
    expect(photo).toHaveTextContent('1 de 3');
  });

  it('mostra só o maior tier obtido; os menores ficam no histórico', async () => {
    setup([
      achievement({
        value: 6,
        tiers: [
          { tier: 'BRONZE', threshold: 1, unlockedAt: '2026-10-20T15:00:00Z', unlockId: 'u-s-b' },
          { tier: 'SILVER', threshold: 5, unlockedAt: '2026-11-02T15:00:00Z', unlockId: 'u-s-s' },
          { tier: 'GOLD', threshold: 15, unlockedAt: null, unlockId: null },
        ],
      }),
    ]);
    const earned = await screen.findByRole('region', { name: 'Obtidas (1)' });
    expect(within(earned).getAllByRole('article')).toHaveLength(1);
    const squad = within(earned).getByRole('article', { name: 'Squad Prata' });
    expect(squad).toHaveTextContent('Histórico: Bronze em');
    expect(within(earned).queryByRole('article', { name: 'Squad Bronze' })).toBeNull();
  });

  it('separa das conquistas do jogo e explica quando ainda não há nenhuma', async () => {
    setup([FOTOGRAFO]);
    expect(await screen.findByText(/A primeira costuma vir/)).toBeVisible();
    expect(screen.getByText(/As conquistas de cada jogo ficam na página do jogo/)).toBeVisible();
  });
});
