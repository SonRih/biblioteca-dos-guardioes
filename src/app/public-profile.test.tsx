import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';

import type { HallGame } from '../domain/journey/hall-of-fame';
import type { PublicLibraryGame } from '../domain/ports/public-profile-port';

import type { PublicProfile } from '../domain/profile/types';
import { createFakeAccount, makeAccount } from '../features/testing/fake-account';
import { createFakeAuth, createFakeDependencies, SESSION_A } from '../features/testing/fake-auth';
import { createFakePublicProfiles } from '../features/testing/fake-public-profile';
import { createFakeSocial, profileCard } from '../features/testing/fake-social';
import { heatmapFixture, overviewFixture } from '../features/testing/fake-stats';
import { renderApp } from './test-utils';

const BRUNO_PUBLIC: PublicProfile = {
  id: 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb',
  username: 'bruno',
  displayName: 'Bruno Lima',
  avatarPath: null,
  bio: { visible: true, text: 'Zero tudo da Soulsborne.' },
};
const BRUNO_PRIVATE_CARD: PublicProfile = { ...BRUNO_PUBLIC, bio: { visible: false } };

describe('perfil público', () => {
  it('perfil visível: cartão, bio e seções reservadas discretas', async () => {
    const { auth } = createFakeAuth(null);
    const profiles = createFakePublicProfiles({ session: { bruno: BRUNO_PUBLIC } });
    renderApp('/u/bruno', createFakeDependencies(auth, {}, { publicProfile: profiles.port }));

    expect(
      await screen.findByRole('heading', { level: 1, name: 'Bruno Lima' }),
    ).toBeInTheDocument();
    expect(screen.getByText('@bruno')).toBeInTheDocument();
    expect(screen.getByRole('img', { name: 'Avatar de Bruno Lima' })).toHaveTextContent('BL');
    expect(screen.getByText('Zero tudo da Soulsborne.')).toBeInTheDocument();
    const sections = screen.getByRole('list', { name: 'Outras seções' });
    expect(within(sections).getByText('Nada para mostrar aqui ainda.')).toBeInTheDocument();
    expect(
      within(sections).getByText('Bruno Lima ainda não escolheu medalhas para a vitrine.'),
    ).toBeInTheDocument();
    // Seção aberta e sem jogos: vazio de verdade, dito com clareza (Fase 13.1B).
    expect(
      await screen.findByText('Bruno Lima ainda não tem jogos na biblioteca.'),
    ).toBeInTheDocument();
    expect(document.title).toContain('Bruno Lima (@bruno)');
  });

  it('perfil privado para quem tem conta: só o cartão e o aviso', async () => {
    const { auth } = createFakeAuth(SESSION_A);
    const profiles = createFakePublicProfiles({ session: { bruno: BRUNO_PRIVATE_CARD } });
    renderApp('/u/bruno', createFakeDependencies(auth, {}, { publicProfile: profiles.port }));

    expect(
      await screen.findByRole('heading', { level: 1, name: 'Bruno Lima' }),
    ).toBeInTheDocument();
    expect(screen.getByRole('note')).toHaveTextContent('Este perfil é privado.');
    expect(screen.queryByText('Zero tudo da Soulsborne.')).toBeNull();
    expect(screen.queryByRole('list', { name: 'Outras seções' })).toBeNull();
    expect(screen.getByRole('link', { name: 'Abrir minha biblioteca' })).toBeInTheDocument();
  });

  it('sem retorno da RLS: mesma resposta para inexistente e privado', async () => {
    const { auth } = createFakeAuth(null);
    const profiles = createFakePublicProfiles();
    renderApp('/u/bruno', createFakeDependencies(auth, {}, { publicProfile: profiles.port }));

    expect(
      await screen.findByRole('heading', { level: 1, name: 'Perfil não disponível' }),
    ).toBeInTheDocument();
    expect(
      screen.getByText('Esse perfil não existe ou não está visível para você.'),
    ).toBeInTheDocument();
    expect(profiles.port.getProfile).toHaveBeenCalledWith('bruno', 'session');
  });

  it('username inválido nem consulta o servidor', async () => {
    const { auth } = createFakeAuth(null);
    const profiles = createFakePublicProfiles();
    renderApp('/u/a', createFakeDependencies(auth, {}, { publicProfile: profiles.port }));

    expect(
      await screen.findByRole('heading', { name: 'Perfil não disponível' }),
    ).toBeInTheDocument();
    expect(profiles.port.getProfile).not.toHaveBeenCalled();
  });

  it('pré-visualização consulta como visitante sem conta', async () => {
    const { auth } = createFakeAuth(SESSION_A);
    const profiles = createFakePublicProfiles({
      session: { alice: { ...BRUNO_PUBLIC, id: SESSION_A.userId, username: 'alice' } },
      anonymous: { alice: null },
    });
    renderApp(
      '/u/alice?como=visitante',
      createFakeDependencies(auth, {}, { publicProfile: profiles.port }),
    );

    await waitFor(() => {
      expect(screen.getByRole('status')).toHaveTextContent('Pré-visualização');
    });
    expect(
      await screen.findByText('Visitantes sem conta não veem este perfil: ele não está público.'),
    ).toBeInTheDocument();
    expect(profiles.port.getProfile).toHaveBeenCalledWith('alice', 'anonymous');
    expect(profiles.port.getProfile).not.toHaveBeenCalledWith('alice', 'session');
  });

  it('o dono vê um atalho para editar', async () => {
    const { auth } = createFakeAuth(SESSION_A);
    const profiles = createFakePublicProfiles({
      session: { alice: { ...BRUNO_PUBLIC, id: SESSION_A.userId, username: 'alice' } },
    });
    renderApp('/u/alice', createFakeDependencies(auth, {}, { publicProfile: profiles.port }));

    expect(await screen.findByText(/Este é o seu perfil/)).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Editar perfil' })).toHaveAttribute(
      'href',
      '/configuracoes/perfil',
    );
    expect(screen.getByRole('link', { name: 'Voltar ao meu perfil' })).toHaveAttribute(
      'href',
      '/perfil',
    );
  });
});

