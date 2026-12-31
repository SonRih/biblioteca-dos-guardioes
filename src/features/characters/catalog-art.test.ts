import {
  FESTIVE_SKINS,
  FIGURES,
  LEGENDS,
  SKIN_HATS,
  SKIN_OUTFITS,
} from '../../domain/characters/catalog';
import { DEFAULT_LOOK, FIGURE_PAINTS, characterLayers } from '../../domain/characters/look';
import { describe, expect, it } from 'vitest';

import { entrancePiece } from './entrance-pieces';
import { standOf } from './stands';
import { CREATOR_TABS } from './creator-tabs';
import esq from './arte/esq.json';
import esqF from './arte/esq-f.json';
import dir from './arte/dir.json';
import dirF from './arte/dir-f.json';
import pe from './arte/pe.json';
import peF from './arte/pe-f.json';
import vitoria from './arte/vitoria.json';

const POSES: Record<string, Record<string, string>> = { pe, esq, dir };
/** Personagens inteiros (ADR-121): uma imagem só, sem roupa nem cabeça à parte. */
const WHOLE = new Set<string>(FIGURES.map((name) => name.replace(/-[mf]$/, '')));
const PREFIX: Record<string, string> = {
  eyes: 'olhos',
  brows: 'sobrancelha',
  mouth: 'boca',
  mark: 'marca',
  beard: 'barba',
  outfit: 'roupa',
  hat: 'chapeu',
  glasses: 'oculos',
  mask: 'mascara',
  ear: 'brinco',
  neck: 'colar',
  wrist: 'pulso',
};

describe('Catálogo e desenhos', () => {
  it('toda opção do Criador tem desenho nas três poses', () => {
    const missing = CREATOR_TABS.flatMap(({ slots }) => slots).flatMap(({ key, options }) =>
      Object.entries(POSES).flatMap(([pose, art]) =>
        options.flatMap(({ value }) => {
          const name =
            key === 'hair'
              ? `cabelo-${value}-base`
              : key === 'outfit' && WHOLE.has(value)
                ? `figura-${value}`
                : `${PREFIX[key] ?? ''}-${value}`;
          return key !== 'hair' && !PREFIX[key] ? [] : name in art ? [] : [`${pose}/${name}`];
        }),
      ),
    );
    // Lisas é o rosto sem nada por cima.
    expect(missing.filter((name) => !name.endsWith('marca-limpo'))).toEqual([]);
  });

  it('toda skin de festa inteira flutua, tem entrada e pedestal; sem o chapéu dela, não', () => {
    for (const value of FESTIVE_SKINS) {
      const look = { ...DEFAULT_LOOK, outfit: value, hat: value };
      expect(characterLayers(look, false)[0]?.name).toBe(`solto-${value}`);
      expect(pe).toHaveProperty(`solto-${value}`);
      expect(standOf(look)).toBe(value);
      expect(entrancePiece(value)).not.toBeNull();
      expect(standOf({ ...look, hat: null })).toBeNull();
    }
  });

  it('toda skin tem roupa e cabeça nas três poses, e toda lendária tem os estágios', () => {
    const names = [
      ...SKIN_OUTFITS.filter(({ value }) => !WHOLE.has(value)).map(({ value }) => `roupa-${value}`),
      ...SKIN_HATS.filter(({ value }) => !WHOLE.has(value)).map(({ value }) => `chapeu-${value}`),
    ];
    const missing = Object.entries(POSES).flatMap(([pose, art]) =>
      names.filter((name) => !(name in art)).map((name) => `${pose}/${name}`),
    );
    expect(missing).toEqual([]);
    for (const { value } of LEGENDS) {
      const look = { ...DEFAULT_LOOK, outfit: value, hat: value, stage: 'tres' as const };
      const layers = characterLayers(look, false, { night: true }).map(({ name }) => name);
      expect(layers.slice(0, 2)).toEqual([`fase3-${value}`, `solto-${value}`]);
      expect(layers).toContain(`fase2-${value}`);
      expect(layers.includes('noite-ceifador')).toBe(value === 'ceifador');
      expect(layers.filter((name) => /^(fase|solto|noite)/.test(name) && !(name in pe))).toEqual(
        [],
      );
    }
  });

  it('toda peça de corpo inteiro tem o modelo em 3D (ADR-104)', () => {
    const models = import.meta.glob('./modelos/*.bin', { query: '?url&no-inline' });
    const names = Object.keys(models).map((path) => path.slice('./modelos/'.length, -4));
    // O controle do sofá é um para cada lugar.
    expect(names.filter((name) => !name.startsWith('controle-')).sort()).toEqual(
      Object.keys(pe)
        .filter((name) => !name.startsWith('figura-'))
        .sort(),
    );
  });

  it('todo personagem inteiro tem imagem em toda pose, e modelo e ficha em 3D (ADR-121)', () => {
    const models = import.meta.glob('./alto/modelos/*', { query: '?url&no-inline' });
    const images = import.meta.glob('./arte/*/figura-*.webp', { query: '?url&no-inline' });
    const missing = FIGURES.flatMap((figure) => {
      const [name = '', body] = figure.split('-');
      const parts = body ? ['', ...FIGURE_PAINTS.map(([part]) => `.${part}`)] : [''];
      return [
        ...['pe', 'vitoria', 'rosto', 'esq', 'dir'].flatMap((pose) =>
          parts.map(
            (part) => `./arte/${pose}${body === 'f' ? '-f' : ''}/figura-${name}${part}.webp`,
          ),
        ),
        `./alto/modelos/${figure}.bin`,
        `./alto/modelos/${figure}.json`,
      ].filter((file) => !(file in images) && !(file in models));
    });
    expect(missing).toEqual([]);
    expect(Object.keys(models)).toHaveLength(FIGURES.length * 2 + 1);
  });

  it('na pose de vitória, tudo o que passa pelos braços tem desenho próprio', () => {
    const arms = /^(pele$|corpo$|(roupa|frente|luva|pulso|direita)-)/;
    const missing = Object.keys(pe).filter((name) => arms.test(name) && !(name in vitoria));
    expect(missing).toEqual([]);
  });

  it('o corpo feminino tem roupa, rosto e mãos próprios em toda pose (ADR-118)', () => {
    const own = /^(pele$|pescoco$|corpo$|(roupa|olhos|boca|sobrancelha)-)/;
    for (const [common, female] of [
      [pe, peF],
      [esq, esqF],
      [dir, dirF],
    ] as const) {
      expect(Object.keys(common).filter((name) => own.test(name) && !(name in female))).toEqual([]);
    }
  });
});
