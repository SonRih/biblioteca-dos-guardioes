import type { CharacterLook } from '../../domain/characters/look';
import type { Rarity } from '../../domain/wardrobe/wardrobe';
import { cn } from '../../shared/cn';
import { RarityLabel } from '../wardrobe/Rarity';
import { CharacterFigure } from './CharacterFigure';
import type { Zoom } from './creator-tabs';

const ZOOMS: Record<Zoom, string> = {
  corpo: 'top-[-2%] w-[108%]',
  cabeca: 'top-[-14%] w-[132%]',
  rosto: 'top-[-52%] w-[196%]',
  peito: 'top-[-104%] w-[190%]',
  mascote: 'top-[-50%] left-[-16%] w-[200%]',
  punho: 'top-[-150%] left-[96%] w-[230%]',
};

/** Uma opção no corpo da própria pessoa. */
export function Choice({
  look,
  label,
  selected,
  zoom,
  locked = false,
  effects = false,
  rarity = null,
  onSelect,
}: {
  look: CharacterLook;
  label: string;
  selected: boolean;
  zoom: Zoom;
  /** Skin que ainda não foi ganha: dá para experimentar, não para salvar. */
  locked?: boolean;
  /** Miniatura com o efeito em volta. */
  effects?: boolean;
  rarity?: Rarity | null;
  onSelect: () => void;
}) {
  return (
    <button
      type="button"
      aria-pressed={selected}
      onClick={onSelect}
      className={cn(
        'flex flex-col overflow-hidden rounded-xl border text-center text-sm leading-tight transition-colors',
        selected
          ? 'border-accent bg-accent/15 text-accent'
          : 'border-white/10 bg-white/[0.04] hover:border-white/40',
      )}
    >
      <span
        className={cn(
          'relative block w-full overflow-hidden bg-[radial-gradient(circle_at_50%_40%,rgb(255_255_255/0.09),transparent_70%)]',
          zoom === 'corpo' ? 'aspect-[4/5]' : 'aspect-square',
        )}
      >
        <CharacterFigure
          look={look}
          scale={0.5}
          effects={effects}
          className={cn('absolute left-1/2 max-w-none -translate-x-1/2', ZOOMS[zoom])}
        />
      </span>
      <span className="flex grow flex-col justify-center px-1.5 py-2">
        {label}
        <RarityLabel rarity={rarity} className="text-xs" />
        {locked && <span className="text-xs text-muted">Falta ganhar</span>}
      </span>
    </button>
  );
}

export const GRID =
  'grid grid-cols-[repeat(auto-fill,minmax(5.5rem,1fr))] gap-2 sm:grid-cols-[repeat(auto-fill,minmax(6.5rem,1fr))] sm:gap-2.5';
