import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';

import { createFakeAuth, createFakeDependencies, SESSION_A } from '../features/testing/fake-auth';
import { createFakeCompanions } from '../features/testing/fake-companions';
import { createFakeProgress, wardrobeFixture } from '../features/testing/fake-progress';
import { renderApp } from './test-utils';

function setup(path = '/guarda-roupa', closet = wardrobeFixture()) {
  const { auth } = createFakeAuth(SESSION_A);
  const { companions } = createFakeCompanions([]);
  const { progress } = createFakeProgress(undefined, [], [], [], closet);
  const view = renderApp(path, createFakeDependencies(auth, {}, { progress, companions }));
  return { ...view, progress, companions, user: userEvent.setup() };
}

const card = (container: HTMLElement, name: string, kind: 'skin' | 'item' = 'skin') => {
  const element = container.querySelector<HTMLElement>(`[data-${kind}="${name}"]`);
  if (!element) throw new Error(name);
  return within(element);
};

const tab = (name: RegExp) =>
  within(screen.getByRole('navigation', { name: 'Partes do guarda-roupa' })).getByRole('link', {
    name,
  });

describe('missões (ADR-125)', () => {
  it('uma de cada: resgata a pronta, escolhe outra e a anterior dá lugar', async () => {
    const { container, user, companions, progress } = setup();
    const board = within(await screen.findByRole('region', { name: 'Suas missões' }));
    expect(board.getByRole('heading', { name: /Caçador de Feras/ })).toBeInTheDocument();
    expect(board.getByRole('heading', { name: /Lobo das Nuvens/ })).toBeInTheDocument();
    // A trilha livre convida a escolher.
    expect(board.getByRole('link', { name: 'Escolher efeito ou pedestal' })).toHaveAttribute(
      'href',
      '/guarda-roupa?aba=efeitos',
    );

    await user.click(card(container, 'cacador').getByRole('button', { name: 'Resgatar' }));
    expect(progress.claimSkin).toHaveBeenCalledWith('skin-cacador');
    // A conquista se apresenta em tela cheia e já dá para vestir dali (ADR-116).
    const reveal = await screen.findByRole('dialog', { name: 'Caçador de Feras' });
    expect(within(reveal).getByText('Rara')).toBeInTheDocument();
    await user.click(within(reveal).getByRole('button', { name: 'Vestir agora' }));
    expect(companions.setLook).toHaveBeenLastCalledWith(
      null,
      expect.objectContaining({ outfit: 'cacador', hat: 'cacador' }),
    );
    await waitFor(() => {
      expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    });

    // Sem escolher, só o que a missão pede; o que já andou aparece e dá para retomar.
    const cyber = card(container, 'cyber');
    expect(cyber.getByText('Zerar 5 jogos de tiro')).toBeInTheDocument();
    await user.click(cyber.getByRole('button', { name: 'Retomar esta missão' }));
    expect(progress.chooseQuest).toHaveBeenCalledWith('skin-cyber');
    expect(await screen.findByText('Missão escolhida: Mercenário Cromado.')).toBeInTheDocument();
    await waitFor(() => {
      expect(cyber.getByText('É a sua missão de agora')).toBeInTheDocument();
    });
    await user.click(card(container, 'detetive').getByRole('button', { name: /esta missão$/ }));
    expect(
      await screen.findByText(/Mercenário Cromado fica guardada como está\.$/),
    ).toBeInTheDocument();
  });

  it('a missão de nível espera o nível; a cumprida fora da vez continua para resgatar', async () => {
    const closet = wardrobeFixture();
    const { container } = setup('/guarda-roupa', {
      ...closet,
      skins: closet.skins.map((skin) => ({ ...skin, chosen: skin.piece === 'cyber' })),
    });
    const board = within(await screen.findByRole('region', { name: 'Suas missões' }));
    expect(board.getByRole('link', { name: 'Caçador de Feras' })).toHaveAttribute(
      'href',
      '/guarda-roupa#skin-cacador',
    );
    const neon = card(container, 'neon');
    expect(neon.getByText('A missão abre no nível 20. Você está no 12.')).toBeInTheDocument();
    expect(neon.queryByRole('button', { name: /Vestir|Resgatar|Escolher/ })).toBeNull();
  });

  it('avisa em qualquer tela quando a missão fica pronta, mas não na primeira leitura', async () => {
    const closet = wardrobeFixture({ events: [] });
    const far = { ...closet, skins: closet.skins.map((skin) => ({ ...skin, quests: [] })) };
    const { user, router, progress } = setup('/', far);
    await screen.findByRole('region', { name: 'Para conquistar' });
    expect(screen.queryByText(/^Missão cumprida: /)).not.toBeInTheDocument();
    progress.getWardrobe.mockResolvedValue(closet);
    await router.navigate('/guarda-roupa');
    // Escolher outra missão faz o guarda-roupa ser lido de novo.
    await screen.findByRole('navigation', { name: 'Partes do guarda-roupa' });
    await user.click(tab(/^Efeitos/));
    const [choose] = await screen.findAllByRole('button', { name: /Escolher|Retomar/ });
    if (choose) await user.click(choose);
    const notice = await screen.findByText('Missão cumprida: Caçador de Feras.');
    expect(notice).toBeInTheDocument();
  });

  it('filtros: só as minhas, ou uma raridade em todas as prateleiras', async () => {
    const { user, container } = setup();
    await screen.findByRole('heading', { name: 'Por nível' });
    await user.click(screen.getByRole('button', { name: 'Minhas' }));
    expect(container.querySelectorAll('[data-skin]')).toHaveLength(1);
    await user.click(card(container, 'arcade').getByRole('button', { name: 'Vestir' }));
    await user.click(screen.getByRole('button', { name: 'Épicas' }));
    expect(
      [...container.querySelectorAll('[data-skin]')].map((item) => item.getAttribute('data-skin')),
    ).toEqual(['cristal', 'navegador']);
  });

  it('pedestal de missão: aparece na aba dele e pede a mesma escolha', async () => {
    const { user, container, progress } = setup();
    await screen.findByRole('heading', { name: 'Por nível' });
    await user.click(tab(/^Pedestais/));
    const castle = card(container, 'pedestal-castelo', 'item');
    expect(castle.getByText('Zerar 3 jogos da mesma franquia')).toBeInTheDocument();
    await user.click(castle.getByRole('button', { name: 'Escolher esta missão' }));
    expect(progress.chooseQuest).toHaveBeenCalledWith('pedestal-castelo');
    const board = within(screen.getByRole('region', { name: 'Suas missões' }));
    expect(await board.findByRole('heading', { name: /Torre do Castelo/ })).toBeInTheDocument();
  });
});

