import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';

import { moveItem, moveTo } from '../domain/collections/collections';
import { createFakeAuth, createFakeDependencies, SESSION_A } from '../features/testing/fake-auth';
import { collection, createFakeCollections } from '../features/testing/fake-collections';
import { createFakeLibrary, libraryItem } from '../features/testing/fake-library';
import { renderApp } from './test-utils';

const ITEMS = [
  libraryItem({ userGameId: 'ug-dl', title: 'Dying Light', status: 'BACKLOG' }),
  libraryItem({ userGameId: 'ug-bl2', title: 'Borderlands 2', status: 'ON_HOLD' }),
  libraryItem({ userGameId: 'ug-l4d2', title: 'Left 4 Dead 2', status: 'BACKLOG' }),
];

function setup(
  path: string,
  lists = [collection({ userGameIds: ['ug-dl', 'ug-bl2', 'ug-l4d2'] })],
) {
  const { auth } = createFakeAuth(SESSION_A);
  const { library } = createFakeLibrary([], ITEMS);
  const { collections } = createFakeCollections(lists);
  const view = renderApp(path, createFakeDependencies(auth, {}, { library, collections }));
  return { ...view, collections, library, user: userEvent.setup() };
}

describe('listas: ordem (domínio)', () => {
  it('move por teclado e por arrastar, sem sair dos limites', () => {
    expect(moveItem(['a', 'b', 'c'], 0, 1)).toEqual(['b', 'a', 'c']);
    expect(moveItem(['a', 'b', 'c'], 0, -1)).toEqual(['a', 'b', 'c']);
    expect(moveTo(['a', 'b', 'c'], 2, 0)).toEqual(['c', 'a', 'b']);
  });
});

describe('Coleções (Fase 7A)', () => {
  it('vazio: sugestões só viram lista se o usuário escolher', async () => {
    const { collections, user } = setup('/colecoes', []);
    expect(await screen.findByRole('heading', { name: 'Comece com uma destas' })).toBeVisible();
    expect(collections.create).not.toHaveBeenCalled();
    await user.click(screen.getByRole('button', { name: 'Criar a lista No radar' }));
    await waitFor(() => {
      expect(collections.create).toHaveBeenCalledWith(
        expect.any(String),
        { name: 'No radar', description: 'Jogos que chamaram sua atenção.' },
        0,
      );
    });
    expect(await screen.findByRole('link', { name: /No radar/ })).toBeVisible();
    expect(screen.getByRole('button', { name: /Meu \d{4}/ })).toBeVisible();
  });

  it('nova lista valida o nome', async () => {
    const { collections, user } = setup('/colecoes', []);
    await user.click(await screen.findByRole('button', { name: 'Nova lista' }));
    const dialog = screen.getByRole('dialog', { name: 'Nova lista' });
    await user.click(within(dialog).getByRole('button', { name: 'Criar lista' }));
    expect(within(dialog).getByText('Dê um nome à lista.')).toBeVisible();
    await user.type(within(dialog).getByLabelText('Nome'), 'Jogos para jogar com a squad');
    await user.click(within(dialog).getByRole('button', { name: 'Criar lista' }));
    await waitFor(() => {
      expect(collections.create).toHaveBeenCalled();
    });
  });

  it('detalhe: reordena pelo teclado e anuncia a nova posição', async () => {
    const { collections, user } = setup('/colecoes/col-1');
    const list = await screen.findByRole('list', { name: 'Jogos de No radar' });
    expect(within(list).getAllByRole('listitem')[0]).toHaveTextContent('Dying Light');
    screen.getByRole('button', { name: 'Descer Dying Light' }).focus();
    await user.keyboard('{Enter}');
    await waitFor(() => {
      expect(collections.reorder).toHaveBeenCalledWith('col-1', ['ug-bl2', 'ug-dl', 'ug-l4d2']);
    });
    expect(screen.getByText('Dying Light na posição 2 de 3.')).toBeInTheDocument();
    expect(within(list).getAllByRole('listitem')[0]).toHaveTextContent('Borderlands 2');
    expect(screen.getByRole('button', { name: 'Subir Borderlands 2' })).toBeDisabled();
  });

  it('tirar da lista tem desfazer; o status do jogo não muda', async () => {
    const { collections, library, user } = setup('/colecoes/col-1');
    await user.click(await screen.findByRole('button', { name: 'Tirar Left 4 Dead 2 da lista' }));
    expect(collections.removeGame).toHaveBeenCalledWith('col-1', 'ug-l4d2');
    expect(await screen.findByText('Tirado de "No radar".')).toBeVisible();
    expect(screen.getByRole('button', { name: 'Desfazer' })).toBeVisible();
    expect(library.setStatus).not.toHaveBeenCalled();
  });

  it('biblioteca: ação rápida no card adiciona à lista e o filtro Lista mostra só ela', async () => {
    const { collections, user } = setup('/biblioteca', [
      collection({ id: 'col-squad', name: 'Squad', userGameIds: ['ug-l4d2'] }),
    ]);
    await user.click(await screen.findByRole('button', { name: 'Listas de Dying Light' }));
    const dialog = screen.getByRole('dialog', { name: 'Listas de Dying Light' });
    await user.click(within(dialog).getByRole('checkbox', { name: /Squad/ }));
    expect(collections.addGame).toHaveBeenCalledWith('col-squad', 'ug-dl', expect.any(String));
    await user.click(within(dialog).getByRole('button', { name: 'Pronto' }));

    await user.selectOptions(screen.getByRole('combobox', { name: 'Lista' }), 'col-squad');
    await waitFor(() => {
      expect(screen.queryByRole('article', { name: 'Borderlands 2' })).toBeNull();
    });
    expect(screen.getByRole('article', { name: 'Dying Light' })).toBeVisible();
    expect(screen.getByRole('article', { name: 'Left 4 Dead 2' })).toBeVisible();
  });

  it('jogo que não tenho aparece na lista, conta no progresso e pode sair (ADR-113)', async () => {
    const { auth } = createFakeAuth(SESSION_A);
    const { library } = createFakeLibrary(
      [],
      [libraryItem({ userGameId: 'ug-c', title: 'Control', completionCount: 1 })],
    );
    const { collections } = createFakeCollections(
      [collection({ name: 'Universo Remedy', userGameIds: ['ug-c'] })],
      [
        {
          id: 'w-1',
          collectionId: 'col-1',
          gameId: 'g-aw',
          title: 'Alan Wake',
          coverUrl: null,
          year: 2010,
        },
      ],
    );
    const user = userEvent.setup();
    renderApp('/colecoes/col-1', createFakeDependencies(auth, {}, { library, collections }));
    const section = within(await screen.findByRole('region', { name: 'Ainda não tenho' }));
    expect(section.getByText('Alan Wake', { selector: 'p' })).toBeVisible();
    expect(screen.getByText('Zerados: 1 de 2')).toBeVisible();
    await user.click(section.getByRole('button', { name: 'Tirar Alan Wake da lista' }));
    expect(collections.removeWanted).toHaveBeenCalledWith('w-1');
    await user.click(screen.getByRole('button', { name: 'Adicionar jogos' }));
    await user.click(screen.getByRole('button', { name: 'Procurar um jogo que não tenho' }));
    expect(screen.getByRole('searchbox', { name: 'Buscar jogo' })).toBeVisible();
  });
});
