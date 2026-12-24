import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';

import type { LibraryItem } from '../domain/library/library';
import { LibraryFailure } from '../domain/library/types';
import { UUID_V7 } from '../shared/id';
import { createFakeAuth, createFakeDependencies, SESSION_A } from '../features/testing/fake-auth';
import { createFakeIntegrations } from '../features/testing/fake-integrations';
import { createFakeData } from '../features/testing/fake-data';
import { createFakeLibrary, libraryItem } from '../features/testing/fake-library';
import { renderApp } from './test-utils';

const ITEMS: LibraryItem[] = [
  libraryItem({
    userGameId: 'ug-div2',
    title: 'The Division 2',
    status: 'PLAYING',
    platformIds: ['p-steam'],
    playtimeSeconds: 40 * 3600,
    createdAt: '2026-10-03T12:00:00Z',
  }),
  libraryItem({
    userGameId: 'ug-bl2',
    title: 'Borderlands 2',
    status: 'ON_HOLD',
    holdReason: 'WAITING_GROUP',
    platformIds: ['p-steam'],
    createdAt: '2026-10-02T12:00:00Z',
  }),
  libraryItem({
    userGameId: 'ug-jc3',
    title: 'Just Cause 3',
    status: 'COMPLETED',
    completionCount: 1,
    favorite: true,
    platformIds: ['p-epic'],
    playtimeSeconds: 30 * 3600,
    rating: 8,
    createdAt: '2026-10-01T12:00:00Z',
  }),
  libraryItem({
    userGameId: 'ug-cs2',
    title: 'Counter-Strike 2',
    status: 'PLAYING',
    trackingMode: 'OPEN_ENDED',
    createdAt: '2026-09-30T12:00:00Z',
  }),
];

function setup(path = '/biblioteca', items = ITEMS) {
  const { auth } = createFakeAuth(SESSION_A);
  const fake = createFakeLibrary([], items);
  const { data } = createFakeData();
  const view = renderApp(path, createFakeDependencies(auth, {}, { library: fake.library, data }));
  return { ...view, fake, data, user: userEvent.setup() };
}

const cardTitles = () =>
  screen.getAllByRole('article').map((card) => card.getAttribute('aria-label'));

async function openActions(user: ReturnType<typeof userEvent.setup>, title: string) {
  await user.click(await screen.findByRole('button', { name: `Ações de ${title}` }));
  return screen.findByRole('dialog');
}

