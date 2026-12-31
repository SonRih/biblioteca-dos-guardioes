import { describe, expect, it } from 'vitest';

import { wearSkin } from '../wardrobe/wardrobe';
import {
  atStage,
  callPet,
  DEFAULT_LOOK,
  keepPet,
  parseLook,
  petOf,
  pictured,
  PRESETS,
  repaintPet,
  storedLook,
  unpaintPet,
  type CharacterLook,
} from './look';
import { gearsOf, PET_TOP, petKind, PETS, petSize, petStage, stageOf } from './pets';

const withPet = (change: Partial<CharacterLook>): CharacterLook => ({
  ...DEFAULT_LOOK,
  pet: 'lobo',
  ...change,
});

describe('Mascotes que crescem (ADR-123)', () => {
  it('todo mascote cresce a cada nível, do filhote ao adulto', () => {
    for (const { value, size } of PETS) {
      expect(petSize(value, 1)).toBeCloseTo(size[0]);
      expect(petSize(value, PET_TOP)).toBeCloseTo(size[1]);
      for (let level = 2; level <= PET_TOP; level += 1)
        expect(petSize(value, level)).toBeGreaterThan(petSize(value, level - 1));
    }
    expect([1, 9, 10, 20, 29, 30].map((level) => petStage(level).label)).toEqual([
      'Filhote',
      'Filhote',
      'Crescido',
      'Jovem',
      'Jovem',
      'Adulto',
    ]);
  });

  it('só quem carrega gente tem sela, e cada fase abre o que é dela', () => {
    for (const { value, mount } of PETS) expect(gearsOf(value).includes('sela')).toBe(mount);
    expect(stageOf('lobo', 0)).toEqual({ level: 1, gear: null, ride: false });
    expect(stageOf('lobo', 1)).toEqual({ level: 10, gear: 'coleira', ride: false });
    expect(stageOf('lobo', 2)).toEqual({ level: 20, gear: 'sela', ride: true });
    expect(stageOf('gato', 2)).toEqual({ level: 20, gear: 'coleira', ride: false });
    expect(stageOf('gato', 3)).toEqual({ level: 30, gear: 'armadura', ride: false });
    expect(stageOf('robo', 3).gear).toBeNull();
  });

  it('traje e montaria só aparecem com o nível deles', () => {
    expect(petOf(DEFAULT_LOOK)).toBeNull();
    expect(petOf(withPet({ petLevel: 19, gear: 'sela', ride: true }))).toMatchObject({
      gear: null,
      ride: false,
    });
    expect(petOf(withPet({ petLevel: 20, gear: 'sela', ride: true }))).toMatchObject({
      gear: 'sela',
      ride: true,
    });
    // O gato veste armadura, mas não carrega ninguém.
    expect(petOf(withPet({ pet: 'gato', petLevel: 30, gear: 'sela', ride: true }))).toMatchObject({
      gear: null,
      ride: false,
    });
  });

  it('o nível é do servidor: não vai no que se salva, e volta no que se lê', () => {
    const look = withPet({ petLevel: 22, gear: 'sela', ride: true });
    const sent = storedLook(look);
    expect(sent).toMatchObject({ pet: 'lobo', gear: 'sela', ride: true });
    expect(sent).not.toHaveProperty('petLevel');
    expect(parseLook({ ...sent, petLevel: 22 })).toEqual(look);
    // Sem nível para o traje, ele não é pedido: o servidor recusaria.
    expect(storedLook({ ...look, petLevel: 3 })).not.toHaveProperty('gear');
    expect(storedLook(DEFAULT_LOOK)).not.toHaveProperty('ride');
    expect(parseLook({ pet: 'lobo', petLevel: 99 })?.petLevel).toBe(1);
  });

  it('as cores são por parte, e as do traje ficam à parte', () => {
    const painted = repaintPet(
      repaintPet(withPet({ petLevel: 30 }), 'a', '#112233'),
      'A',
      '#445566',
    );
    expect(painted.paints).toEqual({ 'mascote.a': '#112233', 'arreio.a': '#445566' });
    // O servidor só aceita chaves assim.
    for (const key of Object.keys(painted.paints)) expect(key).toMatch(/^[a-z]{2,10}[.][a-z]$/);
    expect(petOf(painted)?.colors).toEqual({ a: '#112233', A: '#445566' });
    expect(repaintPet(painted, 'a', null).paints).toEqual({ 'arreio.a': '#445566' });
    expect(
      unpaintPet({ ...painted, paints: { ...painted.paints, 'roupa.a': '#000000' } }).paints,
    ).toEqual({ 'roupa.a': '#000000' });
  });

  it('trocar de skin ou de modelo não tira o mascote nem as cores dele', () => {
    const look = repaintPet(withPet({ petLevel: 12, gear: 'coleira' }), 'a', '#112233');
    const mage = PRESETS.find(({ key }) => key === 'mago')?.look ?? DEFAULT_LOOK;
    for (const next of [wearSkin(look, 'jarl'), keepPet(look, mage)]) {
      expect(petOf(next)).toEqual(petOf(look));
      expect(next.outfit).not.toBe(look.outfit);
    }
  });

  it('chamar outro mascote começa limpo, no nível dele', () => {
    const look = repaintPet(
      withPet({ petLevel: 30, gear: 'armadura', ride: true }),
      'a',
      '#112233',
    );
    expect(callPet(look, 'gato', 4)).toMatchObject({
      pet: 'gato',
      petLevel: 4,
      gear: null,
      ride: false,
      paints: {},
    });
    expect(callPet(look, 'lobo', 30)).toBe(look);
    expect(callPet(look, null, 1)).toMatchObject({ pet: null, petLevel: 1, ride: false });
  });

  it('espiar uma fase mostra o mascote nela, com o que ela abre', () => {
    expect(petOf(atStage(withPet({ petLevel: 3 }), 2))).toMatchObject({
      level: 20,
      gear: 'sela',
      ride: true,
    });
    expect(atStage(DEFAULT_LOOK, 3)).toBe(DEFAULT_LOOK);
  });

  it('na foto de perto o mascote não aparece, e a foto é a mesma com ou sem ele', () => {
    const look = repaintPet(withPet({ petLevel: 30, aura: 'neve' }), 'a', '#112233');
    expect(pictured(look, false)).toEqual(DEFAULT_LOOK);
    expect(petOf(pictured(look, true))).toEqual(petOf(look));
    // O traje que o nível não abriu não muda a foto.
    const small = withPet({ petLevel: 2 });
    expect(pictured({ ...small, gear: 'armadura', ride: true }, true)).toEqual(
      pictured(small, true),
    );
  });

  it('quem voa e quem monta estão de acordo com o tamanho', () => {
    for (const { value } of PETS) {
      const { mount, size } = petKind(value);
      if (mount) expect(size[1]).toBeGreaterThanOrEqual(1.5);
      else expect(size[1]).toBeLessThanOrEqual(1.2);
    }
  });
});
