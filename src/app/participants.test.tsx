import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';

import { participantsFromInput } from '../domain/journey/types';
import { createFakeAuth, createFakeDependencies, SESSION_A } from '../features/testing/fake-auth';
import { completion, createFakeJourney } from '../features/testing/fake-journey';
import { createFakeGame } from '../features/testing/fake-game';
import { createFakeLibrary, libraryItem } from '../features/testing/fake-library';
import { createFakeSocial, profileCard } from '../features/testing/fake-social';
import { renderApp } from './test-utils';

const BRUNA = profileCard();
const ALAN = libraryItem({
  userGameId: 'ug-alan',
  title: 'Alan Wake',
  status: 'COMPLETED',
  completionCount: 1,
});

function setup(journeyInitial = {}) {
  const { auth } = createFakeAuth(SESSION_A);
  const library = createFakeLibrary([], [ALAN]);
  const journey = createFakeJourney({ 'ug-alan': journeyInitial });
  const social = createFakeSocial({ friends: [{ ...BRUNA, since: '2026-11-01T12:00:00Z' }] });
  const view = renderApp(
    '/biblioteca/jogo/ug-alan?aba=conclusoes',
    createFakeDependencies(
      auth,
      {},
      {
        library: library.library,
        game: createFakeGame({}).game,
        journey: journey.journey,
        social: social.social,
      },
    ),
  );
  return { ...view, journey, user: userEvent.setup() };
}

describe('participantes cadastrados (domínio)', () => {
  it('marcar um amigo nasce pendente; quem já estava mantém a resposta', () => {
    const existing = [{ id: 'p-1', name: 'Bruna', userId: 'u-1', status: 'ACCEPTED' as const }];
    const result = participantsFromInput(
      'c-1',
      { participants: ['Ana'], friendIds: ['u-1', 'u-2'] },
      existing,
      new Map([['u-2', 'Caio']]),
    );
    expect(result.map((item) => [item.name, item.status])).toEqual([
      ['Ana', undefined],
      ['Bruna', 'ACCEPTED'],
      ['Caio', 'PENDING'],
    ]);
  });

  it('friendIds nulo não mexe nos amigos marcados; vazio tira todos', () => {
    const existing = [{ id: 'p-1', name: 'Bruna', userId: 'u-1', status: 'PENDING' as const }];
    expect(
      participantsFromInput('c-1', { participants: [], friendIds: null }, existing),
    ).toHaveLength(1);
    expect(
      participantsFromInput('c-1', { participants: [], friendIds: [] }, existing),
    ).toHaveLength(0);
  });
});

describe('Conclusão com amigo marcado (Fase 9B)', () => {
  it('marca um amigo no formulário: manda o id e explica o convite', async () => {
    const { user, journey } = setup();
    await user.click(await screen.findByRole('button', { name: 'Registrar conclusão' }));
    const dialog = await screen.findByRole('dialog', { name: 'Registrar conclusão' });
    expect(within(dialog).getByText(/só aparecem para os outros se aceitarem/)).toBeVisible();
    await user.click(
      await within(dialog).findByRole('button', { name: /^Adicionar Bruna \(exemplo\)/ }),
    );
    await user.click(within(dialog).getByRole('button', { name: 'Registrar conclusão' }));
    expect(journey.journey.saveCompletion).toHaveBeenCalledWith(
      'ug-alan',
      expect.any(String),
      expect.objectContaining({ friendIds: ['user-bruna'], participants: [] }),
    );
  });

  it('o dono vê "aguardando" até o amigo aceitar e o nome sem sufixo depois', async () => {
    setup({
      completions: [
        completion({
          id: 'c-1',
          participants: [
            { id: 'p-1', name: 'Bruna (exemplo)', userId: 'user-bruna', status: 'PENDING' },
            { id: 'p-2', name: 'Caio', userId: 'user-caio', status: 'ACCEPTED' },
            { id: 'p-3', name: 'Zé' },
          ],
        }),
      ],
    });
    const card = await screen.findByRole('article');
    expect(card).toHaveTextContent('Com Bruna (exemplo) (aguardando), Caio, Zé');
    expect(card).not.toHaveTextContent('Caio (');
  });
});
