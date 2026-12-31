import type { Rarity } from '../../domain/wardrobe/wardrobe';

/** A cara de cada raridade: a cor da moldura e a luz atrás da peça. Do incomum ao lendário, a luz cresce. */
export const RARITY_FRAMES: Record<Rarity, { border: string; light: string }> = {
  UNCOMMON: { border: 'border-emerald-300/35', light: 'rgb(74 222 128 / 0.16)' },
  RARE: { border: 'border-[#7fb2ff]/45', light: 'rgb(96 156 255 / 0.24)' },
  EPIC: { border: 'border-violet-300/55', light: 'rgb(167 110 255 / 0.32)' },
  LEGENDARY: { border: 'border-gold/70', light: 'rgb(244 190 80 / 0.38)' },
  UNIQUE: { border: 'border-[#9fdcff]/70', light: 'rgb(130 210 255 / 0.34)' },
  SPECIAL: { border: 'border-rose-300/60', light: 'rgb(255 130 150 / 0.3)' },
};
/** A luz da raridade, atrás do que está em destaque. */
export const rarityLight = (rarity: Rarity) =>
  `radial-gradient(closest-side, ${RARITY_FRAMES[rarity].light}, transparent)`;
