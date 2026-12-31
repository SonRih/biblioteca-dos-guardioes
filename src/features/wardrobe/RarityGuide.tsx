import { skinModel } from '../../domain/wardrobe/models';
import type { Rarity, SkinPiece } from '../../domain/wardrobe/wardrobe';
import { cn } from '../../shared/cn';
import { CharacterFigure } from '../characters/CharacterFigure';
import { RarityLabel } from './Rarity';
import { RARITY_FRAMES, rarityLight } from './rarity-frames';

/** O que cada raridade traz, com alguém que mostra. Cada linha soma ao que a anterior já tem. */
const STEPS: readonly { rarity: Rarity; piece: SkinPiece; has: readonly string[] }[] = [
  { rarity: 'UNCOMMON', piece: 'arcade', has: ['Visual completo'] },
  {
    rarity: 'RARE',
    piece: 'capita',
    has: ['Visual completo', 'Luz da cor dela', 'Chega num facho de luz'],
  },
  {
    rarity: 'EPIC',
    piece: 'navegador',
    has: ['Tudo da rara', 'Efeito próprio em volta', 'Cai do céu e racha o chão'],
  },
  {
    rarity: 'LEGENDARY',
    piece: 'corsario',
    has: ['Tudo da épica', 'Uma cena só dela em volta', 'Chega do escuro, com entrada de cinema'],
  },
];

/** O que muda de uma raridade para a outra (ADR-124), fechado até alguém querer saber. */
export function RarityGuide() {
  return (
    <details className="group rounded-2xl border border-border bg-surface">
      <summary className="flex cursor-pointer list-none items-center justify-between gap-4 rounded-2xl px-5 py-4 font-display text-lg [&::-webkit-details-marker]:hidden">
        O que muda em cada raridade
        <svg
          viewBox="0 0 16 16"
          aria-hidden="true"
          className="size-4 shrink-0 fill-none stroke-current stroke-2 transition-transform group-open:rotate-180"
        >
          <path d="m3 6 5 5 5-5" />
        </svg>
      </summary>
      <div className="flex flex-col gap-5 px-5 pb-5">
        <ol className="grid grid-cols-2 gap-4 lg:grid-cols-4">
          {STEPS.map(({ rarity, piece, has }) => (
            <li
              key={rarity}
              className={cn(
                'flex flex-col items-center gap-3 overflow-hidden rounded-2xl border p-4 text-center',
                RARITY_FRAMES[rarity].border,
              )}
            >
              <span
                aria-hidden="true"
                className="grid w-full place-items-center py-3"
                style={{ backgroundImage: rarityLight(rarity) }}
              >
                <CharacterFigure look={skinModel(piece)} className="h-40 w-auto sm:h-56" />
              </span>
              <RarityLabel rarity={rarity} large />
              <ul className="flex flex-col gap-1 text-sm text-muted">
                {has.map((item) => (
                  <li key={item}>{item}</li>
                ))}
              </ul>
            </li>
          ))}
        </ol>
        <p className="text-sm text-muted">
          Edição única tem tudo da lendária e só aparece na festa dela: depois não volta. Especial é
          o que faz parte da história do app.
        </p>
      </div>
    </details>
  );
}
