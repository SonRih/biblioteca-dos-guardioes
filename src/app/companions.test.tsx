import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';

import { createFakeAuth, createFakeDependencies, SESSION_A } from '../features/testing/fake-auth';
import {
  companion,
  companionCompletion,
  createFakeCompanions,
} from '../features/testing/fake-companions';
import { createFakeGame } from '../features/testing/fake-game';
import { createFakeJourney } from '../features/testing/fake-journey';
import { createFakeLibrary, libraryItem } from '../features/testing/fake-library';
import { createFakeSocial, profileCard } from '../features/testing/fake-social';
import { renderApp } from './test-utils';

const GIH = companion({ id: 'c-gih', name: 'Gih', completionsCount: 3, gamesCount: 2 });
const SONECA = companion({
  id: 'c-soneca',
  name: 'SonecaDC',
  nickname: 'Soneca',
  completionsCount: 1,
  gamesCount: 1,
});
const SAMURAI = companion({ id: 'c-samurai', name: 'SamuraiK' });

function setupSalao(path = '/companheiros', items = [GIH, SONECA, SAMURAI]) {
  const { auth } = createFakeAuth(SESSION_A);
  const fake = createFakeCompanions(items, {
    'c-gih': [
      companionCompletion({ completionId: 'k1', userGameId: 'ug-bb', title: 'Brick by Brick' }),
      companionCompletion({ completionId: 'k2', userGameId: 'ug-lm', title: 'Lego Marvel' }),
    ],
  });
  const social = createFakeSocial({
    friends: [{ ...profileCard(), since: '2026-11-01T12:00:00Z' }],
  });
  const view = renderApp(
    path,
    createFakeDependencies(auth, {}, { companions: fake.companions, social: social.social }),
  );
  return { ...view, fake, user: userEvent.setup() };
}

describe('Salão dos Heróis (Fase 14.2A)', () => {
  it('lista os companheiros com quantos jogos zerou com cada um', async () => {
    setupSalao();
    const list = await screen.findByRole('list', { name: 'Companheiros' });
    expect(within(list).getAllByRole('listitem')).toHaveLength(3);
    expect(within(list).getByText(/3 conclusões · 2 jogos/)).toBeInTheDocument();
    expect(within(list).getByRole('link', { name: 'SonecaDC (Soneca)' })).toHaveAttribute(
      'href',
      '/companheiros/c-soneca',
    );
    expect(within(list).getByText('Ainda sem conclusões juntos')).toBeInTheDocument();
  });

  it('adiciona um companheiro novo e recusa nome repetido (sem caixa e acento)', async () => {
    const { user, fake } = setupSalao();
    const form = await screen.findByRole('form', { name: 'Novo companheiro' });
    await user.type(within(form).getByLabelText('Novo companheiro'), 'Rafa');
    await user.click(within(form).getByRole('button', { name: 'Adicionar' }));
    await waitFor(() => {
      expect(fake.companions.save).toHaveBeenCalledWith(expect.objectContaining({ name: 'Rafa' }));
    });
    expect(await screen.findByRole('link', { name: 'Rafa' })).toBeInTheDocument();

    await user.type(within(form).getByLabelText('Novo companheiro'), 'GIH');
    await user.click(within(form).getByRole('button', { name: 'Adicionar' }));
    expect(await screen.findByText(/Você já tem um companheiro com esse nome/)).toBeVisible();
  });

  it('a página do companheiro lista os jogos, cada um clicável', async () => {
    setupSalao('/companheiros/c-gih');
    const games = await screen.findByRole('list', { name: 'Jogos com este companheiro' });
    expect(within(games).getByRole('link', { name: 'Brick by Brick' })).toHaveAttribute(
      'href',
      '/biblioteca/jogo/ug-bb',
    );
    expect(within(games).getAllByText(/Co-op online/)).toHaveLength(2);
  });

  it('junta dois companheiros com confirmação e vai para o que continua', async () => {
    const { user, fake, router } = setupSalao('/companheiros/c-samurai');
    await user.selectOptions(await screen.findByLabelText('Juntar em'), 'c-gih');
    await user.click(screen.getByRole('button', { name: 'Juntar…' }));
    const dialog = await screen.findByRole('dialog');
    expect(fake.companions.merge).not.toHaveBeenCalled();
    await user.click(within(dialog).getByRole('button', { name: 'Juntar' }));
    await waitFor(() => {
      expect(fake.companions.merge).toHaveBeenCalledWith('c-samurai', 'c-gih');
    });
    await waitFor(() => {
      expect(router.state.location.pathname).toBe('/companheiros/c-gih');
    });
  });

  it('liga a um amigo do app e desliga', async () => {
    const { user, fake } = setupSalao('/companheiros/c-samurai');
    await user.selectOptions(await screen.findByLabelText(/tem conta e é sua amiga/), 'user-bruna');
    await user.click(screen.getByRole('button', { name: 'Ligar' }));
    await waitFor(() => {
      expect(fake.companions.link).toHaveBeenCalledWith('c-samurai', 'user-bruna');
    });
    await user.click(await screen.findByRole('button', { name: 'Desligar do amigo' }));
    await waitFor(() => {
      expect(fake.companions.link).toHaveBeenLastCalledWith('c-samurai', null);
    });
  });

  it('só apaga quem não tem conclusões', async () => {
    setupSalao('/companheiros/c-gih');
    await screen.findByRole('heading', { level: 1, name: 'Gih' });
    expect(screen.queryByRole('button', { name: 'Apagar companheiro' })).not.toBeInTheDocument();
  });
});

