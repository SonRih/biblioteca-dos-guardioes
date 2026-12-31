import { RARITIES, type Rarity } from '../../domain/wardrobe/wardrobe';
import { cn } from '../../shared/cn';

const COLORS: Record<Rarity, string> = {
  UNCOMMON: 'text-emerald-300',
  RARE: 'text-[#7fb2ff]',
  EPIC: 'text-violet-300',
  LEGENDARY: 'text-gold',
  UNIQUE: 'text-[#a9e0ff]',
  SPECIAL: 'text-rose-300',
};

/** Selo de raridade de uma skin (ADR-096). O que é livre não leva selo. */
export function RarityLabel({
  rarity,
  large = false,
  className,
}: {
  rarity: Rarity | null;
  large?: boolean;
  className?: string;
}) {
  if (!rarity) return null;
  return (
    <span
      className={cn(
        'block font-sans font-semibold',
        large ? 'text-xl' : 'text-sm',
        COLORS[rarity],
        className,
      )}
    >
      {RARITIES[rarity]}
    </span>
  );
}
