import { describe, expect, it } from 'vitest';

import {
  FESTIVE_SKINS,
  LEGENDS,
  OUTFITS,
  SKIN_HATS,
  SKIN_OUTFITS,
} from '../../../domain/characters/catalog';
import {
  closedSkin,
  DEFAULT_LOOK,
  PRESETS,
  type CharacterLook,
} from '../../../domain/characters/look';
import { skinModel, SKIN_PIECES } from '../../../domain/wardrobe/models';
import { auraOf } from '../auras';
import { CREATOR_TABS } from '../creator-tabs';
import { standOf } from '../stands';
import type { Dress } from './pecas';
import { dressOf, fileOf, petZones, pieceInfo, zonesOf } from './traje';

const PIECES = Object.keys(import.meta.glob('./pecas/*.bin', { query: '?url&no-inline' })).map(
  (path) => path.slice('./pecas/'.length, -4),
);
const PHOTOS = new Set(
  Object.keys(import.meta.glob('../fotos/**/*.webp', { query: '?url&no-inline' })).map((path) =>
    path.slice('../fotos/'.length, -5),
  ),
);
const dressed = (look: Partial<CharacterLook>): Dress => {
  const wanted = dressOf({ ...DEFAULT_LOOK, ...look });
  if (wanted.closed) throw new Error('personagem pronto');
  return wanted.dress;
};
const files = (look: Partial<CharacterLook>) => dressed(look).pieces.map(({ file }) => file);
const partsOf = (look: Partial<CharacterLook>, file: string) =>
  dressed(look).pieces.find((piece) => piece.file === file)?.parts ?? [];

describe('Catálogo e peças (ADR-122)', () => {
  it('toda opção do Criador tem a peça e a foto dela', () => {
    const slots = CREATOR_TABS.flatMap((tab) => tab.slots);
    const missing = slots.flatMap(({ options, photo }) =>
      options
        .filter(({ value }) => !['traje', 'nada'].includes(value))
        .map(({ value }) => `pecas/${photo(value)}`)
        .filter((name) => !PHOTOS.has(name)),
    );
    expect(missing).toEqual([]);
  });

  it('toda peça que uma aparência pede existe, com as cores que as telas mostram', () => {
    const looks: CharacterLook[] = [
      ...PRESETS.map(({ look }) => look),
      ...SKIN_PIECES.map(skinModel),
      ...[...OUTFITS, ...SKIN_OUTFITS].map(({ value }) => ({ ...DEFAULT_LOOK, outfit: value })),
    ];
    const missing = looks
      .filter((look) => !closedSkin(look))
      .flatMap((look) => files(look))
      .filter((file) => !PIECES.includes(file));
    expect(missing).toEqual([]);
    for (const name of PIECES)
      if (/^(roupa|chapeu|mao|costas)-/.test(name)) expect(pieceInfo(name).zonas).toBeDefined();
  });

  it('todo modelo e toda skin têm foto, e toda skin tem roupa e cabeça', () => {
    for (const { key } of PRESETS)
      for (const pose of ['pe', 'rosto', 'esq', 'dir'])
        expect(PHOTOS.has(`modelos/${key}-${pose}`)).toBe(true);
    for (const piece of SKIN_PIECES) expect(PHOTOS.has(`skins/${piece}-pe`)).toBe(true);
    const names = SKIN_OUTFITS.map(({ value }) => value);
    expect(SKIN_HATS.map(({ value }) => value)).toEqual(names);
    expect([...SKIN_PIECES].sort()).toEqual([...names].sort());
  });

  it('todo personagem pronto tem modelo e ficha (ADR-121)', () => {
    const models = import.meta.glob('./modelos/*', { query: '?url&no-inline' });
    const closed = SKIN_PIECES.filter((piece) => closedSkin(skinModel(piece)));
    expect(Object.keys(models).sort()).toEqual(
      [
        ...closed.flatMap((name) => [`./modelos/${name}.bin`, `./modelos/${name}.json`]),
        './modelos/movimentos.bin',
      ].sort(),
    );
  });
});