describe('biblioteca: visualização e filtros', () => {
  it('salva o filtro atual com nome, aplica com um clique e apaga', async () => {
    localStorage.clear();
    const { user } = setup('/biblioteca?q=division');
    await user.click(await screen.findByRole('button', { name: 'Salvar este filtro' }));
    await user.type(screen.getByLabelText('Nome do filtro'), 'Jogando agora');
    await user.click(screen.getByRole('button', { name: 'Salvar' }));
    const chip = await screen.findByRole('button', { name: 'Jogando agora' });
    expect(chip).toHaveAttribute('aria-pressed', 'true');

    await user.click(screen.getByRole('button', { name: 'Limpar filtros' }));
    expect(cardTitles()).toHaveLength(ITEMS.length);
    await user.click(screen.getByRole('button', { name: 'Jogando agora' }));
    expect(cardTitles()).toEqual(['The Division 2']);

    await user.click(screen.getByRole('button', { name: 'Apagar o filtro Jogando agora' }));
    expect(screen.queryByRole('list', { name: 'Filtros salvos' })).not.toBeInTheDocument();
    localStorage.clear();
  });

  it('busca sem resultado oferece adicionar o jogo e voltar à estante', async () => {
    const { user } = setup('/biblioteca?q=zelda');
    expect(await screen.findByRole('link', { name: 'Adicionar "zelda"' })).toHaveAttribute(
      'href',
      '/biblioteca/adicionar?q=zelda',
    );
    await user.click(screen.getByRole('button', { name: 'Ver a estante inteira' }));
    expect(cardTitles()).toHaveLength(ITEMS.length);
  });

  it('jogo 10+ tem o selo e a borda dourada (ADR-085)', async () => {
    setup('/biblioteca', [
      libraryItem({ userGameId: 'ug-mafia', title: 'Mafia', rating: 10, masterpiece: true }),
    ]);
    const card = await screen.findByRole('article', { name: 'Mafia' });
    expect(within(card).getByRole('img', { name: 'Nota 10+: jogo especial' })).toBeInTheDocument();
  });

  it('mostra a grade de capas com contadores por status', async () => {
    setup();
    expect(await screen.findByRole('article', { name: 'The Division 2' })).toBeInTheDocument();
    // Padrão desde a 14.6: título de A a Z.
    expect(cardTitles()).toEqual([
      'Borderlands 2',
      'Counter-Strike 2',
      'Just Cause 3',
      'The Division 2',
    ]);
    const status = screen.getByRole('navigation', { name: 'Filtrar por status' });
    expect(within(status).getByRole('button', { name: 'Todos 4' })).toHaveAttribute(
      'aria-pressed',
      'true',
    );
    expect(within(status).getByRole('button', { name: 'Jogando 2' })).toBeInTheDocument();
    expect(within(status).getByRole('button', { name: 'Pausado 1' })).toBeInTheDocument();
    expect(screen.getByText('Pausado · Aguardando o grupo')).toBeInTheDocument();
  });

  it('filtra por status e guarda o filtro na URL', async () => {
    const { user, router } = setup();
    await user.click(await screen.findByRole('button', { name: 'Jogando 2' }));
    expect(router.state.location.search).toBe('?status=PLAYING');
    expect(cardTitles()).toEqual(['Counter-Strike 2', 'The Division 2']);
  });

  it('combina plataforma, modo, favoritos e busca sem acento', async () => {
    const { user, router } = setup();
    await user.selectOptions(await screen.findByLabelText('Plataforma'), 'p-steam');
    expect(cardTitles()).toEqual(['Borderlands 2', 'The Division 2']);
    // Os contadores respeitam os outros filtros.
    expect(screen.getByRole('button', { name: 'Todos 2' })).toBeInTheDocument();

    await user.selectOptions(screen.getByLabelText('Plataforma'), '');
    await user.selectOptions(screen.getByLabelText('Modo'), 'OPEN_ENDED');
    expect(cardTitles()).toEqual(['Counter-Strike 2']);

    await user.selectOptions(screen.getByLabelText('Modo'), '');
    await user.click(screen.getByLabelText('Só favoritos'));
    expect(cardTitles()).toEqual(['Just Cause 3']);

    await user.click(screen.getByRole('button', { name: 'Limpar filtros' }));
    await user.type(screen.getByLabelText('Buscar na biblioteca'), 'DIVISÃO');
    expect(screen.queryAllByRole('article')).toHaveLength(0);
    expect(screen.getByText('Você não tem “DIVISÃO”')).toBeInTheDocument();
    await user.clear(screen.getByLabelText('Buscar na biblioteca'));
    await user.type(screen.getByLabelText('Buscar na biblioteca'), 'just cáuse');
    expect(cardTitles()).toEqual(['Just Cause 3']);
    expect(router.state.location.search).toContain('q=just');
  });

  it('ordena e alterna para a lista', async () => {
    const { user } = setup('/biblioteca?ordem=tempo');
    expect(await screen.findByRole('article', { name: 'The Division 2' })).toBeInTheDocument();
    expect(cardTitles().slice(0, 2)).toEqual(['The Division 2', 'Just Cause 3']);

    await user.click(screen.getByRole('button', { name: 'Lista' }));
    expect(screen.queryAllByRole('article')).toHaveLength(0);
    expect(screen.getByText('8/10')).toBeInTheDocument();
  });

  it('ignora parâmetros inválidos na URL', async () => {
    setup('/biblioteca?status=QUALQUER&ordem=xyz&ver=mosaico');
    expect(await screen.findByRole('article', { name: 'The Division 2' })).toBeInTheDocument();
    expect(cardTitles()).toHaveLength(4);
  });

  it('convida a adicionar quando a biblioteca está vazia', async () => {
    setup('/biblioteca', []);
    expect(await screen.findByText('Sua estante está esperando')).toBeInTheDocument();
    expect(screen.getAllByRole('link', { name: 'Adicionar jogo' }).length).toBeGreaterThan(0);
  });
});

