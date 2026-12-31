import { describe, expect, it } from 'vitest';

import { SKIN_OUTFITS } from '../characters/catalog';
import { DEFAULT_LOOK, parseLook, randomLook, storedLook } from '../characters/look';
import { questLabel, questSchema } from './quests';
import {
  currentMission,
  lockedPieces,
  missions,
  skinPiece,
  standOpen,
  wardrobeSchema,
  wearSkin,
} from './wardrobe';

const quest = { key: 'X', genres: null, value: 0, target: 1, done: false };

describe('guarda-roupa', () => {
  it('a etapa vira frase, no singular e no plural', () => {
    expect(questLabel({ ...quest, metric: 'GAMES' })).toBe('Zerar 1 jogo');
    expect(
      questLabel({ ...quest, metric: 'GAMES', target: 5, genres: ['puzzle', 'visual-novel'] }),
    ).toBe('Zerar 5 jogos de quebra-cabeça ou visual novel');
    expect(questLabel({ ...quest, metric: 'REPLAYS', target: 2 })).toBe('Zerar de novo 2 jogos');
  });

  it('a skin veste roupa e chapéu, mantém o rosto e sobrevive ao salvar', () => {
    const look = wearSkin({ ...DEFAULT_LOOK, back: 'capa', left: 'katana', right: null }, 'dragao');
    expect(look).toMatchObject({
      outfit: 'dragao',
      hat: 'dragao',
      eyes: DEFAULT_LOOK.eyes,
      left: 'traje',
      back: null,
    });
    expect(parseLook(look)).toEqual(look);
    expect(storedLook(look)).not.toHaveProperty('stand');
    expect(parseLook(storedLook({ ...look, stage: 'dois' }))).toEqual({ ...look, stage: 'dois' });
  });

  it('coleção: estágio, mão avulsa e pedestal só para quem alcançou', () => {
    const closet = (owned: string[], finished = 0) =>
      wardrobeSchema.parse({
        level: 1,
        skins: ['capita', 'navegador', 'corsario'].map((piece) => ({
          id: piece,
          key: piece,
          name: piece,
          asset_ref: `skin-${piece}`,
          unlock_level: null,
          legendary: piece === 'corsario',
          event_series: null,
          collection: 'MAR',
          finished: piece === 'corsario' ? finished : null,
          unlocked_at: owned.includes(piece) ? '2026-12-27' : null,
          quests: [],
        })),
        events: [],
      });
    const all = ['capita', 'navegador', 'corsario'];
    const second = { ...wearSkin(DEFAULT_LOOK, 'corsario'), stage: 'dois' as const };
    expect(lockedPieces(second, closet(all, 2))).toHaveLength(1);
    expect(lockedPieces(second, closet(all, 3))).toEqual([]);
    const loose = { ...DEFAULT_LOOK, left: 'corsario' as const, right: null };
    expect(lockedPieces(loose, closet([])).map(({ name }) => name)).toEqual(['corsario']);
    // Lâmina de cristal é peça livre, mesmo com uma skin de mesmo nome.
    expect(lockedPieces({ ...loose, left: 'cristal' }, closet([]))).toEqual([]);
    expect(standOpen(closet(all), 'corsario')).toBe(true);
    expect(standOpen(closet(['corsario']), 'corsario')).toBe(false);
    expect(lockedPieces({ ...DEFAULT_LOOK, stand: 'corsario' }, closet(['corsario']))).toHaveLength(
      1,
    );
  });

  it('o sorteio nunca usa peça de skin', () => {
    const pieces = new Set<string>(SKIN_OUTFITS.map((item) => item.value));
    for (let i = 0; i < 200; i += 1) {
      const look = randomLook();
      expect(pieces.has(look.outfit) || pieces.has(look.hat ?? '')).toBe(false);
    }
  });

  it('as medidas novas também viram frase; a que esta versão não conhece não derruba a tela', () => {
    expect(questLabel({ ...quest, metric: 'BACKLOG_GAMES' })).toBe(
      'Zerar 1 jogo que esperava na biblioteca há um mês ou mais',
    );
    expect(questLabel({ ...quest, metric: 'BACKLOG_GAMES', target: 3 })).toBe(
      'Zerar 3 jogos que esperavam na biblioteca há um mês ou mais',
    );
    // As quatro famílias de estratégia do catálogo são uma palavra só.
    expect(
      questLabel({
        ...quest,
        metric: 'GAMES',
        target: 2,
        genres: ['strategy', 'turn-based-strategy-tbs', 'simulator'],
      }),
    ).toBe('Zerar 2 jogos de estratégia ou simulação');
    expect(questSchema.parse({ ...quest, metric: 'LUAS' }).metric).toBe('UNKNOWN');
  });

  it('missões: a escolhida de cada trilha, a pronta primeiro, sem prêmio de festa nem etapa bloqueada', () => {
    const skin = (name: string, extra: object) => ({
      id: name,
      key: name,
      name,
      asset_ref: 'skin-solar',
      unlock_level: null,
      legendary: false,
      event_series: null,
      unlocked_at: null,
      chosen: false,
      quests: [],
      ...extra,
    });
    const piece = (name: string, type: string, extra: object) => ({
      id: name,
      type,
      name,
      asset_ref: name,
      rarity: 'RARE',
      unlocked_at: null,
      chosen: false,
      ...extra,
    });
    const step = (value: number, target: number) => ({
      ...quest,
      metric: 'GAMES',
      value,
      target,
      done: value >= target,
    });
    const wardrobe = wardrobeSchema.parse({
      level: 6,
      skins: [
        skin('pronta', { quests: [step(5, 5)] }),
        skin('escolhida', { chosen: true, quests: [step(1, 5)] }),
        skin('bloqueada', { requires: 'pronta', quests: [step(0, 5)] }),
        skin('festa', { event_series: 'PASCOA', quests: [step(9, 10)] }),
        skin('minha', { unlocked_at: '2026-01-01', quests: [step(5, 5)] }),
      ],
      pieces: [piece('aura-chamas', 'CHARACTER_AURA', { quests: [step(0, 2)] })],
      stands: [
        piece('pedestal-gelo', 'CHARACTER_STAND', {
          chosen: true,
          quests: [step(1, 2), step(1, 1)],
        }),
        // De uma versão futura do banco: fica de fora, e o resto segue.
        piece('algo', 'CHARACTER_HOLOGRAM', { quests: [] }),
      ],
      events: [],
    });
    const list = missions(wardrobe);
    expect(list.map(({ name }) => name)).toEqual([
      'pronta',
      'pedestal-gelo',
      'escolhida',
      'aura-chamas',
    ]);
    expect(currentMission(list, 'SKIN')?.name).toBe('escolhida');
    expect(currentMission(list, 'EXTRA')).toMatchObject({ name: 'pedestal-gelo', progress: 0.75 });
    expect(currentMission(list, 'PET')).toBeNull();
  });

  it('servidor anterior à ADR-125: sem escolha, todas as missões contam', () => {
    const piece = {
      id: 'aura-chamas',
      type: 'CHARACTER_AURA',
      name: 'Chamas',
      asset_ref: 'aura-chamas',
      rarity: 'EPIC',
      unlocked_at: null,
      quests: [{ ...quest, metric: 'GAMES' }],
    };
    const old = { level: 1, skins: [], pieces: [piece], events: [] };
    const before = wardrobeSchema.parse(old);
    expect(before.choosing).toBe(false);
    expect(currentMission(missions(before), 'EXTRA')?.name).toBe('Chamas');
    expect(wardrobeSchema.parse({ ...old, stands: [] }).choosing).toBe(true);
  });

  it('ignora skin que esta versão não conhece', () => {
    const row = {
      id: '1',
      key: 'SKIN_X',
      name: 'X',
      unlock_level: 5,
      legendary: false,
      event_series: null,
      unlocked_at: null,
      quests: [],
    };
    const parsed = wardrobeSchema.parse({
      level: 1,
      skins: [
        { ...row, asset_ref: 'skin-inedita' },
        { ...row, asset_ref: 'skin-solar' },
      ],
    });
    expect(parsed.skins.map((skin) => skin.piece)).toEqual(['solar']);
    expect(skinPiece('banner-cabra')).toBeNull();
  });
});
