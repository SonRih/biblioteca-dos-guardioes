import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';

import { LibraryFailure } from '../domain/library/types';
import { normalizeUsernameQuery } from '../domain/social/types';
import { createFakeAuth, createFakeDependencies, SESSION_A } from '../features/testing/fake-auth';
import { createFakeSocial, profileCard } from '../features/testing/fake-social';
import { renderApp } from './test-utils';

const BRUNA = profileCard();
const CAIO = profileCard({
  userId: 'user-caio',
  username: 'caio_exemplo',
  displayName: 'Caio (exemplo)',
});
const DORA = profileCard({
  userId: 'user-dora',
  username: 'dora_exemplo',
  displayName: 'Dora (exemplo)',
});

function setup(initial: Parameters<typeof createFakeSocial>[0] = {}) {
  const { auth } = createFakeAuth(SESSION_A);
  const fake = createFakeSocial(initial);
  const view = renderApp('/amigos', createFakeDependencies(auth, {}, { social: fake.social }));
  return { ...view, social: fake.social, user: userEvent.setup() };
}

describe('busca por nome de usuário (domínio)', () => {
  it('normaliza: sem @, minúsculas e só caracteres válidos', () => {
    expect(normalizeUsernameQuery('  @Bruna_Exemplo! ')).toBe('bruna_exemplo');
  });
});

describe('Amigos (Fase 9A)', () => {
  it('sem amigos, a página explica que a biblioteca continua completa', async () => {
    setup();
    expect(await screen.findByRole('heading', { level: 1, name: 'Amigos' })).toBeInTheDocument();
    expect(await screen.findByText(/A biblioteca continua\s+completa sem amigos/)).toBeVisible();
  });

  it('busca pelo nome de usuário e pede amizade', async () => {
    const { social, user } = setup({ directory: [BRUNA, CAIO] });
    await user.type(await screen.findByLabelText('Nome de usuário'), '@Bru');
    const results = await screen.findByRole('list', { name: 'Resultados da busca' });
    expect(social.searchProfiles).toHaveBeenCalledWith('bru');
    expect(within(results).getAllByRole('listitem')).toHaveLength(1);
    await user.click(within(results).getByRole('button', { name: 'Adicionar Bruna (exemplo)' }));
    expect(social.request).toHaveBeenCalledWith('bruna_exemplo');
    expect(await screen.findByText('Pedido de amizade enviado.')).toBeVisible();
    const sent = await screen.findByRole('region', { name: /^Pedidos enviados/ });
    expect(within(sent).getByText('Bruna (exemplo)')).toBeVisible();
    expect(within(sent).getByText(/somem depois de 30 dias/)).toBeVisible();
  });

  it('busca com menos de 2 caracteres não consulta', async () => {
    const { social, user } = setup({ directory: [BRUNA] });
    await user.type(await screen.findByLabelText('Nome de usuário'), 'b');
    await new Promise((resolve) => setTimeout(resolve, 400));
    expect(social.searchProfiles).not.toHaveBeenCalled();
  });

  it('pedido recebido: aceitar vira amizade; o contador do menu acompanha', async () => {
    const { social, user } = setup({
      directory: [BRUNA],
      requests: [
        {
          ...BRUNA,
          friendshipId: 'f-1',
          direction: 'INCOMING',
          requestedAt: '2026-12-10T12:00:00Z',
        },
      ],
    });
    const nav = await screen.findByRole('navigation', { name: 'Áreas' });
    await user.click(await within(nav).findByRole('button', { name: /^Mais/ }));
    await waitFor(() => {
      expect(within(nav).getByRole('link', { name: /Amigos/ })).toHaveTextContent(
        '1 pendência social',
      );
    });
    const incoming = await screen.findByRole('region', { name: /^Pedidos recebidos/ });
    expect(within(incoming).getByText('Recusar não avisa ninguém.')).toBeVisible();
    await user.click(within(incoming).getByRole('button', { name: 'Aceitar Bruna (exemplo)' }));
    expect(social.respond).toHaveBeenCalledWith('f-1', true);
    const friends = await screen.findByRole('region', { name: /^Seus amigos/ });
    expect(await within(friends).findByText('Bruna (exemplo)')).toBeVisible();
    await waitFor(() => {
      expect(within(nav).getByRole('button', { name: /^Mais/ })).not.toHaveTextContent('pendência');
    });
  });

  it('recusar é silencioso', async () => {
    const { social, user } = setup({
      directory: [BRUNA],
      requests: [
        {
          ...BRUNA,
          friendshipId: 'f-1',
          direction: 'INCOMING',
          requestedAt: '2026-12-10T12:00:00Z',
        },
      ],
    });
    const incoming = await screen.findByRole('region', { name: /^Pedidos recebidos/ });
    await user.click(within(incoming).getByRole('button', { name: 'Recusar Bruna (exemplo)' }));
    expect(social.respond).toHaveBeenCalledWith('f-1', false);
    await waitFor(() => {
      expect(screen.queryByRole('region', { name: /^Pedidos recebidos/ })).toBeNull();
    });
  });

  it('remover e bloquear pedem confirmação; bloqueado aparece para desbloquear', async () => {
    const { social, user } = setup({
      friends: [
        { ...CAIO, since: '2026-11-01T12:00:00Z' },
        { ...DORA, since: '2026-11-02T12:00:00Z' },
      ],
    });
    await user.click(
      await screen.findByRole('button', { name: 'Desfazer amizade com Caio (exemplo)' }),
    );
    const removeDialog = await screen.findByRole('dialog', {
      name: 'Desfazer amizade com Caio (exemplo)?',
    });
    expect(removeDialog).toHaveTextContent('Ninguém é avisado.');
    await user.click(within(removeDialog).getByRole('button', { name: 'Desfazer amizade' }));
    expect(social.remove).toHaveBeenCalledWith('user-caio');

    await user.click(await screen.findByRole('button', { name: 'Bloquear Dora (exemplo)' }));
    const blockDialog = await screen.findByRole('dialog', { name: 'Bloquear Dora (exemplo)?' });
    expect(blockDialog).toHaveTextContent('não é avisada do bloqueio');
    await user.click(within(blockDialog).getByRole('button', { name: 'Bloquear' }));
    expect(social.block).toHaveBeenCalledWith('user-dora');

    const blocked = await screen.findByRole('region', { name: 'Bloqueados' });
    await user.click(within(blocked).getByRole('button', { name: 'Desbloquear Dora (exemplo)' }));
    expect(social.unblock).toHaveBeenCalledWith('user-dora');
    await waitFor(() => {
      expect(screen.queryByRole('region', { name: 'Bloqueados' })).toBeNull();
    });
  });

  it('cartão do amigo: jogo de agora, última atividade e filtros (ADR-114)', async () => {
    const since = '2026-11-01T12:00:00Z';
    const others = ['x', 'y'].map((id) => ({
      ...profileCard({ userId: id, username: `u_${id}`, displayName: `Amigo ${id}` }),
      since,
    }));
    const { user } = setup({
      friends: [{ ...CAIO, since }, { ...DORA, since }, ...others],
      overview: [
        {
          userId: 'user-caio',
          game: { title: 'Hades', coverUrl: null, bannerUrl: null },
          lastActivityAt: '2026-12-20T15:00:00Z',
        },
        { userId: 'user-dora', game: null, lastActivityAt: null },
      ],
    });
    const caio = within(await screen.findByRole('article', { name: 'Caio (exemplo)' }));
    expect(await caio.findByText('Jogando')).toBeVisible();
    expect(caio.getByText(/Última atividade em/)).toBeVisible();
    const dora = within(screen.getByRole('article', { name: 'Dora (exemplo)' }));
    expect(dora.queryByText('Jogando')).not.toBeInTheDocument();
    expect(dora.queryByText(/Última atividade/)).not.toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Jogando algo 1' }));
    expect(screen.queryByRole('article', { name: 'Dora (exemplo)' })).not.toBeInTheDocument();
  });

  it('limite diário vira uma mensagem clara', async () => {
    const { social, user } = setup({ directory: [BRUNA] });
    social.request.mockRejectedValueOnce(new LibraryFailure('rate_limited'));
    await user.type(await screen.findByLabelText('Nome de usuário'), 'bruna');
    await user.click(await screen.findByRole('button', { name: 'Adicionar Bruna (exemplo)' }));
    expect(
      await screen.findByText('Você chegou ao limite de pedidos de hoje. Tente de novo amanhã.'),
    ).toBeVisible();
  });
});