describe('biblioteca: ações rápidas', () => {
  it('pausar pede o motivo', async () => {
    const { user, fake } = setup();
    const dialog = await openActions(user, 'The Division 2');
    await user.click(within(dialog).getByRole('button', { name: 'Pausar…' }));
    await user.click(screen.getByRole('radio', { name: 'Dando um tempo' }));
    await user.click(screen.getByRole('button', { name: 'Pausar' }));

    expect(fake.library.setStatus).toHaveBeenCalledWith(
      'ug-div2',
      expect.stringMatching(UUID_V7),
      'ON_HOLD',
      'TAKING_BREAK',
      undefined,
    );
    const card = screen.getByRole('article', { name: 'The Division 2' });
    expect(within(card).getByText('Pausado · Dando um tempo')).toBeInTheDocument();
  });

  it('abandonar exige confirmação explícita', async () => {
    const { user, fake } = setup();
    const dialog = await openActions(user, 'Borderlands 2');
    await user.click(within(dialog).getByRole('button', { name: 'Abandonar…' }));
    expect(screen.getByRole('dialog', { name: 'Abandonar Borderlands 2?' })).toBeInTheDocument();
    expect(fake.library.setStatus).not.toHaveBeenCalled();

    await user.click(screen.getByRole('button', { name: 'Sim, abandonar' }));
    expect(fake.library.setStatus).toHaveBeenCalledWith(
      'ug-bl2',
      expect.stringMatching(UUID_V7),
      'DROPPED',
      null,
      undefined,
    );
  });

  it('abandonar pode virar pausa', async () => {
    const { user, fake } = setup();
    const dialog = await openActions(user, 'Borderlands 2');
    await user.click(within(dialog).getByRole('button', { name: 'Abandonar…' }));
    await user.click(screen.getByRole('button', { name: 'Na verdade, só pausar' }));
    expect(screen.getByRole('dialog', { name: 'Pausar Borderlands 2' })).toBeInTheDocument();
    expect(fake.library.setStatus).not.toHaveBeenCalled();
  });

  it('concluir aceita data parcial e valida o ano', async () => {
    const { user, fake } = setup();
    const dialog = await openActions(user, 'The Division 2');
    await user.click(within(dialog).getByRole('button', { name: 'Concluir…' }));
    await user.click(screen.getByRole('radio', { name: 'Ano' }));
    const year = screen.getByRole('textbox', { name: 'Ano' });
    await user.clear(year);
    await user.type(year, '25');
    await user.click(screen.getByRole('button', { name: 'Registrar conclusão' }));
    expect(await screen.findByText('Use um ano com 4 dígitos, a partir de 1970.')).toBeVisible();
    expect(fake.library.completeGame).not.toHaveBeenCalled();

    await user.clear(year);
    await user.type(year, '2015');
    await user.click(screen.getByRole('button', { name: 'Registrar conclusão' }));
    expect(fake.library.completeGame).toHaveBeenCalledWith(
      'ug-div2',
      expect.stringMatching(UUID_V7),
      { date: '2015-01-01', precision: 'YEAR' },
    );
    expect(await screen.findByText('The Division 2 concluído. Parabéns!')).toBeInTheDocument();
  });

  it('concluir com "não lembro" registra sem data', async () => {
    const { user, fake } = setup();
    const dialog = await openActions(user, 'The Division 2');
    await user.click(within(dialog).getByRole('button', { name: 'Concluir…' }));
    await user.click(screen.getByRole('radio', { name: 'Não lembro' }));
    await user.click(screen.getByRole('button', { name: 'Registrar conclusão' }));
    expect(fake.library.completeGame).toHaveBeenCalledWith(
      'ug-div2',
      expect.stringMatching(UUID_V7),
      { date: null, precision: 'UNKNOWN' },
    );
  });

  it('mudança de status aceita a data do fato com precisão', async () => {
    const { user, fake } = setup();
    const dialog = await openActions(user, 'Borderlands 2');
    await user.click(within(dialog).getByText('Quando aconteceu?'));
    await user.click(within(dialog).getByRole('radio', { name: 'Mês' }));
    await user.selectOptions(within(dialog).getByRole('combobox', { name: 'Mês' }), '3');
    const year = within(dialog).getByRole('textbox', { name: 'Ano' });
    await user.clear(year);
    await user.type(year, '2024');
    expect(within(dialog).getByText('março de 2024')).toBeInTheDocument();
    await user.click(within(dialog).getByRole('button', { name: 'Na fila' }));

    expect(fake.library.setStatus).toHaveBeenCalledWith(
      'ug-bl2',
      expect.stringMatching(UUID_V7),
      'BACKLOG',
      null,
      { date: '2024-03-01', precision: 'MONTH' },
    );
  });

  it('rejogar um concluído vira "Rejogando" (derivado)', async () => {
    const { user, fake } = setup();
    const dialog = await openActions(user, 'Just Cause 3');
    await user.click(within(dialog).getByRole('button', { name: 'Rejogar' }));
    expect(fake.library.setStatus).toHaveBeenCalledWith(
      'ug-jc3',
      expect.stringMatching(UUID_V7),
      'PLAYING',
      null,
      undefined,
    );
    const card = screen.getByRole('article', { name: 'Just Cause 3' });
    expect(await within(card).findByText('Rejogando')).toBeInTheDocument();
  });

  it('desfaz a mudança otimista se o servidor recusar', async () => {
    const { user, fake } = setup();
    fake.library.setStatus.mockRejectedValueOnce(new LibraryFailure('network'));
    const dialog = await openActions(user, 'Borderlands 2');
    await user.click(within(dialog).getByRole('button', { name: 'Na fila' }));

    expect(await screen.findByText('Não foi possível salvar.')).toBeInTheDocument();
    const card = screen.getByRole('article', { name: 'Borderlands 2' });
    expect(within(card).getByText('Pausado · Aguardando o grupo')).toBeInTheDocument();
  });

  it('favorita e define o jogo principal', async () => {
    const { user, fake } = setup();
    let dialog = await openActions(user, 'Borderlands 2');
    await user.click(within(dialog).getByRole('button', { name: '☆ Favoritar' }));
    expect(fake.library.setFavorite).toHaveBeenCalledWith('ug-bl2', true);

    dialog = await openActions(user, 'The Division 2');
    await user.click(within(dialog).getByRole('button', { name: 'Definir como jogo principal' }));
    expect(fake.library.setFeatured).toHaveBeenCalledWith('ug-div2', 1);
    expect(await screen.findByText('The Division 2 é sua missão atual.')).toBeInTheDocument();
    const card = screen.getByRole('article', { name: 'The Division 2' });
    expect(within(card).getByText('Missão atual')).toBeInTheDocument();

    dialog = await openActions(user, 'Counter-Strike 2');
    await user.click(within(dialog).getByRole('button', { name: 'Destacar como secundário' }));
    expect(fake.library.setFeatured).toHaveBeenCalledWith('ug-cs2', 2);
  });

  it('lixeira com desfazer', async () => {
    const { user, fake, data } = setup();
    const dialog = await openActions(user, 'Counter-Strike 2');
    await user.click(within(dialog).getByRole('button', { name: 'Mover para a lixeira' }));
    expect(fake.library.trash).toHaveBeenCalledWith('ug-cs2');
    await waitFor(() => {
      expect(screen.queryByRole('article', { name: 'Counter-Strike 2' })).toBeNull();
    });
    await user.click(await screen.findByRole('button', { name: 'Desfazer' }));
    expect(data.restoreBatch).toHaveBeenCalledWith('lote-1');
  });
});

