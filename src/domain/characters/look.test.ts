import { describe, expect, it } from 'vitest';

import { KITS, OUTFITS, SKINS } from './catalog';
import {
  closedSkin,
  DEFAULT_LOOK,
  fullLegend,
  parseLook,
  PRESETS,
  putOn,
  randomLook,
  repaint,
  showpiece,
  storedLook,
  unpaint,
  type CharacterLook,
} from './look';

describe('personagem (ADR-092, ADR-096 e ADR-122)', () => {
  it('lê o que veio do servidor; peça desconhecida volta ao padrão, sem perder o resto', () => {
    expect(parseLook(null)).toBeNull();
    expect(parseLook(undefined)).toBeNull();
    const look = parseLook({
      ...DEFAULT_LOOK,
      hair: 'futuro',
      outfit: 'ninja',
      legs: 'nenhuma',
      eyeColor: 'azul',
    });
    expect(look).toMatchObject({
      hair: DEFAULT_LOOK.hair,
      outfit: 'ninja',
      legs: null,
      eyeColor: DEFAULT_LOOK.eyeColor,
    });
  });

  it('quem montou antes continua igual: rosto em partes, capa nas costas e cada cor na zona principal', () => {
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
      hat: 'pirata',
      back: 'capa',
      paints: { 'roupa.a': '#2f7fb0', 'costas.a': '#d23b2c' },
    });
    // Na armadura, a cor que se trocava era a do pano; a skin chega nas cores dela.
    expect(parseLook({ ...old, outfit: 'cavaleiro', cape: null })?.paints).toEqual({
      'roupa.c': '#2f7fb0',
    });
    expect(parseLook({ ...old, outfit: 'corsario', cape: null })?.paints).toEqual({});
  });

  it('cor de zona que não existe ou não é cor fica de fora, e as outras valem', () => {
    const look = parseLook({
      ...DEFAULT_LOOK,
      paints: { 'roupa.a': '#1f3b5c', 'roupa.b': 'red', '<b>': '#1f3b5c', 'chapeu.m': 7 },
    });
    expect(look?.paints).toEqual({ 'roupa.a': '#1f3b5c' });
    expect(parseLook({ ...DEFAULT_LOOK, paints: 'azul' })?.paints).toEqual({});
  });

  it('o servidor só recebe as chaves novas quando elas foram usadas', () => {
    const plain = storedLook(DEFAULT_LOOK);
    for (const key of ['body', 'legs', 'feet', 'gloves', 'beardColor', 'paints', 'stage', 'stand'])
      expect(plain).not.toHaveProperty(key);
    const look: CharacterLook = {
      ...DEFAULT_LOOK,
      body: 'f',
      legs: 'cavaleiro',
      gloves: 'nada',
      beardColor: '#e0662a',
      paints: { 'roupa.a': '#1f3b5c' },
    };
    expect(parseLook(storedLook(look))).toEqual(look);
  });

  it('peça trocada chega nas cores dela; as cores das outras partes ficam', () => {
    const dyed = repaint(repaint(DEFAULT_LOOK, 'outfit', 'a', '#d23b2c'), 'back', 'a', '#1fa39a');
    expect(dyed.paints).toEqual({ 'roupa.a': '#d23b2c', 'costas.a': '#1fa39a' });
    expect(putOn(dyed, 'outfit', 'ninja')).toMatchObject({
      outfit: 'ninja',
      paints: { 'costas.a': '#1fa39a' },
    });
    expect(putOn(dyed, 'outfit', dyed.outfit)).toBe(dyed);
    expect(repaint(dyed, 'outfit', 'a', null).paints).toEqual({ 'costas.a': '#1fa39a' });
    expect(unpaint(dyed, 'back').paints).toEqual({ 'roupa.a': '#d23b2c' });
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

  it('só a skin inteira é apresentação; a cabeça sozinha, ou com outra roupa, não', () => {
    expect(fullLegend({ outfit: 'monge', hat: 'monge' })).toBe('monge');
    expect(fullLegend({ outfit: 'monge', hat: null })).toBeNull();
    expect(showpiece({ outfit: 'natal', hat: 'natal' })).toBe('natal');
    expect(showpiece({ outfit: 'ninja', hat: 'natal' })).toBeNull();
  });

  it('personagem pronto é a roupa dele, com qualquer coisa na cabeça (ADR-121)', () => {
    expect(closedSkin({ outfit: 'vazio' })).toBe('vazio');
    expect(closedSkin({ outfit: 'carmesim' })).toBeNull();
    expect(KITS).not.toHaveProperty('vazio');
  });
});