const INVITE = {
  participantId: 'part-1',
  status: 'PENDING' as const,
  invitedAt: '2026-12-10T12:00:00Z',
  completionId: 'c-bruna-1',
  completedOn: { date: '2026-11-20', precision: 'DAY' as const },
  completionKind: 'MAIN' as const,
  mode: 'COOP_ONLINE' as const,
  gameId: 'game-alan',
  gameTitle: 'Alan Wake',
  coverUrl: null,
  owner: BRUNA,
};

describe('Convites de conclusão (Fase 9B)', () => {
  it('pendente: o contador do menu conta o convite; confirmar mostra "Registrar minha própria conclusão"', async () => {
    const { social, user } = setup({
      friends: [{ ...BRUNA, since: '2026-11-01T12:00:00Z' }],
      invites: [INVITE],
    });
    const nav = await screen.findByRole('navigation', { name: 'Áreas' });
    await user.click(await within(nav).findByRole('button', { name: /^Mais/ }));
    await waitFor(() => {
      expect(within(nav).getByRole('link', { name: /Amigos/ })).toHaveTextContent(
        '1 pendência social',
      );
    });
    const section = await screen.findByRole('region', { name: /^Convites de conclusão/ });
    expect(within(section).getByText(/marcou você em/)).toHaveTextContent(
      'Bruna (exemplo) marcou você em Alan Wake',
    );
    // Nada é copiado antes do aceite: só confirmar ou recusar.
    expect(
      within(section).queryByRole('button', { name: /Registrar minha própria conclusão/ }),
    ).toBeNull();
    await user.click(
      within(section).getByRole('button', { name: 'Confirmar participação em Alan Wake' }),
    );
    expect(social.respondInvite).toHaveBeenCalledWith('part-1', true);
    expect(await screen.findByText('Participação confirmada.')).toBeVisible();
    await waitFor(() => {
      expect(within(nav).getByRole('button', { name: /^Mais/ })).not.toHaveTextContent('pendência');
    });
    // O jogo não está na biblioteca de quem aceitou: o caminho é adicioná-lo antes.
    expect(
      await within(section).findByRole('link', { name: 'adicione o jogo à sua biblioteca' }),
    ).toBeVisible();
  });

  it('recusar remove o convite sem copiar nada', async () => {
    const { social, user } = setup({
      friends: [{ ...BRUNA, since: '2026-11-01T12:00:00Z' }],
      invites: [INVITE],
    });
    await user.click(
      await screen.findByRole('button', { name: 'Recusar participação em Alan Wake' }),
    );
    expect(social.respondInvite).toHaveBeenCalledWith('part-1', false);
    await waitFor(() => {
      expect(screen.queryByRole('region', { name: /^Convites de conclusão/ })).toBeNull();
    });
  });
});
