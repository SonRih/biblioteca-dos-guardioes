import type { ReactNode } from 'react';

import type { CharacterLook } from '../../domain/characters/look';
import type { Rarity } from '../../domain/wardrobe/wardrobe';
import { cn } from '../../shared/cn';
import { RarityLabel } from '../wardrobe/Rarity';
import { CharacterFigure } from './CharacterFigure';
import { piecePhoto } from './photos';

export const GRID =
  'grid grid-cols-[repeat(auto-fill,minmax(5.5rem,1fr))] gap-2 sm:grid-cols-[repeat(auto-fill,minmax(6.5rem,1fr))] sm:gap-2.5';

/** O quadro de uma opção: a imagem em cima e o nome embaixo. */
function Tile({
  label,
  selected,
  tall,
  note,
  onSelect,
  children,
}: {
  label: string;
  selected: boolean;
  tall: boolean;
  note?: ReactNode;
  onSelect: () => void;
  children: ReactNode;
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
          tall ? 'aspect-[4/5]' : 'aspect-square',
        )}
      >
        {children}
      </span>
      <span className="flex grow flex-col justify-center px-1.5 py-2">
        {label}
        {note}
      </span>
    </button>
  );
}

const Note = ({ rarity, locked }: { rarity: Rarity | null; locked: boolean }) => (
  <>
    <RarityLabel rarity={rarity} className="text-xs" />
    {locked && <span className="text-xs text-muted">Falta ganhar</span>}
  </>
);

/** Uma peça sozinha, na foto que veio com o app; `file` nulo é o lugar vazio. */
export function PieceChoice({
  file,
  label,
  selected,
  tall = false,
  locked = false,
  rarity = null,
  onSelect,
}: {
  file: string | null;
  label: string;
  selected: boolean;
  tall?: boolean;
  /** Ainda não foi ganha: dá para experimentar, não para salvar. */
  locked?: boolean;
  rarity?: Rarity | null;
  onSelect: () => void;
}) {
  const photo = file && piecePhoto(file);
  return (
    <Tile
      label={label}
      selected={selected}
      tall={tall}
      onSelect={onSelect}
      note={<Note rarity={rarity} locked={locked} />}
    >
      {photo ? (
        <img
          src={photo}
          alt=""
          loading="lazy"
          decoding="async"
          draggable={false}
          className="absolute inset-0 size-full object-contain"
        />
      ) : (
        <Empty />
      )}
    </Tile>
  );
}

/** O sinal de "nada aqui". */
const Empty = () => (
  <svg
    viewBox="0 0 24 24"
    aria-hidden="true"
    className="absolute inset-0 m-auto size-8 opacity-35"
    fill="none"
    stroke="currentColor"
    strokeWidth="1.5"
  >
    <circle cx="12" cy="12" r="8" />
    <path d="m6.5 17.5 11-11" />
  </svg>
);

/** Uma aparência inteira: modelo pronto, visual guardado, skin ou efeito. */
export function Choice({
  look,
  label,
  selected,
  locked = false,
  effects = false,
  rarity = null,
  onSelect,
}: {
  look: CharacterLook;
  label: string;
  selected: boolean;
  /** Skin que ainda não foi ganha: dá para experimentar, não para salvar. */
  locked?: boolean;
  /** Miniatura com o efeito em volta. */
  effects?: boolean;
  rarity?: Rarity | null;
  onSelect: () => void;
}) {
  return (
    <Tile
      label={label}
      selected={selected}
      tall
      onSelect={onSelect}
      note={<Note rarity={rarity} locked={locked} />}
    >
      <CharacterFigure
        look={look}
        scale={0.5}
        effects={effects}
        className="absolute top-[-6%] left-1/2 w-[116%] max-w-none -translate-x-1/2"
      />
    </Tile>
  );
}