describe('painel "Seu perfil público"', () => {
  it('explica quem vê o quê e leva ao perfil público e à pré-visualização', async () => {
    const { auth } = createFakeAuth(SESSION_A);
    const account = createFakeAccount(makeAccount());
    renderApp(
      '/configuracoes/privacidade',
      createFakeDependencies(auth, {}, { account: account.account }),
    );

    expect(await screen.findByRole('heading', { name: 'Seu perfil público' })).toBeInTheDocument();
    expect(screen.getByText('nada (o perfil não aparece)')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Ver meu perfil público' })).toHaveAttribute(
      'href',
      '/u/alice',
    );
    expect(screen.getByRole('link', { name: 'Visitante (sem conta)' })).toHaveAttribute(
      'href',
      '/u/alice?como=visitante',
    );
    expect(screen.getByRole('link', { name: 'Amigo' })).toHaveAttribute(
      'href',
      '/u/alice?como=amigo',
    );
  });
});

describe('perfil público: estatísticas (Fase 6C, ADR-046)', () => {
  it('com Estatísticas visível para o visitante: números do ano e mapa de atividade', async () => {
    const { auth } = createFakeAuth(null);
    const profiles = createFakePublicProfiles(
      { session: { bruno: BRUNO_PUBLIC } },
      {
        session: { [BRUNO_PUBLIC.id]: { overview: overviewFixture(), heatmap: heatmapFixture() } },
      },
    );
    renderApp('/u/bruno', createFakeDependencies(auth, {}, { publicProfile: profiles.port }));

    const year = new Date().getFullYear();
    expect(
      await screen.findByRole('heading', { name: `Estatísticas de ${String(year)}` }),
    ).toBeVisible();
    expect(screen.getByLabelText(`Números de ${String(year)}`)).toHaveTextContent('42 h');
    expect(screen.getByRole('figure', { name: /Atividade em/ })).toBeVisible();
    const sections = screen.getByRole('list', { name: 'Outras seções' });
    expect(within(sections).queryByText('Estatísticas')).toBeNull();
  });

  it('com "Só eu" (o banco nega): nenhuma estatística, só o espaço reservado', async () => {
    const { auth } = createFakeAuth(null);
    const profiles = createFakePublicProfiles({ session: { bruno: BRUNO_PUBLIC } });
    renderApp('/u/bruno', createFakeDependencies(auth, {}, { publicProfile: profiles.port }));

    await screen.findByRole('heading', { level: 1, name: 'Bruno Lima' });
    await waitFor(() => {
      expect(profiles.port.getStats).toHaveBeenCalledWith(
        BRUNO_PUBLIC.id,
        expect.any(Number),
        'session',
      );
    });
    expect(screen.queryByRole('heading', { name: /Estatísticas de/ })).toBeNull();
    const sections = screen.getByRole('list', { name: 'Outras seções' });
    expect(within(sections).getByText('Estatísticas')).toBeInTheDocument();
  });
});

