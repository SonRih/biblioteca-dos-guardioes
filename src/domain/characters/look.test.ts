import { describe, expect, it } from 'vitest';

import { OUTFITS, SKINS } from './catalog';
import {
  characterLayers,
  DEFAULT_LOOK,
  parseLook,
  PRESETS,
  randomLook,
  withHand,
  type CharacterLook,
} from './look';

const names = (look: Partial<CharacterLook> = {}, seated = false) =>
  characterLayers({ ...DEFAULT_LOOK, ...look }, seated).map((layer) => layer.name);

describe('personagem (ADR-092 e ADR-096)', () => {
  it('lê o que veio do servidor; peça desconhecida volta ao padrão, sem perder o resto', () => {
    expect(parseLook(null)).toBeNull();
    expect(parseLook(undefined)).toBeNull();
    const look = parseLook({ ...DEFAULT_LOOK, hair: 'futuro', outfit: 'ninja', backColor: 'azul' });
    expect(look).toMatchObject({
      hair: DEFAULT_LOOK.hair,
      outfit: 'ninja',
      backColor: DEFAULT_LOOK.backColor,
    });
  });

  it('quem montou antes continua igual: o rosto inteiro vira partes e a capa vai para as costas', () => {
    const old = {
      skin: '#8a5232',
      face: 'confiante',
      hair: 'moicano',
      hairColor: '#e0457b',
      beard: 'curta',
      outfit: 'pirata',
      outfitColor: '#2f7fb0',
      hat: 'pirata',
      cape: '#d23b2c',
      aura: null,
    };
    expect(parseLook(old)).toEqual({
      ...DEFAULT_LOOK,
      skin: '#8a5232',
      brows: 'torta',
      mouth: 'torta',
      hair: 'moicano',
      hairColor: '#e0457b',
      beard: 'curta',
      outfit: 'pirata',
      outfitColor: '#2f7fb0',
      hat: 'pirata',
      back: 'capa',
      backColor: '#d23b2c',
    });
    expect(parseLook({ ...old, face: 'piscada', cape: null })).toMatchObject({
      eyes: 'piscada',
      mouth: 'sorriso',
      back: null,
    });
  });

  it('chapéu fechado esconde o volume do cabelo; headset não', () => {
    expect(names({ hair: 'cacheado' })).toContain('cabelo-cacheado-volume');
    expect(names({ hair: 'cacheado', hat: 'elmo' })).not.toContain('cabelo-cacheado-volume');
    expect(names({ hair: 'cacheado', hat: 'elmo' })).toContain('cabelo-cacheado-base');
    expect(names({ hair: 'franja', hat: 'palha' })).toContain('cabelo-franja-mechas');
  });

  it('cabeça de robô e elmo fechado escondem todo o cabelo de trás; o mascote vai na frente', () => {
    expect(names({ hair: 'longo', hat: 'robo' })).not.toContain('cabelo-longo-tras');
    expect(names({ hair: 'longo', hat: 'vampiro' })).toContain('cabelo-longo-volume');
    expect(names({ pet: 'coruja' }).at(-1)).toBe('mascote-coruja');
    expect(names({ pet: 'coruja' }, true)).toContain('mascote-coruja');
  });

  it('peças que brigam: máscara cobre boca e barba; óculos de aviação não vão sob chapéu', () => {
    const masked = names({ mask: 'ninja', beard: 'longa' });
    expect(masked).toContain('mascara-ninja');
    expect(masked.some((name) => name.startsWith('boca-') || name.startsWith('barba-'))).toBe(
      false,
    );
    expect(names({ glasses: 'aventureiro', hat: null })).toContain('oculos-aventureiro');
    expect(names({ glasses: 'aventureiro', hat: 'elmo' })).not.toContain('oculos-aventureiro');
  });

  it('mãos: o conjunto do traje sai inteiro quando a pessoa escolhe outra coisa', () => {
    expect(names({ outfit: 'cavaleiro' })).toContain('frente-cavaleiro');
    const armed = withHand({ ...DEFAULT_LOOK, outfit: 'cavaleiro' }, 'left', 'katana');
    expect(armed).toMatchObject({ left: 'katana', right: null });
    expect(names(armed)).toEqual(expect.arrayContaining(['luva-cavaleiro', 'esquerda-katana']));
    expect(names(armed)).not.toContain('frente-cavaleiro');
    expect(withHand(withHand(armed, 'right', 'orbe'), 'left', 'traje')).toMatchObject({
      left: 'traje',
      right: 'traje',
    });
  });

  it('sentados, os dois seguram o controle; pele à mostra pede o corpo por baixo', () => {
    const seated = names({ left: 'katana', right: null, outfit: 'camiseta' }, true);
    expect(seated).toEqual(expect.arrayContaining(['controle', 'corpo']));
    expect(seated).not.toContain('esquerda-katana');
    expect(names()).not.toContain('corpo');
  });

  it('modelos e sorteio geram personagens válidos, e os oito primeiros não mudam de lugar', () => {
    expect(PRESETS.slice(0, 8).map(({ key }) => key)).toEqual([
      'cavaleiro',
      'arqueira',
      'samurai',
      'astronauta',
      'mago',
      'ninja',
      'viking',
      'pirata',
    ]);
    for (const { look } of PRESETS) expect(parseLook(look)).toEqual(look);
    for (let index = 0; index < 80; index += 1) {
      const look = randomLook();
      expect(parseLook(JSON.parse(JSON.stringify(look)))).toEqual(look);
      expect(OUTFITS.some(({ value }) => value === look.outfit)).toBe(true);
      expect(SKINS.some(({ value }) => value === look.skin)).toBe(true);
    }
  });
});