describe('início: missão atual', () => {
  it('destaca o jogo principal e leva os demais só para Continuar jogando, sem repetir', async () => {
    setup('/', [
      libraryItem({
        userGameId: 'ug-div2',
        title: 'The Division 2',
        status: 'PLAYING',
        featuredSlot: 1,
        playtimeSeconds: 40 * 3600,
        lastSessionOn: '2026-10-10',
      }),
      libraryItem({
        userGameId: 'ug-sos',
        title: 'SOS OPS!',
        status: 'PLAYING',
        featuredSlot: 2,
      }),
      libraryItem({ userGameId: 'ug-crew', title: 'The Crew Motorfest', status: 'PLAYING' }),
      libraryItem({ userGameId: 'ug-x', title: 'Fora do destaque' }),
    ]);
    expect(await screen.findByRole('heading', { level: 1, name: 'Início' })).toBeInTheDocument();
    const main = await screen.findByRole('article', { name: 'Jogo principal: The Division 2' });
    expect(within(main).getByText('40 h')).toBeInTheDocument();
    expect(within(main).getByText('10 de out. de 2026')).toBeInTheDocument();
    // Uma ação principal por card; lançar à mão fica como secundária.
    expect(
      within(main).getByRole('button', { name: 'Iniciar sessão de The Division 2' }),
    ).toBeInTheDocument();
    expect(
      within(main).getByRole('button', { name: 'Registrar sessão de The Division 2' }),
    ).toBeInTheDocument();
    expect(screen.queryByText('Também em andamento')).toBeNull();

    const strip = screen.getByRole('region', { name: 'Continuar jogando' });
    const titles = within(strip)
      .getAllByRole('listitem')
      .map((item) => item.querySelector('p')?.textContent);
    // Destaque secundário primeiro, depois os demais em andamento; o principal não se repete.
    expect(titles).toEqual(['SOS OPS!', 'The Crew Motorfest']);
    expect(screen.getAllByRole('button', { name: /^Iniciar sessão de / })).toHaveLength(3);
    // O jogo da fila não entra na missão nem no Continuar jogando (só pode aparecer como sugestão do dia).
    expect(within(strip).queryByText('Fora do destaque')).toBeNull();
    expect(within(main).queryByText('Fora do destaque')).toBeNull();
  });

  it('ações rápidas: escolher o próximo da fila abre uma janela no próprio Início', async () => {
    const { user } = setup('/', [
      libraryItem({ userGameId: 'ug-a', title: 'Hollow Knight', status: 'BACKLOG' }),
      libraryItem({ userGameId: 'ug-b', title: 'Celeste', status: 'BACKLOG' }),
    ]);
    await user.click(await screen.findByRole('button', { name: 'Escolher o próximo da fila' }));
    const dialog = screen.getByRole('dialog', { name: 'Escolher o próximo da fila' });
    await user.type(within(dialog).getByLabelText('Procurar na fila'), 'cel');
    await user.click(within(dialog).getByRole('button', { name: /Celeste/ }));
    expect(within(dialog).getByText('Próximo: Celeste')).toBeVisible();
    expect(within(dialog).getByRole('button', { name: 'Definir como missão' })).toBeVisible();
    expect(within(dialog).getByRole('button', { name: 'Sortear' })).toBeEnabled();
  });

  it('sem destaques, explica como escolher a missão', async () => {
    setup('/', [libraryItem()]);
    expect(await screen.findByText('Qual é a missão de agora?')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Ir para a biblioteca' })).toHaveAttribute(
      'href',
      '/biblioteca',
    );
  });
});