describe('guarda-roupa (ADR-094)', () => {
  it('qualquer skin abre para girar; sem 3D no aparelho, fica o desenho e um aviso', async () => {
    const { container, user } = setup();
    await screen.findByRole('heading', { name: 'Por nível' });
    await user.click(
      card(container, 'neon').getByRole('button', { name: 'Ver em cena: Piloto Neon' }),
    );
    const dialog = within(await screen.findByRole('dialog', { name: 'Piloto Neon' }));
    expect(await dialog.findByText('Não deu para abrir o 3D neste aparelho.')).toBeInTheDocument();
    expect(document.querySelector('[role="dialog"] [data-boneco="neon"]')).toBeInTheDocument();
  });

  it('coleção: as três skins, quanto falta e os estágios da lendária', async () => {
    const closet = wardrobeFixture();
    const { container, user, companions } = setup('/guarda-roupa', {
      ...closet,
      skins: closet.skins.map((skin) =>
        skin.piece === 'corsario'
          ? { ...skin, unlockedAt: '2026-12-27T12:00:00Z', finished: 3, quests: [] }
          : skin,
      ),
    });
    const shelf = within(await screen.findByRole('region', { name: 'Mar de Lendas' }));
    expect(shelf.getAllByRole('listitem', { name: '' }).length).toBeGreaterThanOrEqual(3);
    expect(shelf.getByText(/^1 de 3\./)).toBeInTheDocument();
    const legend = card(container, 'corsario');
    expect(legend.getByText('Zere mais 5 jogos para abrir o estágio 3.')).toBeInTheDocument();

    await user.click(legend.getByRole('button', { name: 'Estágio 3' }));
    expect(legend.queryByRole('button', { name: 'Vestir' })).not.toBeInTheDocument();
    await user.click(legend.getByRole('button', { name: 'Estágio 2' }));
    await user.click(legend.getByRole('button', { name: 'Vestir' }));
    expect(companions.setLook).toHaveBeenCalledWith(
      null,
      expect.objectContaining({ outfit: 'corsario', hat: 'corsario', stage: 'dois' }),
    );
  });

  it('coleção em ordem: a épica espera a rara, mesmo com as missões prontas (ADR-112)', async () => {
    const { container } = setup();
    const shelf = within(await screen.findByRole('region', { name: 'Mar de Lendas' }));
    expect(shelf.getByText('Próxima: Capitã das Marés.')).toBeInTheDocument();
    const epic = card(container, 'navegador');
    expect(epic.getByText('Resgate Capitã das Marés para liberar.')).toBeInTheDocument();
    expect(epic.queryByRole('button', { name: 'Resgatar' })).not.toBeInTheDocument();
  });

  it('skin já resgatada conta como foi conquistada (ADR-112)', async () => {
    const closet = wardrobeFixture();
    const { container } = setup('/guarda-roupa', {
      ...closet,
      skins: closet.skins.map((skin) =>
        skin.piece === 'capita'
          ? {
              ...skin,
              unlockedAt: '2026-12-27T12:00:00Z',
              quests: skin.quests.map((quest) => ({
                ...quest,
                value: 7,
                done: true,
                reached_on: '2026-11-06',
              })),
            }
          : skin,
      ),
    });
    await screen.findByRole('region', { name: 'Mar de Lendas' });
    const rare = card(container, 'capita');
    expect(rare.getByText(/Zerar 5 jogos de aventura/)).toBeInTheDocument();
    expect(rare.getByText('Em 6 de novembro de 2026')).toBeInTheDocument();
    expect(rare.getByText('Feito')).toBeInTheDocument();
    expect(rare.queryByRole('button', { name: /Como conquistei/ })).not.toBeInTheDocument();
    // Com a rara, a épica pronta já pode ser resgatada.
    expect(card(container, 'navegador').getByRole('button', { name: 'Resgatar' })).toBeEnabled();
  });

  it('evento: com as missões feitas, escolhe um prêmio só', async () => {
    const { user, progress } = setup();
    const event = within(
      await screen.findByRole('region', { name: 'Ano Novo Chinês: Ano da Cabra' }),
    );
    expect(event.getByText('Missões cumpridas. Escolha um prêmio.')).toBeInTheDocument();
    expect(event.getAllByText('Só nesta edição, não volta')).toHaveLength(1);
    await user.click(event.getByRole('button', { name: 'Escolher Banner Cabra Dourada' }));
    expect(progress.claimEventPrize).toHaveBeenCalledWith('CABRA_2027', 'banner-cabra');
    await waitFor(() => {
      expect(event.queryByRole('button', { name: /Escolher/ })).not.toBeInTheDocument();
    });
    expect(event.getByText('É seu')).toBeInTheDocument();
  });

  it('festa que ainda não foi anunciada não aparece em lugar nenhum (ADR-101)', async () => {
    setup();
    await screen.findByRole('heading', { name: 'Por nível' });
    expect(screen.queryByText(/Carnaval|Páscoa|Festa Junina/)).not.toBeInTheDocument();
  });

  it('Início: festa com missões à vista e as missões de agora, cada uma com o seu cartão', async () => {
    const { user, router } = setup('/');
    const party = within(await screen.findByRole('region', { name: 'Festas' })).getByRole('link');
    expect(party).toHaveTextContent('Ano Novo Chinês: Ano da Cabra');
    expect(party).toHaveTextContent('Abrir o baú');
    const goals = within(screen.getByRole('region', { name: 'Para conquistar' }));
    expect(goals.getAllByRole('listitem')).toHaveLength(3);
    expect(goals.getAllByText('Missão cumprida. É só resgatar.')).toHaveLength(2);
    expect(goals.getByRole('link', { name: /Escolher efeito ou pedestal/ })).toHaveAttribute(
      'href',
      '/guarda-roupa?aba=efeitos',
    );
    await user.click(party);
    expect(router.state.location).toMatchObject({ pathname: '/guarda-roupa', hash: '#CABRA_2027' });
    await waitFor(() => {
      expect(screen.getByRole('region', { name: 'Ano Novo Chinês: Ano da Cabra' })).toHaveFocus();
    });
  });

  it('mascote de missão: resgata, leva junto e vê as fases (ADR-123)', async () => {
    // Quem chega pelo Início cai na aba e no cartão certos.
    const { user, container, progress, companions } = setup('/guarda-roupa#mascote-dragao');
    await screen.findByRole('region', { name: 'Mascotes' });
    const dragon = card(container, 'mascote-dragao', 'item');
    expect(dragon.getByText('Zerar 10 jogos de RPG')).toBeInTheDocument();
    // Por ganhar, sem nível; as fases mostram o que cada uma abre.
    expect(dragon.queryByRole('progressbar', { name: /Caminho até/ })).not.toBeInTheDocument();
    expect(dragon.getByText('Sela e montaria')).toBeInTheDocument();
    const wolf = card(container, 'mascote-lobo', 'item');
    await user.click(wolf.getByRole('button', { name: 'Resgatar' }));
    expect(progress.claimSkin).toHaveBeenCalledWith('mascote-lobo');
    const reveal = within(await screen.findByRole('dialog', { name: 'Lobo das Nuvens' }));
    await user.click(reveal.getByRole('button', { name: 'Levar comigo' }));
    expect(companions.setLook).toHaveBeenCalledWith(
      null,
      expect.objectContaining({ pet: 'lobo', gear: null, ride: false }),
    );
    expect(wolf.getByText('9 XP para o 2')).toBeInTheDocument();
  });

  it('enfeites (ADR-103): seguem a festa aberta e somem quando a pessoa desliga', async () => {
    vi.useFakeTimers({ now: new Date('2027-02-10T15:00:00Z'), toFake: ['Date'] });
    try {
      const { user, router } = setup('/');
      await screen.findByRole('region', { name: 'Festas' });
      await waitFor(() => {
        expect(document.documentElement.dataset.festa).toBe('cabra');
      });
      await router.navigate('/configuracoes/preferencias');
      await user.click(
        await screen.findByRole('checkbox', { name: 'Enfeites de festa nas telas' }),
      );
      expect(document.documentElement.dataset.festa).toBeUndefined();
      await user.click(screen.getByRole('checkbox', { name: 'Enfeites de festa nas telas' }));
    } finally {
      vi.useRealTimers();
    }
  });
});