describe('seletor "Com quem?" na conclusão (Fase 14.2A)', () => {
  const ALAN = libraryItem({
    userGameId: 'ug-alan',
    title: 'Alan Wake',
    status: 'COMPLETED',
    completionCount: 1,
  });

  function setupForm(items = [GIH, SONECA]) {
    const { auth } = createFakeAuth(SESSION_A);
    const journey = createFakeJourney({ 'ug-alan': {} });
    const fake = createFakeCompanions(items);
    const social = createFakeSocial({
      friends: [{ ...profileCard(), since: '2026-11-01T12:00:00Z' }],
    });
    renderApp(
      '/biblioteca/jogo/ug-alan?aba=conclusoes',
      createFakeDependencies(
        auth,
        {},
        {
          library: createFakeLibrary([], [ALAN]).library,
          game: createFakeGame({}).game,
          journey: journey.journey,
          companions: fake.companions,
          social: social.social,
        },
      ),
    );
    return { journey, fake, user: userEvent.setup() };
  }

  async function openForm(user: ReturnType<typeof userEvent.setup>) {
    await user.click(await screen.findByRole('button', { name: 'Registrar conclusão' }));
    return screen.findByRole('dialog', { name: 'Registrar conclusão' });
  }

  it('escolhe companheiros cadastrados e manda os nomes', async () => {
    const { user, journey } = setupForm();
    const dialog = await openForm(user);
    await user.click(await within(dialog).findByRole('button', { name: 'Adicionar Gih' }));
    await user.click(within(dialog).getByRole('button', { name: 'Adicionar SonecaDC' }));
    expect(within(dialog).getByRole('list', { name: 'Participantes' })).toHaveTextContent('Gih');
    await user.click(within(dialog).getByRole('button', { name: 'Registrar conclusão' }));
    expect(journey.journey.saveCompletion).toHaveBeenCalledWith(
      'ug-alan',
      expect.any(String),
      expect.objectContaining({ participants: ['Gih', 'SonecaDC'] }),
    );
  });

  it('busca filtra e "+ Novo companheiro" cria ali mesmo', async () => {
    const { user, journey } = setupForm();
    const dialog = await openForm(user);
    await user.type(within(dialog).getByLabelText('Com quem? (opcional)'), 'rafa');
    expect(within(dialog).queryByRole('button', { name: 'Adicionar Gih' })).not.toBeInTheDocument();
    await user.click(within(dialog).getByRole('button', { name: /\+ Novo companheiro “rafa”/ }));
    expect(within(dialog).getByRole('list', { name: 'Participantes' })).toHaveTextContent('rafa');
    await user.click(within(dialog).getByRole('button', { name: 'Registrar conclusão' }));
    expect(journey.journey.saveCompletion).toHaveBeenCalledWith(
      'ug-alan',
      expect.any(String),
      expect.objectContaining({ participants: ['rafa'] }),
    );
  });

  it('digitar o nome de um companheiro (sem caixa e acento) usa o cadastro, sem duplicar', async () => {
    const { user, journey } = setupForm();
    const dialog = await openForm(user);
    await user.type(within(dialog).getByLabelText('Com quem? (opcional)'), 'gih{Enter}');
    await user.click(within(dialog).getByRole('button', { name: 'Registrar conclusão' }));
    expect(journey.journey.saveCompletion).toHaveBeenCalledWith(
      'ug-alan',
      expect.any(String),
      expect.objectContaining({ participants: ['Gih'] }),
    );
  });

  it('companheiro ligado a um amigo do app vai como convite, e amigos aparecem "no app"', async () => {
    const linked = companion({
      id: 'c-bruna',
      name: 'Bru',
      linkedUserId: 'user-bruna',
      linkedUsername: 'bruna_exemplo',
      linkedDisplayName: 'Bruna (exemplo)',
    });
    const { user, journey } = setupForm([GIH, linked]);
    const dialog = await openForm(user);
    const options = await within(dialog).findByRole('list', { name: 'Companheiros' });
    expect(within(options).getByRole('button', { name: 'Adicionar Bru' })).toHaveTextContent(
      'no app',
    );
    // O amigo ligado não aparece duas vezes (só como o companheiro).
    expect(
      within(options).queryByRole('button', { name: 'Adicionar Bruna (exemplo)' }),
    ).not.toBeInTheDocument();
    await user.click(within(options).getByRole('button', { name: 'Adicionar Bru' }));
    await user.click(within(dialog).getByRole('button', { name: 'Registrar conclusão' }));
    expect(journey.journey.saveCompletion).toHaveBeenCalledWith(
      'ug-alan',
      expect.any(String),
      expect.objectContaining({ friendIds: ['user-bruna'], participants: [] }),
    );
  });
});