describe('biblioteca: "Tenho esse jogo?" (11C)', () => {
  it('a busca mostra o jogo com as lojas onde ele está', async () => {
    const { user } = setup();
    await user.type(await screen.findByLabelText('Buscar na biblioteca'), 'division');
    const card = await screen.findByRole('article', { name: 'The Division 2' });
    expect(within(card).getByRole('list', { name: 'Lojas e plataformas' })).toHaveTextContent(
      'Steam',
    );
    expect(cardTitles()).toEqual(['The Division 2']);
    expect(screen.getByRole('option', { name: 'Steam (2)' })).toBeInTheDocument();
  });

  it('sem o jogo, mostra "Você não tem" com atalhos', async () => {
    const { user } = setup();
    await user.type(await screen.findByLabelText('Buscar na biblioteca'), 'zelda');
    expect(await screen.findByRole('heading', { name: 'Você não tem “zelda”' })).toBeVisible();
    expect(screen.getByRole('link', { name: 'Pôr na wishlist' })).toHaveAttribute(
      'href',
      '/wishlist/adicionar?q=zelda',
    );
  });

  it('avisa quando o jogo existe, mas outro filtro o esconde', async () => {
    const { user } = setup('/biblioteca?status=BACKLOG&q=division');
    expect(await screen.findByRole('heading', { name: 'Você tem The Division 2' })).toBeVisible();
    await user.click(screen.getByRole('button', { name: 'Mostrar só pela busca' }));
    expect(cardTitles()).toEqual(['The Division 2']);
  });
});

