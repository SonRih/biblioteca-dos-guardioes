import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';

import { describeActivity } from '../features/feed/describe';
import { createFakeAuth, createFakeDependencies, SESSION_A } from '../features/testing/fake-auth';
import { createFakeFeed, feedItem } from '../features/testing/fake-feed';
import { createFakeSocial, profileCard } from '../features/testing/fake-social';
import { renderApp } from './test-utils';

const EU = profileCard({ userId: 'user-eu', username: 'eu_exemplo', displayName: 'Você' });

const COMPLETION = feedItem({
  activityId: 'act-1',
  occurredAt: '2026-12-14T20:00:00Z',
  platformName: 'PC',
  mode: 'COOP_ONLINE',
});
const REPLAY = feedItem({
  activityId: 'act-2',
  occurredAt: '2026-12-13T20:00:00Z',
  type: 'REPLAY_COMPLETION',
  ordinal: 2,
  mode: 'COOP_ONLINE',
});
const MEDAL = feedItem({
  activityId: 'act-3',
  occurredAt: '2026-12-12T20:00:00Z',
  type: 'PLATFORM_ACHIEVEMENT',
  game: null,
  achievementName: 'Anfitrião',
  tier: 'BRONZE',
});
const LEVEL = feedItem({
  activityId: 'act-4',
  occurredAt: '2026-12-11T20:00:00Z',
  type: 'LEVEL_UP',
  game: null,
  level: 12,
  author: EU,
});
const DAILY = feedItem({
  activityId: 'act-5',
  occurredAt: '2026-12-10T20:00:00Z',
  type: 'GAME_ACHIEVEMENTS_DAILY',
  game: { id: 'game-hades', title: 'Hades', coverUrl: null },
  achievementCount: 8,
});

function setup(initial: Parameters<typeof createFakeFeed>[0] = {}, path = '/feed') {
  const { auth } = createFakeAuth(SESSION_A);
  const fake = createFakeFeed({ me: 'user-eu', ...initial });
  const social = createFakeSocial();
  const view = renderApp(
    path,
    createFakeDependencies(auth, {}, { feed: fake.feed, social: social.social }),
  );
  return { ...view, feed: fake.feed, user: userEvent.setup() };
}

describe('frases do feed (domínio)', () => {
  it('descreve cada tipo como na ADR-035', () => {
    expect(describeActivity(COMPLETION)).toBe('concluiu Far Cry 5');
    expect(describeActivity(REPLAY)).toBe('concluiu Far Cry 5 pela 2ª vez, em co-op online');
    expect(describeActivity(MEDAL)).toBe('conquistou Anfitrião Bronze');
    expect(describeActivity(LEVEL)).toBe('chegou ao nível 12');
    expect(describeActivity(DAILY)).toBe('desbloqueou 8 conquistas em Hades');
  });
});

