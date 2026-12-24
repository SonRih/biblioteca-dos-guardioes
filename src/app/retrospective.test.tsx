import { fireEvent, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';

import { retroWindowOpen, retroYearFor } from '../domain/stats/retrospective';
import { createFakeAuth, createFakeDependencies, SESSION_A } from '../features/testing/fake-auth';
import { createFakeLibrary } from '../features/testing/fake-library';
import { createFakeProgress } from '../features/testing/fake-progress';
import { createFakeStats, retrospectiveFixture } from '../features/testing/fake-stats';
import { renderApp } from './test-utils';

function setup(path: string, retro = retrospectiveFixture(2026)) {
  const { auth } = createFakeAuth(SESSION_A);
  const { library } = createFakeLibrary([], []);
  const { stats } = createFakeStats();
  stats.retrospective.mockResolvedValue(retro);
  const { progress } = createFakeProgress();
  const view = renderApp(path, createFakeDependencies(auth, {}, { library, stats, progress }));
  return { ...view, stats, progress };
}

describe('Retrospectiva (ADR-087)', () => {
  it('qual ano mostrar e quando a janela do presente está aberta', () => {
    expect(retroYearFor('2026-12-14')).toBe(2025);
    expect(retroYearFor('2026-12-15')).toBe(2026);
    expect(retroYearFor('2027-01-20')).toBe(2026);
    expect(retroWindowOpen(2026, '2026-12-14')).toBe(false);
    expect(retroWindowOpen(2026, '2026-12-15')).toBe(true);
    expect(retroWindowOpen(2026, '2027-01-31')).toBe(true);
    expect(retroWindowOpen(2026, '2027-02-01')).toBe(false);
  });

  it('cartões em ordem, com setas, e o presente aberto no final pelo servidor', async () => {
    const user = userEvent.setup();
    const { stats, progress } = setup('/retrospectiva/2026');
    expect(
      await screen.findByRole('heading', { level: 1, name: 'Sua retrospectiva 2026' }),
    ).toBeVisible();
    expect(stats.retrospective).toHaveBeenCalledWith(2026);

    await user.click(screen.getByRole('button', { name: 'Próximo' }));
    expect(screen.getByRole('heading', { level: 1, name: 'O marco do ano' })).toBeVisible();
    await user.keyboard('{ArrowRight}{ArrowRight}{ArrowRight}');
    expect(
      screen.getByRole('heading', { level: 1, name: 'A maior jornada com final' }),
    ).toBeVisible();
    expect(screen.getByRole('link', { name: 'Red Dead Redemption 2' })).toBeVisible();

    // Vai até o fim: o presente.
    for (let step = 0; step < 10; step += 1) {
      const next = screen.queryByRole('button', { name: 'Próximo' });
      if (!next) break;
      await user.click(next);
    }
    expect(screen.getByRole('heading', { level: 1, name: 'Seu presente de 2026' })).toBeVisible();
    await user.click(screen.getByRole('button', { name: 'Abrir o presente' }));
    expect(progress.claimYearGift).toHaveBeenCalledWith(2026);
    expect(await screen.findByText('Moldura Eclipse 2026')).toBeVisible();
    expect(screen.getByRole('link', { name: 'Equipar no perfil' })).toBeVisible();
  });

  it('tela cheia: toque nas laterais e arraste trocam de cena; links não', async () => {
    setup('/retrospectiva/2026');
    const opening = await screen.findByRole('heading', { name: 'Sua retrospectiva 2026' });
    expect(screen.queryByRole('navigation', { name: 'Áreas' })).toBeNull();

    fireEvent.click(opening, { clientX: window.innerWidth * 0.8 });
    const milestone = screen.getByRole('heading', { name: 'O marco do ano' });
    fireEvent.click(milestone, { clientX: 5 });
    expect(screen.getByRole('heading', { name: 'Sua retrospectiva 2026' })).toBeVisible();

    const drag = (from: number, to: number) => {
      const target = screen.getByRole('heading', { level: 1 });
      fireEvent.touchStart(target, { touches: [{ clientX: from, clientY: 100 }] });
      fireEvent.touchEnd(target, { changedTouches: [{ clientX: to, clientY: 110 }] });
    };
    drag(300, 100);
    drag(300, 100);
    expect(screen.getByRole('heading', { name: 'Seu gênero do ano' })).toBeVisible();
    drag(100, 300);
    expect(screen.getByRole('heading', { name: 'O marco do ano' })).toBeVisible();
  });

  it('sem conclusão no ano, explica como ganhar e não oferece o botão', async () => {
    const user = userEvent.setup();
    const base = retrospectiveFixture(2026);
    setup('/retrospectiva/2026', {
      ...base,
      longest_completion: null,
      longest_open_ended: null,
      best_rated: [],
      captures: { total: 0, items: [] },
      gift: { ...base.gift, eligible: false },
    });
    await screen.findByRole('heading', { level: 1, name: 'Sua retrospectiva 2026' });
    for (let step = 0; step < 10; step += 1) {
      const next = screen.queryByRole('button', { name: 'Próximo' });
      if (!next) break;
      await user.click(next);
    }
    expect(screen.getByText(/é de quem zerou pelo menos um jogo no ano/)).toBeVisible();
    expect(screen.queryByRole('button', { name: 'Abrir o presente' })).toBeNull();
  });
});