describe('perfil público: wishlist (Fase 7B, ADR-048)', () => {
  it('mostra só os jogos visíveis, sem preços; nada visível, nada aparece', async () => {
    const { auth } = createFakeAuth(null);
    const profiles = createFakePublicProfiles(
      { session: { bruno: BRUNO_PUBLIC } },
      {},
      {
        session: {
          [BRUNO_PUBLIC.id]: [
            {
              id: 'w1',
              title: 'Grand Theft Auto VI',
              coverUrl: null,
              firstRelease: { date: '2099-01-01', precision: 'YEAR' },
            },
          ],
        },
      },
    );
    renderApp('/u/bruno', createFakeDependencies(auth, {}, { publicProfile: profiles.port }));
    const section = await screen.findByRole('region', { name: 'Wishlist' });
    expect(
      within(section).getByText('Grand Theft Auto VI', { selector: 'li > span' }),
    ).toBeVisible();
    expect(within(section).getByText('Lança em 2099')).toBeVisible();
    expect(within(section).queryByText(/R\$/)).toBeNull();
  });

  it('sem itens visíveis, a seção diz que está vazia', async () => {
    const { auth } = createFakeAuth(null);
    const profiles = createFakePublicProfiles({ session: { bruno: BRUNO_PUBLIC } });
    renderApp('/u/bruno', createFakeDependencies(auth, {}, { publicProfile: profiles.port }));
    await screen.findByRole('heading', { level: 1, name: 'Bruno Lima' });
    await waitFor(() => {
      expect(profiles.port.getWishlist).toHaveBeenCalled();
    });
    expect(
      await screen.findByText('Bruno Lima ainda não tem jogos na wishlist.'),
    ).toBeInTheDocument();
  });
});

