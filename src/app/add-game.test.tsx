import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';

import { LibraryFailure } from '../domain/library/types';
import { UUID_V7 } from '../shared/id';
import { CoverImage } from '../shared/ui/CoverImage';
import { createFakeAuth, createFakeDependencies, SESSION_A } from '../features/testing/fake-auth';
import { createFakeLibrary, searchResult } from '../features/testing/fake-library';
import { renderApp } from './test-utils';

const CATALOG = [
  searchResult({
    id: 'game-re4',
    title: 'Resident Evil 4',
    related: [
      {
        id: 'game-re4-2005',
        title: 'Resident Evil 4 (2005)',
        relation: 'REMAKE_OF',
        direction: 'to',
      },
    ],
  }),
  searchResult({ id: 'game-cs2', title: 'Counter-Strike 2', trackingHint: 'OPEN_ENDED' }),
  searchResult({ id: 'game-hades', title: 'Hades', userGameId: 'ug-hades' }),
];

function setup(catalog = CATALOG) {
  const { auth } = createFakeAuth(SESSION_A);
  const fake = createFakeLibrary(catalog);
  const view = renderApp(
    '/biblioteca/adicionar',
    createFakeDependencies(auth, {}, { library: fake.library }),
  );
  return { ...view, fake, user: userEvent.setup() };
}

