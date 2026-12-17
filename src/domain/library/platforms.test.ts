import { describe, expect, it } from 'vitest';

import {
  familyIndex,
  familyUnknownLabel,
  groupPlatforms,
  matchesPlatformFilter,
  otherPlatform,
  platformFilterOptions,
} from './platforms';
import type { Platform } from './types';

function platform(id: string, slug: string, name: string, extra: Partial<Platform> = {}): Platform {
  return { id, slug, name, parentId: null, kind: 'OTHER', custom: false, ...extra };
}

const PLATFORMS: Platform[] = [
  platform('p-steam', 'steam', 'Steam', { kind: 'PC_STORE' }),
  platform('p-epic', 'epic', 'Epic Games Store', { kind: 'PC_STORE' }),
  platform('p-ps', 'playstation', 'PlayStation', { kind: 'CONSOLE' }),
  platform('p-ps2', 'ps2', 'PS2', { kind: 'CONSOLE', parentId: 'p-ps' }),
  platform('p-ps5', 'ps5', 'PS5', { kind: 'CONSOLE', parentId: 'p-ps' }),
  platform('p-other', 'other', 'Outra'),
];

const MEGA: Platform = {
  id: 'p-mega',
  slug: 'custom-mega',
  name: 'Mega Drive',
  parentId: null,
  kind: 'OTHER',
  custom: true,
};

describe('plataformas: grupos', () => {
  it('põe as lojas no PC, os consoles na família e as do usuário à parte', () => {
    const groups = groupPlatforms([...PLATFORMS, MEGA]);
    expect(groups.map((group) => group.key)).toEqual(['pc', 'playstation', 'custom']);
    expect(groups[0]?.options.map((option) => option.name)).toEqual(['Epic Games Store', 'Steam']);
    expect(groups[1]?.options.map((option) => option.name)).toEqual(['PS2', 'PS5']);
    expect(groups[2]?.options).toEqual([MEGA]);
    expect(otherPlatform(PLATFORMS)?.name).toBe('Outra');
  });

  it('nomeia a escolha só da família', () => {
    const family = PLATFORMS.find((platform) => platform.slug === 'playstation');
    expect(family && familyUnknownLabel(family)).toBe('PlayStation (não sei qual)');
  });
});

describe('plataformas: filtro por família', () => {
  const families = familyIndex(PLATFORMS);

  it('o filtro PlayStation inclui um jogo no PS2', () => {
    expect(matchesPlatformFilter(['p-ps2'], 'p-ps', families)).toBe(true);
    expect(matchesPlatformFilter(['p-ps2'], 'p-ps2', families)).toBe(true);
    expect(matchesPlatformFilter(['p-ps2'], 'p-ps5', families)).toBe(false);
    expect(matchesPlatformFilter(['p-steam'], 'p-ps', families)).toBe(false);
  });

  it('lista as famílias e só os consoles em uso', () => {
    const options = platformFilterOptions(PLATFORMS, new Set(['p-ps2']));
    const ps = options.filter((option) => option.id.startsWith('p-ps'));
    expect(ps).toEqual([
      { id: 'p-ps', label: 'PlayStation', indent: false },
      { id: 'p-ps2', label: 'PS2', indent: true },
    ]);
  });
});
