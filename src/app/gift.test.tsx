import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';

import type { Wardrobe } from '../domain/wardrobe/wardrobe';
import { createFakeAuth, createFakeDependencies, SESSION_A } from '../features/testing/fake-auth';
import { createFakeCompanions } from '../features/testing/fake-companions';
import {
  createFakeProgress,
  giftEvent,
  openedGift,
  wardrobeFixture,
} from '../features/testing/fake-progress';
import { effectsPrefs, setEffectsPrefs } from '../shared/fx/prefs';
import { renderApp } from './test-utils';

const closed = () => wardrobeFixture({ events: [giftEvent()] });

function setup(path: string, wardrobe: Wardrobe = closed()) {
  const { auth } = createFakeAuth(SESSION_A);
  const { companions } = createFakeCompanions([]);
  const { progress } = createFakeProgress(undefined, [], [], [], wardrobe);
  // Os prêmios do presente não estão no catálogo falso; aqui importa só o pedido.
  progress.equipReward.mockResolvedValue(undefined);
  const view = renderApp(path, createFakeDependencies(auth, {}, { progress, companions }));
  return { ...view, progress, companions, user: userEvent.setup() };
}

afterEach(() => {
  setEffectsPrefs({ motion: true, sound: false });
  localStorage.clear();
});