describe('adicionar jogo: busca', () => {
  it('mostra resultados com relacionados e o que já está na biblioteca', async () => {
    const { user } = setup();
    await user.type(await screen.findByLabelText('Buscar jogo'), 'resident');

    const results = await screen.findByRole('list', { name: 'Resultados da busca' });
    expect(
      within(results).getByRole('button', { name: 'Adicionar Resident Evil 4' }),
    ).toBeInTheDocument();
    expect(within(results).getByText('remake de Resident Evil 4 (2005)')).toBeInTheDocument();

    await user.clear(screen.getByLabelText('Buscar jogo'));
    await user.type(screen.getByLabelText('Buscar jogo'), 'hades');
    expect(await screen.findByText('Na sua biblioteca')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Adicionar Hades' })).toBeNull();
  });

  it('avisa quando nada é encontrado', async () => {
    const { user } = setup();
    await user.type(await screen.findByLabelText('Buscar jogo'), 'zzzz');
    expect(await screen.findByText('Nada encontrado para “zzzz”.')).toBeInTheDocument();
  });
});

describe('adicionar jogo existente', () => {
  it('usa os padrões (fila, modo sugerido, visibilidade do usuário) e chaves v7', async () => {
    const { user, fake, router } = setup();
    await user.type(await screen.findByLabelText('Buscar jogo'), 'counter');
    await user.click(await screen.findByRole('button', { name: 'Adicionar Counter-Strike 2' }));

    expect(screen.getByRole('radio', { name: 'Na fila' })).toBeChecked();
    expect(screen.getByRole('radio', { name: 'Contínuo' })).toBeChecked();
    expect(screen.getByText(/Sugestão: Contínuo/)).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Steam' }));
    await user.click(screen.getByRole('button', { name: 'Adicionar à biblioteca' }));

    await waitFor(() => {
      expect(router.state.location.pathname).toBe('/biblioteca');
    });
    expect(
      await screen.findByText('Counter-Strike 2 entrou na sua biblioteca.'),
    ).toBeInTheDocument();
    const [userGameId, completionId, input] = fake.library.addToLibrary.mock.calls[0] ?? [];
    expect(userGameId).toMatch(UUID_V7);
    expect(completionId).toBeNull();
    expect(input).toEqual({
      gameId: 'game-cs2',
      status: 'BACKLOG',
      holdReason: null,
      trackingMode: 'OPEN_ENDED',
      platformIds: ['p-steam'],
      visibility: 'PRIVATE',
      completion: null,
    });
  });

  it('já concluído com "não lembro a data" vai com conclusão sem data', async () => {
    const { user, fake } = setup();
    await user.type(await screen.findByLabelText('Buscar jogo'), 'resident');
    await user.click(await screen.findByRole('button', { name: 'Adicionar Resident Evil 4' }));
    await user.click(screen.getByRole('radio', { name: 'Concluído' }));
    await user.click(screen.getByRole('button', { name: 'Adicionar à biblioteca' }));

    await waitFor(() => {
      expect(fake.library.addToLibrary).toHaveBeenCalled();
    });
    const [, completionId, input] = fake.library.addToLibrary.mock.calls[0] ?? [];
    expect(completionId).toMatch(UUID_V7);
    expect(input?.completion).toEqual({ date: null, precision: 'UNKNOWN' });
  });

  it('valida o ano da conclusão', async () => {
    const { user, fake } = setup();
    await user.type(await screen.findByLabelText('Buscar jogo'), 'resident');
    await user.click(await screen.findByRole('button', { name: 'Adicionar Resident Evil 4' }));
    await user.click(screen.getByRole('radio', { name: 'Concluído' }));
    await user.type(screen.getByLabelText('Ano em que concluiu (opcional)'), '20');
    await user.click(screen.getByRole('button', { name: 'Adicionar à biblioteca' }));

    expect(
      await screen.findByText('Use um ano com 4 dígitos ou deixe em branco.'),
    ).toBeInTheDocument();
    expect(fake.library.addToLibrary).not.toHaveBeenCalled();
  });

  it('repetir depois de erro reusa as mesmas chaves (idempotência)', async () => {
    const { user, fake } = setup();
    fake.library.addToLibrary.mockRejectedValueOnce(new LibraryFailure('network'));
    await user.type(await screen.findByLabelText('Buscar jogo'), 'resident');
    await user.click(await screen.findByRole('button', { name: 'Adicionar Resident Evil 4' }));
    await user.click(screen.getByRole('button', { name: 'Adicionar à biblioteca' }));

    expect(await screen.findByRole('alert')).toHaveTextContent('Verifique sua conexão');
    await user.click(screen.getByRole('button', { name: 'Adicionar à biblioteca' }));
    await waitFor(() => {
      expect(fake.library.addToLibrary).toHaveBeenCalledTimes(2);
    });
    const [first, second] = fake.library.addToLibrary.mock.calls;
    expect(first?.[0]).toBe(second?.[0]);
  });
});

describe('cadastro manual', () => {
  it('vem com o termo buscado, valida a capa e cria o jogo antes de adicionar', async () => {
    const { user, fake, router } = setup();
    await user.type(await screen.findByLabelText('Buscar jogo'), 'SOS OPS!');
    await user.click(screen.getByRole('button', { name: 'Não encontrei — cadastrar manualmente' }));

    expect(screen.getByLabelText('Título')).toHaveValue('SOS OPS!');
    await user.type(screen.getByLabelText('Ano de lançamento (opcional)'), '2024');
    await user.type(
      screen.getByLabelText('Endereço da capa (opcional)'),
      'http://inseguro.example/capa.jpg',
    );
    await user.click(screen.getByRole('button', { name: 'Tiro' }));
    await user.click(screen.getByRole('button', { name: 'Cadastrar e adicionar' }));
    expect(await screen.findByText('Use um endereço https://')).toBeInTheDocument();
    expect(fake.library.createManualGame).not.toHaveBeenCalled();

    await user.clear(screen.getByLabelText('Endereço da capa (opcional)'));
    await user.type(
      screen.getByLabelText('Endereço da capa (opcional)'),
      'https://exemplo.com/capa.jpg',
    );
    expect(screen.getByRole('img', { name: 'Capa de SOS OPS!' })).toHaveAttribute(
      'src',
      'https://exemplo.com/capa.jpg',
    );
    await user.click(screen.getByRole('button', { name: 'Cadastrar e adicionar' }));

    await waitFor(() => {
      expect(router.state.location.pathname).toBe('/biblioteca');
    });
    const [gameId, game] = fake.library.createManualGame.mock.calls[0] ?? [];
    expect(gameId).toMatch(UUID_V7);
    expect(game).toMatchObject({
      title: 'SOS OPS!',
      firstRelease: { date: '2024-01-01', precision: 'YEAR' },
      coverUrl: 'https://exemplo.com/capa.jpg',
      bannerUrl: null,
      genreIds: ['g-tiro'],
      primaryGenreId: 'g-tiro',
    });
    expect(fake.library.addToLibrary.mock.calls[0]?.[2].gameId).toBe(gameId);
  });

  it('exige o ano junto com o mês', async () => {
    const { user, fake } = setup();
    await user.click(
      await screen.findByRole('button', { name: 'Não encontrei — cadastrar manualmente' }),
    );
    await user.type(screen.getByLabelText('Título'), 'Jogo X');
    await user.type(screen.getByLabelText('Mês (opcional)'), '5');
    await user.click(screen.getByRole('button', { name: 'Cadastrar e adicionar' }));

    expect(await screen.findByText('Informe o ano junto com o mês.')).toBeInTheDocument();
    expect(fake.library.createManualGame).not.toHaveBeenCalled();
  });
});

describe('CoverImage', () => {
  it('usa a capa gerada quando a imagem falha, sem Referer', () => {
    render(<CoverImage title="Borderlands 2" url="https://exemplo.com/quebrada.jpg" eager />);
    const image = screen.getByRole('img', { name: 'Capa de Borderlands 2' });
    expect(image).toHaveAttribute('referrerpolicy', 'no-referrer');

    fireEvent.error(image);
    const fallback = screen.getByRole('img', { name: 'Capa de Borderlands 2' });
    expect(fallback.tagName).toBe('DIV');
    expect(fallback).toHaveTextContent('B2');
  });

  it('sem URL, mostra as iniciais', () => {
    render(<CoverImage title="The Division 2" url={null} />);
    expect(screen.getByRole('img', { name: 'Capa de The Division 2' })).toHaveTextContent('TD');
  });
});
