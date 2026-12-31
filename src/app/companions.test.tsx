import { fireEvent, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { DEFAULT_LOOK } from '../domain/characters/look';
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

beforeEach(() => {
  // jsdom não tem URL de objeto: o recorte e a prévia da foto usam uma.
  vi.stubGlobal(
    'URL',
    Object.assign(URL, { createObjectURL: () => 'blob:foto', revokeObjectURL: () => undefined }),
  );
});

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('Salão dos Heróis (Fase 14.2A)', () => {
  it('galeria com nível de parceria por jogos diferentes zerados juntos', async () => {
    setupSalao();
    const list = await screen.findByRole('list', { name: 'Companheiros' });
    expect(within(list).getAllByRole('listitem')).toHaveLength(3);
    const gih = within(list).getByRole('link', { name: 'Gih' }).closest('li');
    if (!gih) throw new Error('card do Gih');
    // 2 jogos (3 conclusões): Conhecido, faltando 1 jogo para Companheiro.
    expect(within(gih).getByText('Conhecido')).toBeInTheDocument();
    expect(within(gih).getByText(/2 jogos · 3 conclusões/)).toBeInTheDocument();
    expect(
      within(gih).getByRole('progressbar', { name: 'Parceria até Companheiro' }),
    ).toHaveAttribute('aria-valuenow', '2');
    expect(within(list).getByRole('link', { name: 'SonecaDC (Soneca)' })).toHaveAttribute(
      'href',
      '/companheiros/c-soneca',
    );
    expect(within(list).getByText('Ainda sem jogos zerados juntos')).toBeInTheDocument();
  });

  it('sem foto, cada herói ganha um boneco; o banner segue o nível e diz o que vem depois', async () => {
    const { container } = setupSalao();
    const list = await screen.findByRole('list', { name: 'Companheiros' });
    const figures = [...list.querySelectorAll('[data-boneco]')].map((figure) =>
      figure.getAttribute('data-boneco'),
    );
    expect(new Set(figures).size).toBe(3);
    // Gih, 2 jogos juntos: nível Conhecido.
    expect(container.querySelector('[data-amizade="1"]')).not.toBeNull();
    expect(screen.getByText(/^Próxima sala de vocês/)).toHaveTextContent(
      'Próxima sala de vocês: A sala de jogos, com sofá, quadros, luzinhas e uma estante só de jogos.',
    );
  });

  it('a sala inteira: mostra as cinco, diz o que falta e deixa voltar a uma que já é da dupla', async () => {
    const { fake, user } = setupSalao('/companheiros', [{ ...GIH, gamesCount: 9 }]);
    await user.click(await screen.findByRole('button', { name: 'Ver a sala inteira' }));
    const tour = within(await screen.findByRole('dialog', { name: 'A sala de vocês: você e Gih' }));
    const rooms = within(tour.getByRole('list', { name: 'As cinco salas' }));
    expect(rooms.getAllByRole('button')).toHaveLength(5);
    expect(rooms.getByRole('button', { name: /^O quartel/, pressed: true })).toBeVisible();
    expect(tour.getByText('É a sala de vocês agora')).toBeVisible();

    await user.click(rooms.getByRole('button', { name: /^O fliperama/ }));
    expect(tour.getAllByText('Faltam 6 jogos zerados juntos')).toHaveLength(2);
    expect(tour.queryByRole('button', { name: 'Usar esta sala' })).not.toBeInTheDocument();

    await user.click(rooms.getByRole('button', { name: /^A garagem/ }));
    await user.click(tour.getByRole('button', { name: 'Usar esta sala' }));
    expect(fake.companions.setDisplay).toHaveBeenLastCalledWith(
      'c-gih',
      expect.objectContaining({ roomLevel: 1 }),
    );
  });

  it('o sofá junta o personagem do jogador e o do amigo em destaque', async () => {
    const { container } = setupSalao();
    await screen.findByRole('region', { name: 'Herói em destaque' });
    const sofa = [...container.querySelectorAll('[data-amizade] [data-boneco]')].map((figure) =>
      figure.getAttribute('data-boneco'),
    );
    // O padrão do jogador é o Guardião; o amigo começa com um dos modelos.
    expect(sofa).toHaveLength(2);
    expect(sofa[0]).toBe('guardiao');
    expect(screen.getByRole('link', { name: 'Personalizar Gih' })).toHaveAttribute(
      'href',
      '/companheiros/c-gih/personagem',
    );
    expect(screen.getByRole('link', { name: /Meu personagem/ })).toHaveAttribute(
      'href',
      '/personagem',
    );
  });

  it('o mascote mora na sala: no chão na frente do sofá, ou voando atrás dele', async () => {
    const order = async (pet: 'lobo' | 'fenix') => {
      const { container, unmount } = setupSalao('/companheiros', [
        { ...GIH, look: { ...DEFAULT_LOOK, pet, petLevel: 30 } },
      ]);
      await screen.findByRole('region', { name: 'Herói em destaque' });
      const found = [...container.querySelectorAll('[data-amizade] [data-boneco]')].map((item) =>
        item.closest('[data-mascote]') ? pet : 'pessoa',
      );
      unmount();
      return found;
    };
    expect(await order('lobo')).toEqual(['pessoa', 'pessoa', 'lobo']);
    expect(await order('fenix')).toEqual(['fenix', 'pessoa', 'pessoa']);
  });

  it('a aba do navegador mostra o nome da página e a busca fica na URL', async () => {
    const { user, router } = setupSalao('/companheiros?ordem=nome');
    await screen.findByRole('region', { name: 'Herói em destaque' });
    expect(document.title).toBe('Salão dos Heróis — Biblioteca dos Guardiões');
    expect(screen.getByLabelText('Ordenar por')).toHaveValue('nome');
    await user.selectOptions(screen.getByLabelText('Ordenar por'), 'nivel');
    expect(router.state.location.search).toBe('');
  });

  it('destaque automático, destacar outro e tirar o destaque', async () => {
    const { user, fake } = setupSalao('/companheiros', [
      { ...GIH, gamesLast12m: 2 },
      { ...SONECA, gamesLast12m: 1 },
      SAMURAI,
    ]);
    let featured = await screen.findByRole('region', { name: 'Herói em destaque' });
    expect(within(featured).getByRole('heading', { name: 'Gih' })).toBeVisible();
    expect(within(featured).getByText('Mais jogos juntos')).toBeInTheDocument();
    expect(within(featured).getByRole('link', { name: 'Ver história' })).toHaveAttribute(
      'href',
      '/companheiros/c-gih',
    );

    await user.click(screen.getByRole('button', { name: 'Destacar SamuraiK' }));
    await waitFor(() => {
      expect(fake.companions.setPinned).toHaveBeenCalledWith('c-samurai', true);
    });
    featured = await screen.findByRole('region', { name: 'Herói em destaque' });
    expect(await within(featured).findByRole('heading', { name: 'SamuraiK' })).toBeVisible();
    expect(within(featured).getByText('Destaque escolhido')).toBeInTheDocument();

    await user.click(within(featured).getByRole('button', { name: 'Tirar destaque' }));
    await waitFor(() => {
      expect(fake.companions.setPinned).toHaveBeenLastCalledWith('c-samurai', false);
    });
    expect(
      await within(await screen.findByRole('region', { name: 'Herói em destaque' })).findByRole(
        'heading',
        { name: 'Gih' },
      ),
    ).toBeVisible();
  });

  it('números da parceria com denominador e últimos zeramentos juntos', async () => {
    const { auth } = createFakeAuth(SESSION_A);
    const fake = createFakeCompanions(
      [GIH],
      {},
      {
        heroes: 1,
        gamesTogether: 2,
        completionsTogether: 3,
        togetherDated: 3,
        datedCompletions: 12,
        togetherSeconds: 10 * 3600,
        togetherWithDuration: 2,
        recent: [
          {
            completionId: 'k1',
            userGameId: 'ug-bb',
            title: 'Brick by Brick',
            coverUrl: null,
            completedOn: '2026-01-26',
            precision: 'DAY',
            heroes: [{ id: 'c-gih', name: 'Gih' }],
          },
        ],
      },
    );
    renderApp('/companheiros', createFakeDependencies(auth, {}, { companions: fake.companions }));
    const numbers = await screen.findByRole('region', { name: 'Números da parceria' });
    expect(within(numbers).getByText('25%')).toBeInTheDocument();
    expect(within(numbers).getByText('3 de 12 conclusões com data')).toBeInTheDocument();
    expect(within(numbers).getByText('10 h')).toBeInTheDocument();
    expect(
      within(numbers).getByText(/soma de 2 conclusões com tempo informado/),
    ).toBeInTheDocument();
    const recent = screen.getByRole('list', { name: 'Últimos zeramentos juntos' });
    expect(within(recent).getByRole('link', { name: 'Brick by Brick' })).toHaveAttribute(
      'href',
      '/biblioteca/jogo/ug-bb?aba=conclusoes',
    );
    expect(within(recent).getByText(/com Gih/)).toBeInTheDocument();
  });

  it('cadastra um herói novo no diálogo e recusa nome repetido (sem caixa e acento)', async () => {
    const { user, fake } = setupSalao();
    await user.click(await screen.findByRole('button', { name: 'Novo herói' }));
    let dialog = await screen.findByRole('dialog', { name: 'Novo herói' });
    await user.type(within(dialog).getByLabelText('Nome'), 'Rafa');
    await user.type(within(dialog).getByLabelText('Apelido (opcional)'), 'Rafinha');
    await user.type(
      within(dialog).getByLabelText('Observação (opcional, só você vê)'),
      'parceiro de Borderlands',
    );
    await user.click(within(dialog).getByRole('button', { name: 'Cadastrar herói' }));
    await waitFor(() => {
      expect(fake.companions.save).toHaveBeenCalledWith(
        expect.objectContaining({
          name: 'Rafa',
          nickname: 'Rafinha',
          note: 'parceiro de Borderlands',
        }),
      );
    });
    expect(await screen.findByRole('link', { name: 'Rafa (Rafinha)' })).toBeInTheDocument();
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    // Sem amigo escolhido, nada é ligado: o herói não precisa ter conta no app.
    expect(fake.companions.link).not.toHaveBeenCalled();

    await user.click(screen.getByRole('button', { name: 'Novo herói' }));
    dialog = await screen.findByRole('dialog', { name: 'Novo herói' });
    await user.type(within(dialog).getByLabelText('Nome'), 'GIH');
    await user.click(within(dialog).getByRole('button', { name: 'Cadastrar herói' }));
    expect(
      await within(dialog).findByText(/Você já tem um companheiro com esse nome/),
    ).toBeVisible();
  });

  it('cadastra com foto recortada e liga a um amigo só se escolhido', async () => {
    const { user, fake } = setupSalao();
    await user.click(await screen.findByRole('button', { name: 'Novo herói' }));
    const dialog = await screen.findByRole('dialog', { name: 'Novo herói' });
    await user.type(within(dialog).getByLabelText('Nome'), 'Ana');
    await user.upload(
      within(dialog).getByLabelText('Escolher foto do herói'),
      new File(['imagem'], 'ana.png', { type: 'image/png' }),
    );
    // O recorte abre no lugar do diálogo; o que foi digitado continua.
    await screen.findByRole('dialog', { name: 'Ajustar a foto' });
    expect(screen.queryByRole('dialog', { name: 'Novo herói' })).not.toBeInTheDocument();
    const image = document.querySelector<HTMLImageElement>('[data-testid="crop-area"] img');
    if (!image) throw new Error('janela de recorte não abriu');
    Object.defineProperty(image, 'naturalWidth', { value: 800, configurable: true });
    Object.defineProperty(image, 'naturalHeight', { value: 800, configurable: true });
    fireEvent.load(image);
    await user.click(screen.getByRole('button', { name: 'Usar esta foto' }));

    const back = await screen.findByRole('dialog', { name: 'Novo herói' });
    expect(within(back).getByLabelText('Nome')).toHaveValue('Ana');
    expect(await within(back).findByRole('img', { name: 'Foto nova de Ana' })).toBeVisible();
    await user.selectOptions(
      await within(back).findByLabelText(/É seu amigo no app/),
      'user-bruna',
    );
    await user.click(within(back).getByRole('button', { name: 'Cadastrar herói' }));

    await waitFor(() => {
      expect(fake.companions.setPhoto).toHaveBeenCalledWith(expect.any(String), expect.any(Blob));
    });
    const savedId = fake.companions.setPhoto.mock.calls[0]?.[0];
    expect(fake.companions.link).toHaveBeenCalledWith(savedId, 'user-bruna');
    expect(await screen.findByRole('img', { name: 'Foto de Ana' })).toHaveAttribute(
      'src',
      expect.stringMatching(/^blob:fake\//),
    );
  });

  it('recusa foto de tipo não aceito sem abrir o recorte', async () => {
    const { fake } = setupSalao();
    const user = userEvent.setup({ applyAccept: false });
    await user.click(await screen.findByRole('button', { name: 'Novo herói' }));
    const dialog = await screen.findByRole('dialog', { name: 'Novo herói' });
    await user.upload(
      within(dialog).getByLabelText('Escolher foto do herói'),
      new File(['<svg/>'], 'x.svg', { type: 'image/svg+xml' }),
    );
    expect(await within(dialog).findByRole('alert')).toHaveTextContent(/JPEG, PNG ou WebP/);
    expect(screen.queryByRole('dialog', { name: 'Ajustar a foto' })).not.toBeInTheDocument();
    expect(fake.companions.setPhoto).not.toHaveBeenCalled();
  });

  it('edita o herói pelo mesmo diálogo e tira a foto', async () => {
    const { user, fake } = setupSalao('/companheiros/c-gih', [
      { ...GIH, photoPath: 'fake/c-gih' },
      SONECA,
      SAMURAI,
    ]);
    expect(await screen.findByRole('img', { name: 'Foto de Gih' })).toBeVisible();
    await user.click(screen.getByRole('button', { name: 'Editar' }));
    const dialog = await screen.findByRole('dialog', { name: 'Editar herói' });
    expect(within(dialog).getByLabelText('Nome')).toHaveValue('Gih');
    await user.click(within(dialog).getByRole('button', { name: 'Tirar foto' }));
    await user.click(within(dialog).getByRole('button', { name: 'Salvar' }));
    await waitFor(() => {
      expect(fake.companions.setPhoto).toHaveBeenCalledWith('c-gih', null);
    });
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

  it('mostra o caminho da amizade e as capas do que zeraram juntos no destaque', async () => {
    const { user } = setupSalao();
    const covers = await screen.findByRole('list', { name: 'Jogos zerados com Gih' });
    expect(within(covers).getByRole('link', { name: 'Brick by Brick' })).toHaveAttribute(
      'href',
      '/biblioteca/jogo/ug-bb?aba=conclusoes',
    );
    await user.click(screen.getByRole('link', { name: 'Ver história' }));
    const path = await screen.findByRole('region', { name: 'Caminho da amizade' });
    expect(within(path).getByText(/Para Companheiro, falta 1 jogo zerado junto/)).toBeVisible();
    const steps = within(path).getAllByRole('listitem');
    expect(steps).toHaveLength(5);
    expect(steps[0]).toHaveAttribute('aria-current', 'step');
    expect(steps[0]).toHaveTextContent('Vocês estão aqui');
    expect(steps[4]).toHaveTextContent('O Grande Salão e pedestal de cristal');
  });

  it('vitrine: exibe um título conquistado, comemora no pedestal e volta a uma sala anterior', async () => {
    const { fake, user } = setupSalao('/companheiros/c-gih', [{ ...GIH, gamesCount: 9 }]);
    const titles = await screen.findByRole('list', { name: 'Títulos' });
    expect(within(titles).getByRole('button', { name: /Maratonistas.*62 de 100/ })).toBeDisabled();
    await user.click(within(titles).getByRole('button', { name: /Velha guarda/ }));
    expect(fake.companions.setDisplay).toHaveBeenLastCalledWith(
      'c-gih',
      expect.objectContaining({ titleKey: 'VELHA_GUARDA', roomLevel: null, pose: null }),
    );
    expect(await within(titles).findByText('Em exibição')).toBeVisible();

    await user.click(screen.getByRole('button', { name: 'Comemorando' }));
    await user.click(screen.getByRole('button', { name: 'Usar esta sala: Companheiro' }));
    expect(fake.companions.setDisplay).toHaveBeenLastCalledWith(
      'c-gih',
      expect.objectContaining({ titleKey: 'VELHA_GUARDA', roomLevel: 2, pose: 'vitoria' }),
    );
    expect(
      await screen.findByRole('button', { name: 'Sala em uso: Companheiro', pressed: true }),
    ).toBeVisible();
    expect(
      screen.queryByRole('button', { name: /sala.*: Aliado lendário/ }),
    ).not.toBeInTheDocument();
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
