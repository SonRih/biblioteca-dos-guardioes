import { fireEvent, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';

import { yearGiftSchema } from '../domain/stats/gift';
import { retroWindowOpen, retroYearFor } from '../domain/stats/retrospective';
import { createFakeAuth, createFakeDependencies, SESSION_A } from '../features/testing/fake-auth';
import { createFakeLibrary } from '../features/testing/fake-library';
import { createFakeProgress } from '../features/testing/fake-progress';
import { createFakeStats, retrospectiveFixture } from '../features/testing/fake-stats';
import { wrapText } from '../shared/share/canvas';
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

/** Avança com o teclado até a cena com este título. */
async function goTo(user: ReturnType<typeof userEvent.setup>, title: string) {
  for (let step = 0; step < 20 && !screen.queryByRole('heading', { name: title }); step += 1) {
    await user.keyboard('{ArrowRight}');
  }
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

  it('o jogo do ano conta o tempo até zerar, e a trilha dele abre fora daqui (ADR-101)', async () => {
    const retro = retrospectiveFixture(2026);
    retro.recap.year_games = [
      { user_game_id: 'ug-jc3', title: 'Just Cause 3', cover_url: null, value: 30 * 3600 },
      { user_game_id: 'ug-b2', title: 'Borderlands 2', cover_url: null, value: 3600 },
    ];
    setup('/retrospectiva/2026?cena=mais-jogado', retro);
    expect(await screen.findByRole('link', { name: 'Just Cause 3' })).toBeVisible();
    const music = screen.getByRole('link', { name: 'Ouvir a trilha do jogo' });
    expect(music).toHaveAttribute('href', expect.stringContaining('Just%20Cause%203%20soundtrack'));
    expect(music).toHaveAttribute('target', '_blank');
    expect(screen.getByRole('button', { name: 'Música' })).toHaveAttribute('aria-pressed', 'false');
  });

  it('cartões em ordem, com setas, e o presente aberto no final pelo servidor', async () => {
    const user = userEvent.setup();
    const { stats, progress } = setup('/retrospectiva/2026');
    expect(
      await screen.findByRole('heading', { level: 1, name: 'Sua retrospectiva 2026' }),
    ).toBeVisible();
    expect(stats.retrospective).toHaveBeenCalledWith(2026);

    await user.click(screen.getByRole('button', { name: 'Reviver minha jornada' }));
    expect(screen.getByRole('heading', { level: 1, name: 'O marco do ano' })).toBeVisible();
    // Pelo índice, direto ao capítulo; Esc fecha só o índice.
    await user.click(screen.getByRole('button', { name: 'Capítulos: Sua jornada' }));
    await user.keyboard('{Escape}');
    expect(screen.queryByRole('navigation', { name: 'Capítulos' })).toBeNull();
    await user.click(screen.getByRole('button', { name: 'Capítulos: Sua jornada' }));
    await user.click(screen.getByRole('button', { name: 'A maior jornada com final' }));
    expect(
      screen.getByRole('heading', { level: 1, name: 'A maior jornada com final' }),
    ).toBeVisible();
    expect(screen.getByRole('link', { name: 'Red Dead Redemption 2' })).toBeVisible();

    // Segue até o presente.
    await goTo(user, 'Seu presente de 2026');
    expect(screen.getByRole('heading', { level: 1, name: 'Seu presente de 2026' })).toBeVisible();
    expect(screen.getByText('Baú de prata')).toBeVisible();
    expect(screen.getByText(/2 prêmios para você, no estilo Especialista/)).toBeVisible();
    await user.click(screen.getByRole('button', { name: 'Abrir o baú' }));
    expect(progress.claimYearGift).toHaveBeenCalledWith(2026);
    // A carta sai primeiro; depois, um prêmio por vez.
    expect(await screen.findByText('Sua carta de 2026')).toBeVisible();
    await user.click(screen.getByRole('button', { name: 'Tirar o primeiro prêmio (2 no baú)' }));
    expect(screen.getAllByText('Especialista de 2026')[0]).toBeVisible();
    expect(screen.queryByText('Moldura Mostrador Solar 2026')).toBeNull();
    await user.click(screen.getByRole('button', { name: 'Tirar mais um' }));
    expect(screen.getByText('Moldura Mostrador Solar 2026')).toBeVisible();
    await user.click(screen.getByRole('button', { name: 'Ver tudo junto' }));
    expect(screen.getByRole('heading', { name: 'O que o seu 2026 rendeu' })).toBeVisible();
    expect(screen.getByText(/Faltam 2 metas para o baú de ouro/)).toBeVisible();
    expect(screen.getByRole('button', { name: 'Usar tudo agora' })).toBeVisible();
    await user.click(screen.getByRole('button', { name: 'Próximo' }));
    expect(screen.getByRole('heading', { name: 'Até a próxima aventura' })).toBeVisible();
    await user.click(screen.getByRole('button', { name: 'Rever do começo' }));
    expect(screen.getByRole('heading', { name: 'Sua retrospectiva 2026' })).toBeVisible();
  });

  it('abre direto na cena pedida e leva aos números sem passar pela história', async () => {
    const user = userEvent.setup();
    setup('/retrospectiva/2026?cena=cartao');
    expect(await screen.findByRole('heading', { name: 'Leve o seu ano com você' })).toBeVisible();
    await user.click(screen.getByRole('button', { name: /^Capítulos/ }));
    expect(screen.getByRole('link', { name: 'Ver só os números' })).toHaveAttribute(
      'href',
      '/estatisticas/ano/2026',
    );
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
    drag(300, 100);
    expect(screen.getByRole('heading', { name: 'Seu gênero do ano' })).toBeVisible();
    drag(100, 300);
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
    await goTo(user, 'Seu presente de 2026');
    expect(screen.getByText(/é de quem zerou pelo menos um jogo no ano/)).toBeVisible();
    expect(screen.queryByRole('button', { name: 'Abrir o baú' })).toBeNull();
  });

  it('quem já abriu revê a abertura sem resgatar de novo; servidor antigo também funciona', async () => {
    const user = userEvent.setup();
    const base = retrospectiveFixture(2026);
    const old = yearGiftSchema.parse({
      year: 2026,
      opens_on: '2026-12-15',
      closes_on: '2027-01-31',
      window_open: true,
      eligible: true,
      claimed: true,
      items: base.gift.items.map(({ id, key, type, name, asset_ref }) => ({
        id,
        key,
        type,
        name,
        asset_ref,
      })),
    });
    const { progress } = setup('/retrospectiva/2026', { ...base, gift: old });
    await screen.findByRole('heading', { level: 1, name: 'Sua retrospectiva 2026' });
    await goTo(user, 'Seu presente de 2026');
    expect(screen.getByText('Baú do ano')).toBeVisible();
    await user.click(screen.getByRole('button', { name: 'Abrir de novo' }));
    expect(await screen.findByText('Sua carta de 2026')).toBeVisible();
    expect(progress.claimYearGift).not.toHaveBeenCalled();
  });

  it('os cartões para compartilhar dizem em texto o que a imagem mostra (ADR-090)', async () => {
    const user = userEvent.setup();
    setup('/retrospectiva/2026');
    await screen.findByRole('heading', { level: 1, name: 'Sua retrospectiva 2026' });
    await goTo(user, 'Leve o seu ano com você');
    expect(screen.getByRole('img', { name: /Jogos zerados: 3/ })).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Zerados' }));
    expect(
      screen.getByRole('img', { name: /zerados de 2026: Alan Wake, Just Cause 3/ }),
    ).toBeInTheDocument();
  });

  it('sem registro no ano anterior, não compara', async () => {
    const user = userEvent.setup();
    const base = retrospectiveFixture(2026);
    const completions = { ...base.recap.previous.completions, total: 0, unique_games: 0 };
    setup('/retrospectiva/2026', {
      ...base,
      recap: { ...base.recap, previous: { ...base.recap.previous, completions } },
    });
    await screen.findByRole('heading', { level: 1, name: 'Sua retrospectiva 2026' });
    await user.keyboard('{ArrowRight}');
    expect(screen.queryByText(/2025/)).toBeNull();
  });

  it('texto longo do cartão quebra em linhas e termina com reticências', () => {
    const measure = (value: string) => value.length;
    expect(wrapText(measure, 'um dois tres', 7, 2)).toEqual(['um dois', 'tres']);
    expect(wrapText(measure, 'um dois tres quatro', 7, 2)).toEqual(['um dois', 'tres…']);
    expect(wrapText(measure, 'extraordinario', 6, 1)).toEqual(['extra…']);
  });
});