describe('biblioteca: barra de filtros (24/12)', () => {
  it('abre os filtros, conta os ativos e tira um de cada vez', async () => {
    const { user } = setup('/biblioteca?favoritos=1&plataforma=p-steam');
    const toggle = await screen.findByRole('button', { name: /^Filtros/ });
    expect(toggle).toHaveTextContent('2');
    expect(toggle).toHaveAttribute('aria-expanded', 'false');
    await user.click(toggle);
    expect(toggle).toHaveAttribute('aria-expanded', 'true');
    await user.click(screen.getByRole('button', { name: 'Tirar o filtro Favoritos' }));
    expect(cardTitles()).toEqual(['Borderlands 2', 'The Division 2']);
  });
});

describe('biblioteca: jogos cadastrados à mão (Fase 14.1B)', () => {
  function setupManual(manualGames: { gameId: string; userGameId: string; title: string }[]) {
    const { auth } = createFakeAuth(SESSION_A);
    const fake = createFakeLibrary([], ITEMS);
    const { data } = createFakeData();
    const integrations = createFakeIntegrations({
      manualGames: manualGames.map((game) => ({ ...game, year: 2011 })),
      igdbLookup: {
        Minecraft: { id: '121', title: 'Minecraft', year: 2011, coverUrl: null },
      },
    });
    renderApp(
      '/biblioteca',
      createFakeDependencies(
        auth,
        {},
        { library: fake.library, data, integrations: integrations.integrations },
      ),
    );
    return { integrations, user: userEvent.setup() };
  }

  it('avisa que jogos feitos à mão podem ter capa e já procura no IGDB ao clicar', async () => {
    const { integrations, user } = setupManual([
      { gameId: 'g1', userGameId: 'u1', title: 'Minecraft' },
      { gameId: 'g2', userGameId: 'u2', title: 'Jogo Caseiro' },
    ]);
    expect(
      await screen.findByText(/jogos cadastrados à mão podem ter capa e dados oficiais/),
    ).toBeInTheDocument();
    expect(integrations.integrations.igdbSuggest).not.toHaveBeenCalled();
    await user.click(screen.getByRole('button', { name: 'Procurar no IGDB' }));
    expect(
      await screen.findByRole('group', { name: 'Comparar Minecraft com o IGDB' }),
    ).toBeInTheDocument();
    expect(integrations.integrations.igdbSuggest).toHaveBeenCalledTimes(1);
  });

  it('sem jogos manuais, não mostra o aviso', async () => {
    setupManual([]);
    await screen.findByRole('article', { name: 'The Division 2' });
    expect(screen.queryByText(/cadastrados à mão/)).not.toBeInTheDocument();
  });
});

describe('biblioteca grande (14.3C)', () => {
  const many = Array.from({ length: 130 }, (_, index) =>
    libraryItem({
      userGameId: `ug-${String(index)}`,
      gameId: `g-${String(index)}`,
      title: `Jogo ${String(index + 1).padStart(3, '0')}`,
      createdAt: `2026-10-01T12:${String(index % 60).padStart(2, '0')}:00Z`,
    }),
  );

  it('desenha 120 jogos por vez e mostra o resto sob demanda', async () => {
    const { user } = setup('/biblioteca', many);
    expect(await screen.findByText('Mostrando 120 de 130 jogos.')).toBeVisible();
    expect(screen.getAllByRole('article')).toHaveLength(120);
    await user.click(screen.getByRole('button', { name: 'Mostrar mais 10' }));
    expect(screen.getAllByRole('article')).toHaveLength(130);
    expect(screen.queryByText(/Mostrando \d+ de 130/)).not.toBeInTheDocument();
  });

  it('um filtro novo volta a janela para o começo', async () => {
    const { user } = setup('/biblioteca', many);
    await user.click(await screen.findByRole('button', { name: 'Mostrar mais 10' }));
    expect(screen.getAllByRole('article')).toHaveLength(130);
    // Outro filtro: a janela volta para 120.
    await user.type(screen.getByLabelText('Buscar na biblioteca'), 'Jogo');
    await waitFor(() => {
      expect(screen.getAllByRole('article')).toHaveLength(120);
    });
  });
});
