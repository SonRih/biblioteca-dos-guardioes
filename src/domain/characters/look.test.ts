import { describe, expect, it } from 'vitest';

import { characterLayers, DEFAULT_LOOK, parseLook, PRESETS, randomLook } from './look';

const names = (look = DEFAULT_LOOK, seated = false) =>
  characterLayers(look, seated).map((layer) => layer.name);

describe('personagem (ADR-092)', () => {
  it('lê o que veio do servidor; peça desconhecida volta ao padrão', () => {
    expect(parseLook(null)).toBeNull();
    expect(parseLook(undefined)).toBeNull();
    const look = parseLook({ ...DEFAULT_LOOK, hair: 'futuro', outfit: 'ninja', cape: 'azul' });
    expect(look).toMatchObject({ hair: DEFAULT_LOOK.hair, outfit: 'ninja', cape: null });
  });

  it('chapéu fechado esconde o volume do cabelo; headset não', () => {
    const curly = { ...DEFAULT_LOOK, hair: 'cacheado' as const };
    expect(names(curly)).toContain('cabelo-cacheado-volume');
    expect(names({ ...curly, hat: 'elmo' })).not.toContain('cabelo-cacheado-volume');
    expect(names({ ...curly, hat: 'elmo' })).toContain('cabelo-cacheado-base');
  });

  it('o controle só aparece no sofá, e a capa só para quem usa', () => {
    expect(names(DEFAULT_LOOK, true)).toContain('controle');
    expect(names()).not.toContain('controle');
    expect(names()).not.toContain('capa');
    expect(names({ ...DEFAULT_LOOK, cape: '#d23b2c' })[0]).toBe('capa');
  });

  it('modelos e sorteio geram personagens válidos', () => {
    for (const { look } of PRESETS) expect(parseLook(look)).toEqual(look);
    for (let index = 0; index < 50; index += 1) {
      const look = randomLook();
      expect(parseLook(JSON.parse(JSON.stringify(look)))).toEqual(look);
    }
  });
});
