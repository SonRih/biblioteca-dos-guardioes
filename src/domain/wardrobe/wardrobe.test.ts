import { describe, expect, it } from 'vitest';

import { SKIN_OUTFITS } from '../characters/catalog';
import { DEFAULT_LOOK, parseLook, randomLook } from '../characters/look';
import { questLabel, skinPiece, wardrobeSchema, wearSkin } from './wardrobe';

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
