import { describe, expect, it } from 'vitest';

import { SKIN_OUTFITS } from '../characters/catalog';
import { DEFAULT_LOOK, parseLook, randomLook } from '../characters/look';
import { nearestGoals, questLabel, skinPiece, wardrobeSchema, wearSkin } from './wardrobe';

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
  });

  it('o sorteio nunca usa peça de skin', () => {
    const pieces = new Set<string>(SKIN_OUTFITS.map((item) => item.value));
    for (let i = 0; i < 200; i += 1) {
      const look = randomLook();
      expect(pieces.has(look.outfit) || pieces.has(look.hat ?? '')).toBe(false);
    }
  });

  it('o que está mais perto: pronto primeiro, depois o mais adiantado, sem prêmio de festa', () => {
    const skin = (name: string, extra: object) => ({
      id: name,
      key: name,
      name,
      asset_ref: 'skin-solar',
      unlock_level: null,
      legendary: false,
      event_series: null,
      unlocked_at: null,
      quests: [],
      ...extra,
    });
    const step = (value: number, target: number) => ({
      ...quest,
      metric: 'GAMES',
      value,
      target,
      done: value >= target,
    });
    const goals = nearestGoals(
      wardrobeSchema.parse({
        level: 6,
        skins: [
          skin('nível', { unlock_level: 10 }),
          skin('pronta', { quests: [step(5, 5)] }),
          skin('começo', { quests: [step(1, 5)] }),
          skin('duas etapas', { quests: [step(4, 5), step(2, 2)] }),
          skin('festa', { event_series: 'PASCOA', quests: [step(9, 10)] }),
          skin('minha', { unlocked_at: '2026-01-01', quests: [step(5, 5)] }),
        ],
        events: [],
      }),
      3,
    );
    expect(goals.map((goal) => goal.name)).toEqual(['pronta', 'duas etapas', 'nível']);
    expect(goals[0]).toMatchObject({ ready: true, step: null });
    expect(goals[1]?.step).toEqual({ label: 'Zerar 5 jogos', value: 4, target: 5 });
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
      event: null,
    });
    expect(parsed.skins.map((skin) => skin.piece)).toEqual(['solar']);
    expect(skinPiece('banner-cabra')).toBeNull();
  });
});