describe('perfil público: Zerados (Fase 7C)', () => {
  const hallGame = (id: string, title: string, dates: string[]) => ({
    userGameId: id,
    title,
    coverUrl: null,
    rating: null,
    highlight: null,
    completions: dates.map((date, index) => ({
      id: `${id}-${String(index)}`,
      completedOn: { date, precision: 'DAY' as const },
      kind: 'MAIN' as const,
      mode: 'SOLO' as const,
      platformId: null,
      durationSeconds: null,
      rating: null,
      createdAt: `2026-01-0${String(index + 1)}T00:00:00Z`,
    })),
  });

  it('mostra só o que a RLS libera para quem olha, com "Zerado N×"', async () => {
    const { auth } = createFakeAuth(null);
    const profiles = createFakePublicProfiles(
      { anonymous: { bruno: BRUNO_PUBLIC }, session: { bruno: BRUNO_PUBLIC } },
      {},
      {},
      {
        session: {
          [BRUNO_PUBLIC.id]: [
            hallGame('ug-1', 'Alan Wake', ['2012-05-01', '2024-03-10']),
            hallGame('ug-2', 'Green Hell', ['2024-06-12']),
          ],
        },
        anonymous: { [BRUNO_PUBLIC.id]: [hallGame('ug-2', 'Green Hell', ['2024-06-12'])] },
      },
    );
    renderApp('/u/bruno', createFakeDependencies(auth, {}, { publicProfile: profiles.port }));
    const section = await screen.findByRole('region', { name: /Zerados/ });
    expect(within(section).getByText('2 jogos zerados')).toBeVisible();
    expect(within(section).getByText('Zerado 2×')).toBeVisible();
    expect(profiles.port.getHall).toHaveBeenCalledWith(BRUNO_PUBLIC.id, 'session');
  });

  it('mostra só os amigos que confirmaram, com nome e @ e link (9.1B)', async () => {
    const { auth } = createFakeAuth(null);
    const profiles = createFakePublicProfiles(
      { session: { bruno: BRUNO_PUBLIC }, anonymous: { bruno: BRUNO_PUBLIC } },
      {},
      {},
      {
        session: { [BRUNO_PUBLIC.id]: [hallGame('ug-1', 'Alan Wake', ['2012-05-01'])] },
        anonymous: { [BRUNO_PUBLIC.id]: [hallGame('ug-1', 'Alan Wake', ['2012-05-01'])] },
      },
      {},
      {},
      {
        'ug-1-0': [{ userId: 'u-bia', username: 'bia_teste', displayName: 'Bia' }],
      },
    );
    renderApp('/u/bruno', createFakeDependencies(auth, {}, { publicProfile: profiles.port }));
    const section = await screen.findByRole('region', { name: /Zerados/ });
    await userEvent.click(within(section).getByRole('button', { name: 'Conclusões' }));
    const link = await within(section).findByRole('link', { name: 'Bia (@bia_teste)' });
    expect(link).toHaveAttribute('href', '/u/bia_teste');
    expect(profiles.port.getConfirmedParticipants).toHaveBeenCalledWith('ug-1-0', 'session');
  });

  it('visitante sem conta não vê participantes', async () => {
    const { auth } = createFakeAuth(null);
    const profiles = createFakePublicProfiles(
      { anonymous: { bruno: BRUNO_PUBLIC } },
      {},
      {},
      { anonymous: { [BRUNO_PUBLIC.id]: [hallGame('ug-1', 'Alan Wake', ['2012-05-01'])] } },
      {},
      {},
      { 'ug-1-0': [{ userId: 'u-bia', username: 'bia_teste', displayName: 'Bia' }] },
    );
    renderApp(
      '/u/bruno?como=visitante',
      createFakeDependencies(auth, {}, { publicProfile: profiles.port }),
    );
    const section = await screen.findByRole('region', { name: /Zerados/ });
    expect(within(section).queryByRole('button', { name: 'Conclusões' })).toBeNull();
    expect(within(section).queryByText(/Com quem/)).toBeNull();
  });

  it('na pré-visualização de visitante, só as conclusões públicas', async () => {
    const { auth } = createFakeAuth(null);
    const profiles = createFakePublicProfiles(
      { anonymous: { bruno: BRUNO_PUBLIC } },
      {},
      {},
      { anonymous: { [BRUNO_PUBLIC.id]: [hallGame('ug-2', 'Green Hell', ['2024-06-12'])] } },
    );
    renderApp(
      '/u/bruno?como=visitante',
      createFakeDependencies(auth, {}, { publicProfile: profiles.port }),
    );
    const section = await screen.findByRole('region', { name: /Zerados/ });
    expect(within(section).getByText('1 jogo zerado')).toBeVisible();
    expect(within(section).queryByText('Alan Wake')).toBeNull();
  });

  it('sem conclusões visíveis, a seção diz que está vazia', async () => {
    const { auth } = createFakeAuth(null);
    const profiles = createFakePublicProfiles({ session: { bruno: BRUNO_PUBLIC } });
    renderApp('/u/bruno', createFakeDependencies(auth, {}, { publicProfile: profiles.port }));
    await screen.findByRole('heading', { level: 1, name: 'Bruno Lima' });
    await waitFor(() => {
      expect(profiles.port.getHall).toHaveBeenCalled();
    });
    expect(
      await screen.findByText('Bruno Lima ainda não registrou jogos zerados.'),
    ).toBeInTheDocument();
  });
});

function libraryGames(count: number): PublicLibraryGame[] {
  return Array.from({ length: count }, (_, index) => ({
    userGameId: `ug-${String(index)}`,
    title: `Jogo ${String(index + 1)}`,
    coverUrl: null,
    status: index === 0 ? 'PLAYING' : 'BACKLOG',
  }));
}