describe('Da aparência para as peças (ADR-122)', () => {
  it('calça, calçado e luvas de outra roupa tomam o lugar dos que vieram com o traje', () => {
    const look = { outfit: 'cavaleiro', legs: 'moletom', gloves: 'nada' } as const;
    expect(partsOf(look, 'roupa-cavaleiro')).toEqual(['cima', 'pes']);
    expect(partsOf(look, 'roupa-moletom')).toEqual(['baixo']);
    expect(partsOf({ outfit: 'cavaleiro' }, 'roupa-cavaleiro')).toEqual([
      'baixo',
      'cima',
      'maos',
      'pes',
    ]);
  });

  it('o que está nas costas troca de lugar com a capa do traje', () => {
    expect(partsOf({ outfit: 'rei' }, 'roupa-rei')).toContain('costas');
    const winged = { outfit: 'rei', back: 'asas' } as const;
    expect(partsOf(winged, 'roupa-rei')).not.toContain('costas');
    expect(files(winged)).toContain('costas-asas');
  });

  it('nas mãos vem o que o traje traz, até a pessoa escolher outra coisa', () => {
    expect(files({ outfit: 'cavaleiro' })).toEqual(
      expect.arrayContaining(['mao-espada', 'mao-escudo']),
    );
    const armed = files({ outfit: 'cavaleiro', left: 'katana', right: null });
    expect(armed).toContain('mao-katana');
    expect(armed).not.toContain('mao-escudo');
    // Algumas skins têm um item diferente em cada mão.
    expect(files({ outfit: 'monge' })).toEqual(
      expect.arrayContaining(['mao-monge', 'mao-monge-esq']),
    );
  });

  it('cabeça inteira esconde rosto, cabelo e barba; máscara esconde a barba e a boca', () => {
    const covered = files({ outfit: 'robo', hat: 'robo', beard: 'longa', glasses: 'redondo' });
    expect(covered.some((file) => /^(cabelo|barba|oculos)-/.test(file))).toBe(false);
    const masked = files({ mask: 'ninja', beard: 'longa', mouth: 'chiclete' });
    expect(masked).toContain('mascara-ninja');
    expect(masked.some((file) => /^(barba|boca)-/.test(file))).toBe(false);
    expect(files({ mouth: 'chiclete' })).toContain('boca-bola');
  });

  it('óculos de aviação ficam na testa: não vão debaixo de chapéu; barba por fazer é pintada', () => {
    expect(files({ glasses: 'aventureiro' })).toContain('oculos-aventureiro');
    expect(files({ glasses: 'aventureiro', hat: 'elmo' })).not.toContain('oculos-aventureiro');
    expect(files({ glasses: 'aventureiro', hat: 'fone' })).toContain('oculos-aventureiro');
    expect(dressed({ beard: 'rala' }).face.stubble).toBe(true);
    expect(files({ beard: 'rala' }).some((file) => file.startsWith('barba-'))).toBe(false);
  });

  it('lendária inteira ganha os acréscimos do estágio; skin de festa inteira flutua, entra e tem pedestal', () => {
    for (const { value } of LEGENDS) {
      const file = `roupa-${value}`;
      const whole = { outfit: value, hat: value };
      expect(partsOf(whole, file)).not.toContain('dois');
      expect(partsOf({ ...whole, stage: 'dois' }, file)).toContain('dois');
      expect(partsOf({ ...whole, stage: 'dois' }, file)).not.toContain('tres');
      expect(partsOf({ ...whole, stage: 'tres' }, file)).toEqual(
        expect.arrayContaining(['dois', 'tres']),
      );
      expect(partsOf({ ...whole, hat: null, stage: 'tres' }, file)).not.toContain('tres');
    }
    // Nestas, o que voa em volta (fogos e escudos) é desenhado pelo efeito, e não pela roupa.
    const drawn = new Set<string>(['virada', 'estandarte']);
    for (const value of FESTIVE_SKINS) {
      const look = { ...DEFAULT_LOOK, outfit: value, hat: value };
      if (drawn.has(value)) expect(auraOf(look)).not.toBeNull();
      else expect(partsOf(look, `roupa-${value}`)).toContain('flutua');
      expect(partsOf({ ...look, hat: null }, `roupa-${value}`)).not.toContain('flutua');
      expect(standOf(look)).toBe(value);
      expect(standOf({ ...look, hat: null })).toBeNull();
    }
  });

  it('as cores de uma parte são só as que aparecem nela, com a escolhida no lugar da original', () => {
    const look: CharacterLook = {
      ...DEFAULT_LOOK,
      outfit: 'cavaleiro',
      legs: 'moletom',
      paints: { 'roupa.c': '#1fa39a', 'calca.c': '#d23b2c' },
    };
    const outfit = zonesOf(look, 'outfit');
    expect(outfit.find(({ zone }) => zone === 'c')).toMatchObject({
      label: 'Pano',
      color: '#1fa39a',
    });
    expect(zonesOf(look, 'legs').map(({ zone, color }) => [zone, color])).toEqual([
      ['c', '#d23b2c'],
    ]);
    expect(dressed(look).pieces.find(({ file }) => file === 'roupa-moletom')?.paints).toEqual({
      c: '#d23b2c',
    });
    // Orelha de elfo nasce da cor da pele.
    expect(zonesOf({ ...DEFAULT_LOOK, ear: 'elfo' }, 'ear')[0]?.own).toBe(DEFAULT_LOOK.skin);
    expect(fileOf({ ...DEFAULT_LOOK, gloves: 'nada' }, 'gloves')).toBeNull();
  });

  it('personagem pronto não se mistura com peças', () => {
    expect(dressOf({ ...DEFAULT_LOOK, outfit: 'vazio', hat: 'bone' })).toEqual({ closed: 'vazio' });
  });
});

describe('Cores do mascote (ADR-123)', () => {
  const labels = (look: Partial<CharacterLook>) =>
    petZones({ ...DEFAULT_LOOK, pet: 'lobo', ...look }).map(({ label }) => label);
  it('as do traje só aparecem com ele vestido', () => {
    expect(petZones(DEFAULT_LOOK)).toEqual([]);
    expect(labels({ petLevel: 30 })).toContain('Pelagem');
    expect(labels({ petLevel: 30 })).not.toContain('Pano e couro');
    expect(labels({ petLevel: 30, gear: 'coleira' })).toContain('Pano e couro');
    expect(labels({ petLevel: 30, gear: 'coleira' })).not.toContain('Armadura');
    // A armadura de quem carrega gente vem com a sela.
    expect(labels({ petLevel: 30, gear: 'armadura' })).toEqual(
      expect.arrayContaining(['Armadura', 'Correias', 'Pedra']),
    );
    // Sem nível, o traje não é vestido.
    expect(labels({ petLevel: 9, gear: 'coleira' })).not.toContain('Pano e couro');
  });
  it('cada zona mostra a cor escolhida, ou a de nascença', () => {
    const [first] = petZones({
      ...DEFAULT_LOOK,
      pet: 'lobo',
      paints: { 'mascote.a': '#123456' },
    });
    expect(first).toMatchObject({ zone: 'a', color: '#123456' });
    expect(first?.own).not.toBe('#123456');
  });
});
