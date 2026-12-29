import { Link } from 'react-router';

import type { Companion } from '../../domain/companions/types';
import { CharacterFigure } from '../characters/CharacterFigure';
import { useMyLook } from './use-companions';

/** Abre o criador para o herói. */
export function HeroCharacterButton({ hero }: { hero: Pick<Companion, 'id' | 'name'> }) {
  return (
    <Link
      to={`/companheiros/${hero.id}/personagem`}
      className="inline-flex h-8 items-center rounded-md border border-border-strong bg-surface-raised px-3 text-sm font-medium hover:border-accent/60"
    >
      Personalizar {hero.name}
    </Link>
  );
}

/** O personagem do próprio jogador: um retrato pequeno que abre o criador. */
export function MyCharacterButton() {
  const look = useMyLook();
  return (
    <Link
      to="/personagem"
      className="group flex items-center gap-3 rounded-2xl border border-accent/40 bg-accent/10 pr-4 text-left hover:border-accent"
    >
      <span className="relative block size-16 overflow-hidden rounded-l-2xl">
        <CharacterFigure
          look={look}
          scale={0.5}
          pose="rosto"
          className="absolute -top-[6%] left-1/2 w-[128%] max-w-none -translate-x-1/2"
        />
      </span>
      <span className="flex flex-col">
        <span className="font-display">Meu personagem</span>
        <span className="text-sm text-accent group-hover:underline">Personalizar</span>
      </span>
    </Link>
  );
}