function hallGames(count: number): HallGame[] {
  return Array.from({ length: count }, (_, index) => ({
    userGameId: `hg-${String(index)}`,
    title: `Zerado ${String(index + 1)}`,
    coverUrl: null,
    rating: null,
    highlight: null,
    completions: [
      {
        id: `c-${String(index)}`,
        completedOn: { date: `2026-0${String((index % 9) + 1)}-10`, precision: 'DAY' },
        kind: 'MAIN',
        mode: 'SOLO',
        platformId: null,
        durationSeconds: null,
        rating: null,
        createdAt: '2026-10-01T12:00:00Z',
      },
    ],
  }));
}

describe('perfil público: Biblioteca, Hall e amizade (Fase 9A)', () => {
  it('Biblioteca com status e "Ver tudo"; Hall com "Ver tudo"', async () => {
    const { auth } = createFakeAuth(null);
    const profiles = createFakePublicProfiles(
      { session: { bruno: BRUNO_PUBLIC } },
      {},
      {},
      { session: { [BRUNO_PUBLIC.id]: hallGames(14) } },
      {},
      { session: { [BRUNO_PUBLIC.id]: libraryGames(15) } },
    );
    renderApp('/u/bruno', createFakeDependencies(auth, {}, { publicProfile: profiles.port }));
    const user = userEvent.setup();

    const library = await screen.findByRole('region', { name: /^Biblioteca\s*15 jogos/ });
    expect(within(library).getAllByRole('listitem')).toHaveLength(12);
    expect(within(library).getByText('Jogando')).toBeVisible();
    await user.click(within(library).getByRole('button', { name: 'Ver tudo (15)' }));
    expect(within(library).getAllByRole('listitem')).toHaveLength(15);
    expect(within(library).getByRole('button', { name: 'Ver menos' })).toHaveAttribute(
      'aria-expanded',
      'true',
    );

    const hall = screen.getByRole('region', { name: /^Zerados/ });
    expect(within(hall).getAllByRole('listitem')).toHaveLength(12);
    await user.click(within(hall).getByRole('button', { name: 'Ver tudo (14)' }));
    expect(within(hall).getAllByRole('listitem')).toHaveLength(14);
    expect(profiles.port.getLibrary).toHaveBeenCalledWith(BRUNO_PUBLIC.id, 'session');
  });

  it('logado no perfil de outra pessoa: "Adicionar amigo" envia o pedido pelo nome de usuário', async () => {
    const { auth } = createFakeAuth(SESSION_A);
    const profiles = createFakePublicProfiles({ session: { bruno: BRUNO_PUBLIC } });
    const { social } = createFakeSocial({
      directory: [
        profileCard({ userId: BRUNO_PUBLIC.id, username: 'bruno', displayName: 'Bruno Lima' }),
      ],
    });
    renderApp(
      '/u/bruno',
      createFakeDependencies(auth, {}, { publicProfile: profiles.port, social }),
    );
    const user = userEvent.setup();
    await user.click(await screen.findByRole('button', { name: 'Adicionar amigo' }));
    expect(social.request).toHaveBeenCalledWith('bruno');
    expect(await screen.findByText('Pedido enviado')).toBeVisible();
    expect(screen.getByRole('button', { name: 'Cancelar pedido' })).toBeVisible();
  });

  it('sem sessão, na pré-visualização ou no próprio perfil não há botão de amizade', async () => {
    const { auth } = createFakeAuth(SESSION_A);
    const { social } = createFakeSocial();
    const profiles = createFakePublicProfiles({
      session: { alice: { ...BRUNO_PUBLIC, id: SESSION_A.userId, username: 'alice' } },
    });
    renderApp(
      '/u/alice',
      createFakeDependencies(auth, {}, { publicProfile: profiles.port, social }),
    );
    expect(await screen.findByText(/Este é o seu perfil/)).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Adicionar amigo' })).toBeNull();
    expect(social.relationship).not.toHaveBeenCalled();
  });
});

