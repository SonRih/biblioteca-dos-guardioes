import { describe, expect, it } from 'vitest';

import { searchVariants } from './search-variants';

describe('searchVariants', () => {
  it('começa sempre pelo que foi digitado', () => {
    expect(searchVariants('  Hades ')[0]).toBe('Hades');
    expect(searchVariants('Hades')).toEqual(['Hades']);
  });

  it('tira marcas registradas, acentos e pontuação', () => {
    expect(searchVariants('Pokémon™: Edição Vermelha!')).toContain('Pokemon Edicao Vermelha');
    expect(searchVariants('DOOM® Eternal')).toContain('DOOM Eternal');
  });

  it('acha "Spider-Man Miles Morales" a partir do título longo', () => {
    const variants = searchVariants("Marvel's Spider-Man: Miles Morales");
    expect(variants[0]).toBe("Marvel's Spider-Man: Miles Morales");
    expect(variants).toContain('Spider-Man Miles Morales');
    expect(variants.length).toBeLessThanOrEqual(4);
  });

  it('tenta o título principal sem o subtítulo por último', () => {
    const variants = searchVariants('The Witcher 3: Wild Hunt');
    expect(variants.at(-1)).toBe('The Witcher 3');
  });

  it('não repete variações iguais', () => {
    const variants = searchVariants('Minecraft');
    expect(new Set(variants.map((v) => v.toLowerCase())).size).toBe(variants.length);
  });
});