describe('presente de Natal (ADR-095)', () => {
  it('abre, mostra os itens um a um e usa tudo de uma vez', async () => {
    const { user, progress, companions, container } = setup('/presente');
    expect(await screen.findByRole('heading', { name: /^Feliz Natal, / })).toBeInTheDocument();
    expect(screen.getByText(/Dá para abrir até 31 de janeiro\.$/)).toBeInTheDocument();
    // Surpresa é surpresa: nada do que tem dentro aparece antes de abrir.
    expect(screen.queryByText('Primeira Neve')).not.toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Abrir o presente' }));
    expect(progress.claimGift).toHaveBeenCalledExactlyOnceWith('NATAL_2026');

    const card = within(await screen.findByRole('article', { name: 'Cartão de Natal de 2026' }));
    expect(card.getByText('A sua biblioteca guarda 148 jogos.')).toBeInTheDocument();
    expect(card.getByText('Diego esteve do seu lado em 12 finais.')).toBeInTheDocument();

    const names = [
      'Guardião do Natal de 2026',
      'Guirlanda Encantada',
      'Banner Vila de Natal',
      'Pinheiro dos Guardiões',
      'Primeira Neve',
      'Guardião do Natal',
    ];
    for (const [index, name] of names.entries()) {
      await user.click(screen.getByRole('button', { name: 'Tirar mais um' }));
      expect(screen.getAllByText(name).length).toBeGreaterThan(0);
      expect(screen.getByText(new RegExp(`^${String(index + 2)} de 7`))).toBeInTheDocument();
    }
    expect(container.querySelector('[data-boneco="natal"]')).not.toBeNull();

    await user.click(screen.getByRole('button', { name: 'Ver tudo junto' }));
    expect(screen.getByRole('heading', { name: 'Tudo isto é seu' })).toHaveFocus();
    expect(
      within(screen.getByRole('list', { name: 'O que veio no presente' })).getAllByRole('listitem'),
    ).toHaveLength(7);

    await user.click(screen.getByRole('button', { name: 'Usar tudo agora' }));
    expect(await screen.findByRole('heading', { name: 'Tudo no lugar' })).toBeInTheDocument();
    expect(companions.setLook).toHaveBeenCalledWith(
      null,
      expect.objectContaining({ outfit: 'natal', hat: 'natal', aura: 'neve' }),
    );
    expect(progress.equipReward.mock.calls).toEqual(
      expect.arrayContaining([
        ['TITLE', 'title-natal'],
        ['AVATAR_BORDER', 'border-natal'],
        ['PROFILE_BANNER', 'banner-natal'],
      ]),
    );
    expect(progress.setRoomDecor).toHaveBeenCalledWith('decor-natal');
  });

  it('se o banco recusar, o presente continua fechado e nada é mostrado', async () => {
    const { user, progress } = setup('/presente');
    progress.claimGift.mockRejectedValueOnce(new Error('sem rede'));
    await user.click(await screen.findByRole('button', { name: 'Abrir o presente' }));
    expect(await screen.findByText('Não foi possível abrir o presente.')).toBeInTheDocument();
    expect(await screen.findByRole('button', { name: 'Abrir o presente' })).toBeEnabled();
    expect(screen.queryByText('Primeira Neve')).not.toBeInTheDocument();
  });

  it('quem já abriu revê a abertura sem pedir de novo ao banco', async () => {
    const { user, progress } = setup('/presente', openedGift(closed()));
    await user.click(await screen.findByRole('button', { name: 'Abrir de novo' }));
    expect(
      await screen.findByRole('article', { name: 'Cartão de Natal de 2026' }),
    ).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'ver tudo de uma vez' }));
    expect(screen.getByRole('heading', { name: 'Tudo isto é seu' })).toBeInTheDocument();
    expect(progress.claimGift).not.toHaveBeenCalled();
  });

  it('dois presentes ao mesmo tempo: cada um tem o seu endereço, e o fim de um leva ao outro (ADR-125)', async () => {
    const welcome = giftEvent({
      key: 'BOAS_VINDAS',
      series: 'BOAS_VINDAS',
      name: 'Boas-vindas',
      endsOn: null,
      prizes: [
        {
          id: 'pet-caramelo',
          type: 'CHARACTER_PET',
          name: 'Vira-lata Caramelo',
          assetRef: 'mascote-caramelo',
          rarity: 'SPECIAL',
          owned: false,
          unique: false,
        },
        {
          id: 'skin-estandarte',
          type: 'CHARACTER_SKIN',
          name: 'Porta-Estandarte',
          assetRef: 'skin-estandarte',
          rarity: 'LEGENDARY',
          owned: false,
          unique: false,
        },
      ],
    });
    const home = setup('/', wardrobeFixture({ events: [welcome, giftEvent()] }));
    expect(await screen.findAllByRole('link', { name: /Tem um presente seu aqui/ })).toHaveLength(
      2,
    );
    home.unmount();

    const { user, router, companions } = setup(
      '/presente',
      wardrobeFixture({ events: [welcome, giftEvent()] }),
    );
    expect(await screen.findByRole('heading', { name: /^Boas-vindas, / })).toBeInTheDocument();
    expect(router.state.location.pathname).toBe('/presente/BOAS_VINDAS');
    // Sem data para acabar, a página não inventa uma.
    expect(screen.queryByText(/Dá para abrir até/)).not.toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Abrir o presente' }));
    expect(await screen.findByText('Vira-lata Caramelo')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Tirar mais um' }));
    expect(await screen.findByText('Porta-Estandarte')).toBeInTheDocument();
    expect(screen.getByText('Lendária')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Ver tudo junto' }));
    await user.click(screen.getByRole('button', { name: 'Usar tudo agora' }));
    expect(companions.setLook).toHaveBeenCalledWith(
      null,
      expect.objectContaining({ outfit: 'estandarte', pet: 'caramelo' }),
    );
    await user.click(screen.getByRole('link', { name: 'Abrir o de Natal de 2026' }));
    expect(await screen.findByRole('heading', { name: /^Feliz Natal, / })).toBeInTheDocument();
  });

  it('fora das datas, a página avisa e volta ao Início', async () => {
    setup('/presente', wardrobeFixture({ events: [] }));
    expect(await screen.findByText('Nenhum presente agora')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Voltar ao Início' })).toHaveAttribute('href', '/');
  });

  it('o Início convida até a pessoa abrir', async () => {
    const waiting = setup('/');
    expect(await screen.findByRole('link', { name: /Tem um presente seu aqui/ })).toHaveAttribute(
      'href',
      '/presente/NATAL_2026',
    );
    waiting.unmount();
    const { progress } = setup('/', openedGift(closed()));
    await waitFor(() => {
      expect(progress.getWardrobe).toHaveBeenCalled();
    });
    expect(await screen.findByRole('heading', { name: 'Início' })).toBeInTheDocument();
    expect(screen.queryByRole('link', { name: /presente seu aqui/ })).not.toBeInTheDocument();
  });
});

describe('presente do Dia das Crianças (ADR-107)', () => {
  const box = giftEvent({
    key: 'DIA_DAS_CRIANCAS_2027',
    series: 'DIA_DAS_CRIANCAS',
    name: 'Dia das Crianças',
    startsOn: '2027-10-10',
    endsOn: '2027-10-18',
    prizes: (
      [
        ['CHARACTER_SKIN', 'Herói de Papelão', 'skin-papelao'],
        ['CHARACTER_AURA', 'Aviões de Papel', 'aura-avioes'],
        ['KEEPSAKE', 'Cartão do Dia das Crianças de 2027', 'cartao-criancas'],
      ] as const
    ).map(([type, name, assetRef]) => ({
      id: assetRef,
      type,
      name,
      assetRef,
      rarity: null,
      owned: false,
      unique: true,
    })),
  });

  it('tem texto e itens próprios, sem nada do Natal', async () => {
    const { user, progress, companions } = setup('/presente', wardrobeFixture({ events: [box] }));
    progress.claimGift.mockResolvedValue(undefined);
    expect(
      await screen.findByRole('heading', { name: /^Feliz Dia das Crianças, / }),
    ).toBeInTheDocument();
    expect(screen.getByText(/Dá para abrir até 18 de outubro\.$/)).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Abrir o presente' }));
    expect(progress.claimGift).toHaveBeenCalledExactlyOnceWith('DIA_DAS_CRIANCAS_2027');
    expect(
      await screen.findByRole('article', { name: 'Cartão do Dia das Crianças de 2027' }),
    ).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'ver tudo de uma vez' }));
    expect(screen.queryByText(/Natal|Reis/)).not.toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Usar tudo agora' }));
    expect(companions.setLook).toHaveBeenCalledWith(
      null,
      expect.objectContaining({ outfit: 'papelao', hat: 'papelao', aura: 'avioes' }),
    );
  });

  it('a edição seguinte espera a versão que a conhece', async () => {
    setup('/presente', wardrobeFixture({ events: [{ ...box, key: 'DIA_DAS_CRIANCAS_2028' }] }));
    expect(await screen.findByText('Nenhum presente agora')).toBeInTheDocument();
  });
});