describe('perfil público: estados claros e pré-visualização (Fase 13.1B)', () => {
  const closed = { open: false, visible: 0, hasHidden: false };
  const restricted = { open: true, visible: 0, hasHidden: true };

  it('biblioteca fechada: "A biblioteca de Fulano é privada"', async () => {
    const { auth } = createFakeAuth(SESSION_A);
    const profiles = createFakePublicProfiles(
      { session: { bruno: BRUNO_PUBLIC } },
      {},
      {},
      {},
      {},
      {},
      {},
      { session: { [BRUNO_PUBLIC.id]: { library: closed, hall: closed } } },
    );
    renderApp('/u/bruno', createFakeDependencies(auth, {}, { publicProfile: profiles.port }));
    expect(await screen.findByText('A biblioteca de Bruno Lima é privada.')).toBeInTheDocument();
    expect(screen.getByText('Os zerados de Bruno Lima são privados.')).toBeInTheDocument();
    // Seção fechada: os jogos nem são pedidos.
    expect(profiles.port.getLibrary).not.toHaveBeenCalled();
  });

  it('aberta mas tudo restrito: "ainda não compartilhou jogos com amigos"', async () => {
    const { auth } = createFakeAuth(SESSION_A);
    const profiles = createFakePublicProfiles(
      { session: { bruno: BRUNO_PUBLIC } },
      {},
      {},
      {},
      {},
      {},
      {},
      { session: { [BRUNO_PUBLIC.id]: { level: 1, library: restricted } } },
    );
    renderApp('/u/bruno', createFakeDependencies(auth, {}, { publicProfile: profiles.port }));
    expect(
      await screen.findByText('Bruno Lima ainda não compartilhou jogos com amigos.'),
    ).toBeInTheDocument();
  });

  it('para quem não é amigo, a mensagem fala em "publicamente"', async () => {
    const { auth } = createFakeAuth(null);
    const profiles = createFakePublicProfiles(
      { session: { bruno: BRUNO_PUBLIC } },
      {},
      {},
      {},
      {},
      {},
      {},
      { session: { [BRUNO_PUBLIC.id]: { level: 0, library: restricted } } },
    );
    renderApp('/u/bruno', createFakeDependencies(auth, {}, { publicProfile: profiles.port }));
    expect(
      await screen.findByText('Bruno Lima ainda não compartilhou jogos publicamente.'),
    ).toBeInTheDocument();
  });

  it('a contagem é a dos jogos visíveis ao leitor e "Ver tudo" aparece também para amigos', async () => {
    const { auth } = createFakeAuth(SESSION_A);
    const profiles = createFakePublicProfiles(
      { session: { bruno: BRUNO_PUBLIC } },
      {},
      {},
      {},
      {},
      { session: { [BRUNO_PUBLIC.id]: libraryGames(40) } },
      {},
      {
        session: {
          [BRUNO_PUBLIC.id]: { level: 1, library: { open: true, visible: 40, hasHidden: true } },
        },
      },
    );
    renderApp('/u/bruno', createFakeDependencies(auth, {}, { publicProfile: profiles.port }));
    const library = await screen.findByRole('region', { name: /^Biblioteca\s*40 jogos/ });
    expect(within(library).getByRole('button', { name: 'Ver tudo (40)' })).toBeVisible();
  });

  it('"Ver como: Amigo" pede o amigo simulado ao servidor e mostra a faixa fixa', async () => {
    const { auth } = createFakeAuth(SESSION_A);
    const profiles = createFakePublicProfiles(
      { friend: { bruno: BRUNO_PUBLIC } },
      {},
      {},
      {},
      {},
      { friend: { [BRUNO_PUBLIC.id]: libraryGames(3) } },
    );
    renderApp(
      '/u/bruno?como=amigo',
      createFakeDependencies(auth, {}, { publicProfile: profiles.port }),
    );
    const banner = await screen.findByRole('status', { name: 'Pré-visualização' });
    expect(banner).toHaveTextContent('Pré-visualização: é assim que um amigo vê seu perfil.');
    const switcher = within(banner).getByRole('navigation', { name: 'Ver como' });
    expect(within(switcher).getByRole('link', { name: 'Amigo' })).toHaveAttribute(
      'aria-current',
      'true',
    );
    expect(within(switcher).getByRole('link', { name: 'Visitante (sem conta)' })).toHaveAttribute(
      'href',
      '/u/bruno?como=visitante',
    );
    expect(await screen.findByRole('region', { name: /^Biblioteca\s*3 jogos/ })).toBeVisible();
    expect(profiles.port.getProfile).toHaveBeenCalledWith('bruno', 'friend');
    // Na pré-visualização não há botão de amizade.
    expect(screen.queryByRole('button', { name: /amigo/i })).toBeNull();
  });
});
