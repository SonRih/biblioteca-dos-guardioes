import { describe, expect, it } from 'vitest';

import { CREATOR_TABS } from './creator-tabs';
import esq from './arte/esq.json';
import dir from './arte/dir.json';
import pe from './arte/pe.json';
import vitoria from './arte/vitoria.json';

const POSES: Record<string, Record<string, string>> = { pe, esq, dir };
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
          const name = key === 'hair' ? `cabelo-${value}-base` : `${PREFIX[key] ?? ''}-${value}`;
          return key !== 'hair' && !PREFIX[key] ? [] : name in art ? [] : [`${pose}/${name}`];
        }),
      ),
    );
    // Lisas é o rosto sem nada por cima.
    expect(missing.filter((name) => !name.endsWith('marca-limpo'))).toEqual([]);
  });

  it('na pose de vitória, tudo o que passa pelos braços tem desenho próprio', () => {
    const arms = /^(pele$|corpo$|(roupa|frente|luva|pulso|direita)-)/;
    const missing = Object.keys(pe).filter((name) => arms.test(name) && !(name in vitoria));
    expect(missing).toEqual([]);
  });
});