describe('itens do presente fora dele', () => {
  it('guarda-roupa: cada item na aba dele, para pôr e tirar', async () => {
    const { user, progress, companions, container } = setup('/guarda-roupa', openedGift(closed()));
    const party = within(await screen.findByRole('region', { name: 'De festas e presentes' }));
    expect(party.getAllByText('Edição única', { selector: 'span' })).toHaveLength(1);
    // Já aberto, o convite vira um atalho para rever.
    expect(screen.getByRole('link', { name: 'Rever a abertura: Natal de 2026' })).toHaveAttribute(
      'href',
      '/presente/NATAL_2026',
    );

    const tabs = within(screen.getByRole('navigation', { name: 'Partes do guarda-roupa' }));
    await user.click(tabs.getByRole('link', { name: /^Efeitos/ }));
    expect(container.querySelector('[data-item="aura-neve"] [data-aura="neve"]')).not.toBeNull();
    await user.click(screen.getByRole('button', { name: 'Usar o efeito' }));
    expect(companions.setLook).toHaveBeenCalledWith(
      null,
      expect.objectContaining({ aura: 'neve' }),
    );

    await user.click(tabs.getByRole('link', { name: /^Sala e cartões/ }));
    await user.click(screen.getByRole('button', { name: 'Pôr na sala' }));
    expect(progress.setRoomDecor).toHaveBeenCalledWith('decor-natal');
    await user.click(await screen.findByRole('button', { name: 'Tirar da sala' }));
    expect(progress.setRoomDecor).toHaveBeenLastCalledWith(null);
    expect(screen.getByRole('link', { name: 'Ler o cartão' })).toHaveAttribute('href', '/cartas');
  });

  it('criador: o efeito só aparece para quem tem', async () => {
    const without = setup('/personagem');
    await without.user.click(await screen.findByRole('button', { name: 'Efeito' }));
    // O do presente é surpresa até abrir; o de missão aparece, com o aviso de que falta ganhar.
    expect(await screen.findByRole('button', { name: /Chamas/ })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Primeira Neve' })).not.toBeInTheDocument();
    without.unmount();

    const { user, companions } = setup('/personagem', openedGift(closed()));
    await user.click(await screen.findByRole('button', { name: 'Efeito' }));
    await user.click(await screen.findByRole('button', { name: 'Primeira Neve' }));
    await user.click(screen.getByRole('button', { name: 'Salvar' }));
    expect(companions.setLook).toHaveBeenCalledWith(
      null,
      expect.objectContaining({ aura: 'neve' }),
    );
  });

  it('o cartão fica em Minhas cartas, mesmo sem nenhum jogo zerado', async () => {
    const { user } = setup('/cartas', openedGift(wardrobeFixture({ events: [] })));
    // Fica no álbum, junto das cartas, e abre com o texto (ADR-101).
    const album = within(await screen.findByRole('list', { name: 'Cartas' }));
    await user.click(album.getByRole('button', { name: /Cartão de Natal.*Edição única.*2026/ }));
    expect(
      await screen.findByRole('article', { name: 'Cartão de Natal de 2026' }),
    ).toBeInTheDocument();
  });
});

describe('efeitos e som (ADR-095)', () => {
  it('som começa desligado, e as duas escolhas ficam neste aparelho', async () => {
    const { user } = setup('/configuracoes/preferencias');
    const motion = await screen.findByRole('checkbox', { name: 'Efeitos animados' });
    const sound = screen.getByRole('checkbox', { name: 'Som nas aberturas' });
    expect(motion).toBeChecked();
    expect(sound).not.toBeChecked();
    await user.click(motion);
    await user.click(sound);
    expect(JSON.parse(localStorage.getItem('bdg.efeitos') ?? '{}')).toEqual({
      decor: true,
      motion: false,
      sound: true,
    });
  });

  it('nada toca com o som desligado; com ele ligado, a música para ao sair', async () => {
    const created = vi.fn();
    const param = () => ({
      value: 0,
      setValueAtTime: vi.fn(),
      linearRampToValueAtTime: vi.fn(),
      exponentialRampToValueAtTime: vi.fn(),
      setTargetAtTime: vi.fn(),
    });
    const node = () => ({
      connect: vi.fn(),
      start: vi.fn(),
      stop: vi.fn(),
      gain: param(),
      frequency: param(),
      threshold: param(),
      delayTime: param(),
      Q: param(),
      context: { currentTime: 0 },
    });
    class FakeAudio {
      currentTime = 0;
      sampleRate = 100;
      destination = {};
      constructor() {
        created();
      }
      resume = () => Promise.resolve();
      createGain = node;
      createOscillator = node;
      createDelay = node;
      createBiquadFilter = node;
      createDynamicsCompressor = node;
      createBufferSource = node;
      createBuffer = () => ({ getChannelData: () => new Float32Array(100) });
    }
    vi.stubGlobal('AudioContext', FakeAudio);
    const { user, unmount } = setup('/presente');
    await screen.findByRole('button', { name: 'Abrir o presente' });
    expect(created).not.toHaveBeenCalled();
    await user.click(screen.getByRole('button', { name: 'Som' }));
    expect(screen.getByRole('button', { name: 'Som' })).toHaveAttribute('aria-pressed', 'true');
    expect(effectsPrefs().sound).toBe(true);
    expect(created).toHaveBeenCalledOnce();
    unmount();
    vi.unstubAllGlobals();
  });
});