describe('Feed (Fase 9C)', () => {
  it('subidas de nível do dia chegam como um card só, com o maior nível (9.1A)', async () => {
    setup({ items: [{ ...LEVEL, level: 4 }] });
    const list = await screen.findByRole('list', { name: 'Atividades' });
    const cards = within(list).getAllByRole('article');
    expect(cards).toHaveLength(1);
    expect(cards[0]).toHaveAccessibleName('Você chegou ao nível 4');
    expect(list).not.toHaveTextContent(/nível [23]\b/);
  });

  it('lista cards em ordem, com o que aconteceu e o contexto', async () => {
    setup({ items: [COMPLETION, REPLAY, MEDAL, LEVEL, DAILY] });
    const list = await screen.findByRole('list', { name: 'Atividades' });
    const cards = within(list).getAllByRole('article');
    expect(cards.map((card) => card.getAttribute('aria-label'))).toEqual([
      'Bruna (exemplo) concluiu Far Cry 5',
      'Bruna (exemplo) concluiu Far Cry 5 pela 2ª vez, em co-op online',
      'Bruna (exemplo) conquistou Anfitrião Bronze',
      'Você chegou ao nível 12',
      'Bruna (exemplo) desbloqueou 8 conquistas em Hades',
    ]);
    const context = within(screen.getByRole('article', { name: /concluiu Far Cry 5$/ })).getByRole(
      'list',
      { name: 'Contexto' },
    );
    expect(context).toHaveTextContent('PC');
    expect(context).toHaveTextContent('Co-op online');
    expect(
      within(screen.getByRole('article', { name: /conquistou Anfitrião/ })).getByRole('list', {
        name: 'Contexto',
      }),
    ).toHaveTextContent('Tier Bronze');
  });

  it('filtro "Só eu" e "Amigos"', async () => {
    const { feed, user } = setup({ items: [COMPLETION, LEVEL] });
    await screen.findByRole('list', { name: 'Atividades' });
    await user.click(screen.getByRole('radio', { name: 'Só eu' }));
    await waitFor(() => {
      expect(feed.list).toHaveBeenCalledWith('ME', null);
    });
    const list = await screen.findByRole('list', { name: 'Atividades' });
    await waitFor(() => {
      expect(within(list).getAllByRole('article')).toHaveLength(1);
    });
    expect(within(list).getByRole('article')).toHaveAccessibleName('Você chegou ao nível 12');
    await user.click(screen.getByRole('radio', { name: 'Amigos' }));
    await waitFor(() => {
      expect(feed.list).toHaveBeenCalledWith('FRIENDS', null);
    });
  });

  it('vazio explica que a biblioteca segue completa sem amigos', async () => {
    setup({ items: [] });
    expect(await screen.findByText('Nada por aqui ainda')).toBeVisible();
    expect(screen.getByText(/A biblioteca continua completa sem amigos/)).toBeVisible();
  });

  it('pagina: "Carregar mais" traz a próxima página', async () => {
    const { feed, user } = setup({ items: [COMPLETION, REPLAY, MEDAL], pageSize: 2 });
    const list = await screen.findByRole('list', { name: 'Atividades' });
    expect(within(list).getAllByRole('article')).toHaveLength(2);
    await user.click(screen.getByRole('button', { name: 'Carregar mais' }));
    await waitFor(() => {
      expect(within(list).getAllByRole('article')).toHaveLength(3);
    });
    expect(feed.list).toHaveBeenLastCalledWith('ALL', {
      before: REPLAY.occurredAt,
      beforeId: 'act-2',
    });
    expect(screen.queryByRole('button', { name: 'Carregar mais' })).toBeNull();
  });

  it('curte e descurte; o botão acompanha e o total vem do servidor', async () => {
    const { feed, user } = setup({ items: [COMPLETION] });
    const card = await screen.findByRole('article');
    await user.click(within(card).getByRole('button', { name: 'Curtir' }));
    expect(feed.react).toHaveBeenCalledWith('act-1', true);
    expect(await within(card).findByRole('button', { name: 'Descurtir' })).toHaveAttribute(
      'aria-pressed',
      'true',
    );
    expect(within(card).getByRole('button', { name: 'Descurtir' })).toHaveTextContent('Curtiu · 1');
    await user.click(within(card).getByRole('button', { name: 'Descurtir' }));
    expect(feed.react).toHaveBeenLastCalledWith('act-1', false);
  });

  it('comenta em texto puro e apaga', async () => {
    const { feed, user } = setup({ items: [COMPLETION] });
    const card = await screen.findByRole('article');
    await user.click(within(card).getByRole('button', { name: /Comentários/ }));
    await user.type(await within(card).findByLabelText('Comentar'), '  Parabéns! <b>x</b>  ');
    await user.click(within(card).getByRole('button', { name: 'Comentar' }));
    expect(feed.addComment).toHaveBeenCalledWith('act-1', 'Parabéns! <b>x</b>');
    const comments = await within(card).findByRole('list', { name: 'Comentários' });
    // Texto puro: o HTML aparece como texto, nunca vira elemento.
    expect(within(comments).getByText('Parabéns! <b>x</b>')).toBeVisible();
    expect(comments.querySelector('b')).toBeNull();
    await user.click(within(comments).getByRole('button', { name: 'Apagar comentário de Você' }));
    expect(feed.deleteComment).toHaveBeenCalledWith('c-1');
    await waitFor(() => {
      expect(within(card).queryByText('Parabéns! <b>x</b>')).toBeNull();
    });
  });

  it('abrir o feed zera o contador de novidades', async () => {
    const { feed } = setup({ items: [COMPLETION] });
    await screen.findByRole('article');
    await waitFor(() => {
      expect(feed.markSeen).toHaveBeenCalled();
    });
  });
});

describe('Feed: aviso e configurações', () => {
  it('quem não confirmou o feed vê um aviso único no Início e confirma', async () => {
    const { feed, user } = setup({ confirmed: false }, '/');
    const notice = await screen.findByRole('region', { name: 'Novo: o feed de atividades' });
    expect(within(notice).getByText(/Gerar uma atividade não é publicar/)).toBeVisible();
    expect(within(notice).getByRole('checkbox', { name: /Conclusões/ })).toBeChecked();
    expect(within(notice).getByRole('checkbox', { name: /Momentos/ })).not.toBeChecked();
    await user.click(within(notice).getByRole('checkbox', { name: /Subidas de nível/ }));
    await user.click(within(notice).getByRole('button', { name: 'Confirmar' }));
    expect(feed.savePreferences).toHaveBeenCalledWith(
      expect.objectContaining({ LEVEL_UP: false, COMPLETION: true, MOMENT: false }),
    );
    await waitFor(() => {
      expect(screen.queryByRole('region', { name: 'Novo: o feed de atividades' })).toBeNull();
    });
  });

  it('quem já confirmou não vê o aviso', async () => {
    setup({ confirmed: true }, '/');
    await screen.findByRole('heading', { level: 1, name: 'Início' });
    expect(screen.queryByRole('region', { name: 'Novo: o feed de atividades' })).toBeNull();
  });

  it('as mesmas escolhas ficam em Configurações', async () => {
    const { feed, user } = setup({ confirmed: true }, '/configuracoes/feed');
    const section = await screen.findByRole('region', { name: 'Feed' });
    await user.click(await within(section).findByRole('checkbox', { name: /Capturas/ }));
    await user.click(within(section).getByRole('button', { name: 'Salvar feed' }));
    expect(feed.savePreferences).toHaveBeenCalledWith(expect.objectContaining({ CAPTURE: true }));
    expect(await screen.findByText('Preferências do feed salvas.')).toBeVisible();
  });
});

describe('contador de novidades no menu', () => {
  it('mostra reações e comentários novos ao lado de Feed', async () => {
    const { auth } = createFakeAuth(SESSION_A);
    const social = createFakeSocial();
    social.social.counters.mockResolvedValue({
      pendingRequests: 0,
      pendingInvites: 0,
      feedNews: 3,
    });
    renderApp('/', createFakeDependencies(auth, {}, { social: social.social }));
    const nav = await screen.findByRole('navigation', { name: 'Áreas' });
    await userEvent.setup().click(await within(nav).findByRole('button', { name: /^Mais/ }));
    await waitFor(() => {
      expect(within(nav).getByRole('link', { name: /Feed/ })).toHaveTextContent(
        '3 novidades no feed',
      );
    });
  });
});
