import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';

import { groupFeed } from '../domain/feed/group';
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
      expect(feed.list).toHaveBeenCalledWith('ME', null, null);
    });
    const list = await screen.findByRole('list', { name: 'Atividades' });
    await waitFor(() => {
      expect(within(list).getAllByRole('article')).toHaveLength(1);
    });
    expect(within(list).getByRole('article')).toHaveAccessibleName('Você chegou ao nível 12');
    await user.click(screen.getByRole('radio', { name: 'Amigos' }));
    await waitFor(() => {
      expect(feed.list).toHaveBeenCalledWith('FRIENDS', null, null);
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
    expect(feed.list).toHaveBeenLastCalledWith(
      'ALL',
      { before: REPLAY.occurredAt, beforeId: 'act-2' },
      null,
    );
    expect(screen.queryByRole('button', { name: 'Carregar mais' })).toBeNull();
  });

  it('curte e descurte; o botão acompanha e o total vem do servidor', async () => {
    const { feed, user } = setup({ items: [COMPLETION] });
    const card = await screen.findByRole('article');
    await user.click(within(card).getByRole('button', { name: /^Curtir/ }));
    expect(feed.react).toHaveBeenCalledWith('act-1', true);
    expect(await within(card).findByRole('button', { name: /^Curtiu/ })).toHaveAttribute(
      'aria-pressed',
      'true',
    );
    expect(within(card).getByRole('button', { name: /^Curtiu/ })).toHaveTextContent('Curtiu · 1');
    await user.click(within(card).getByRole('button', { name: /^Curtiu/ }));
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

describe('Comunidade (ADR-111)', () => {
  it('publica um texto e apaga a própria publicação', async () => {
    const { feed, user } = setup({ me: SESSION_A.userId, items: [] });
    await user.type(await screen.findByLabelText('Escreva para os seus amigos'), '  Bora jogar?  ');
    await user.click(screen.getByRole('button', { name: 'Publicar' }));
    expect(feed.publish).toHaveBeenCalledWith(
      expect.objectContaining({ body: 'Bora jogar?', userGameId: null, captureId: null }),
    );
    const card = await screen.findByRole('article', { name: 'Você publicou' });
    expect(within(card).getByText('Bora jogar?')).toBeVisible();
    await user.click(within(card).getByRole('button', { name: 'Apagar' }));
    await user.click(screen.getByRole('button', { name: 'Apagar publicação' }));
    await waitFor(() => {
      expect(screen.queryByRole('article')).toBeNull();
    });
  });

  it('mostra imagem, nota, último comentário e quando os amigos não veem', async () => {
    setup({
      items: [
        {
          ...COMPLETION,
          rating: 9,
          durationSeconds: 7200,
          friendsSee: false,
          commentCount: 1,
          image: { url: 'https://exemplo.test/a.png', caption: 'O final' },
          lastComment: { body: 'Boa!', createdAt: '2026-12-14T21:00:00Z', author: EU },
        },
      ],
    });
    const card = await screen.findByRole('article');
    expect(card).toHaveTextContent('Só você vê');
    expect(card).toHaveTextContent('9nota');
    expect(card).toHaveTextContent('Boa!');
    expect(within(card).getByRole('img', { name: 'O final' })).toBeVisible();
  });

  it('capturas e análises têm abas próprias', async () => {
    const author = profileCard();
    const { user } = setup({
      captures: [
        {
          id: 'c1',
          createdAt: '2026-12-14T20:00:00Z',
          author,
          gameTitle: 'Hades',
          caption: 'Fuga',
          url: 'https://exemplo.test/a.png',
          thumbUrl: 'https://exemplo.test/a.png',
        },
      ],
      reviews: [
        {
          id: 'r1',
          author,
          gameTitle: 'Celeste',
          coverUrl: null,
          bannerUrl: null,
          rating: 10,
          masterpiece: true,
          review: 'Difícil e gentil.',
          completionCount: 2,
          playtimeSeconds: 36000,
        },
      ],
    });
    await user.click(await screen.findByRole('link', { name: 'Capturas' }));
    await user.click(await screen.findByRole('button', { name: /Ampliar Fuga, Hades/ }));
    expect(screen.getByRole('dialog', { name: 'Hades' })).toBeVisible();
    await user.keyboard('{Escape}');
    await user.click(screen.getByRole('link', { name: 'Análises' }));
    const review = await screen.findByRole('article', { name: /Análise de Celeste/ });
    expect(review).toHaveTextContent('10+');
    expect(review).toHaveTextContent('Difícil e gentil.');
    expect(review).toHaveTextContent('zerou 2 vezes');
  });

  it('filtra a atividade por tipo (ADR-115)', async () => {
    const { feed, user } = setup({ items: [COMPLETION, MEDAL] });
    expect(await screen.findAllByRole('article')).toHaveLength(2);
    await user.click(screen.getByRole('button', { name: 'Conquistas' }));
    await waitFor(() => {
      expect(screen.getAllByRole('article')).toHaveLength(1);
    });
    expect(feed.list).toHaveBeenLastCalledWith(
      'ALL',
      null,
      expect.arrayContaining(['PLATFORM_ACHIEVEMENT', 'LEVEL_UP']),
    );
    await user.click(screen.getByRole('button', { name: 'Jogos' }));
    expect(await screen.findByText('Nada deste tipo por enquanto.')).toBeVisible();
  });

  it('filtra análises por nota e por jogo, e limpa (ADR-115)', async () => {
    const { feed, user } = setup(
      {
        reviews: [10, 5].map((rating) => ({
          id: `r-${String(rating)}`,
          author: profileCard(),
          gameTitle: `Jogo nota ${String(rating)}`,
          coverUrl: null,
          bannerUrl: null,
          rating,
          masterpiece: false,
          review: 'Texto.',
          completionCount: 0,
          playtimeSeconds: 0,
        })),
      },
      '/feed?aba=analises',
    );
    expect(await screen.findAllByRole('article')).toHaveLength(2);
    await user.selectOptions(screen.getByRole('combobox', { name: 'Nota' }), '9');
    await waitFor(() => {
      expect(screen.getAllByRole('article')).toHaveLength(1);
    });
    await user.type(screen.getByRole('searchbox', { name: 'Jogo' }), 'hades');
    await waitFor(() => {
      expect(feed.reviews).toHaveBeenLastCalledWith(
        'ALL',
        null,
        expect.objectContaining({ query: 'hades', minRating: 9 }),
      );
    });
    await user.click(screen.getByRole('button', { name: 'Limpar' }));
    await waitFor(() => {
      expect(screen.getAllByRole('article')).toHaveLength(2);
    });
  });

  it('jogos adicionados no mesmo dia viram um cartão só', () => {
    const added = (id: string, occurredAt: string, author = EU) =>
      feedItem({ activityId: id, type: 'GAME_ADDED', occurredAt, author });
    const days = groupFeed([
      added('a', '2026-12-14T18:00:00Z'),
      feedItem({ activityId: 'x', occurredAt: '2026-12-14T17:00:00Z' }),
      added('b', '2026-12-14T16:00:00Z'),
      added('c', '2026-12-14T15:30:00Z', profileCard()),
      added('d', '2026-12-12T15:00:00Z'),
    ]);
    expect(days.map((day) => day.entries.map((entry) => entry.kind))).toEqual([
      ['added', 'item', 'item'],
      ['item'],
    ]);
  });
});

describe('Feed: aviso e configurações', () => {
  it('quem não confirmou o feed vê um aviso único no Início e confirma', async () => {
    const { feed, user } = setup({ confirmed: false }, '/');
    const notice = await screen.findByRole('region', { name: 'Novo: o feed de atividades' });
    expect(within(notice).getByText(/Marque o que pode aparecer/)).toBeVisible();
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
    const section = await screen.findByRole('region', {
      name: 'O que seus amigos veem na atividade',
    });
    await user.click(await within(section).findByRole('checkbox', { name: /Capturas/ }));
    await user.click(within(section).getByRole('button', { name: 'Salvar' }));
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
      expect(within(nav).getByRole('link', { name: /Comunidade/ })).toHaveTextContent(
        '3 novidades na comunidade',
      );
    });
  });
});
