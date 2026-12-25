import { DEFAULT_LOOK, PRESETS, type CharacterLook } from '../../domain/characters/look';
import { companionKey, type Companion } from '../../domain/companions/types';

type Hero = Pick<Companion, 'id' | 'name' | 'nickname'>;

/**
 * Modelo de cada herói sem personagem montado, na ordem do cadastro (o id é UUID v7: ordenar por id é
 * ordenar por data), repetindo o mínimo possível. Quem já tem um não muda quando entra gente nova.
 */
export function heroPreset(id: string, heroes: readonly Hero[]): string {
  const uses = PRESETS.map(() => 0);
  for (const hero of [...heroes].sort((a, b) => (a.id < b.id ? -1 : 1))) {
    const label = companionKey(`${hero.name} ${hero.nickname ?? ''}`);
    const named = PRESETS.findIndex((preset) => label.includes(preset.hint));
    const chosen = named >= 0 ? named : uses.indexOf(Math.min(...uses));
    uses[chosen] = (uses[chosen] ?? 0) + 1;
    if (hero.id === id) {
      return PRESETS[chosen]?.key ?? 'cavaleiro';
    }
  }
  return 'cavaleiro';
}

/** O personagem do herói: o que o dono montou ou o modelo dele. */
export function heroLook(
  hero: Pick<Companion, 'id' | 'look'>,
  heroes: readonly Hero[],
): CharacterLook {
  const key = heroPreset(hero.id, heroes);
  return hero.look ?? PRESETS.find((preset) => preset.key === key)?.look ?? DEFAULT_LOOK;
}
