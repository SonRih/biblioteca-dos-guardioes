import { Link } from 'react-router';

import { partnershipLevel } from '../../domain/companions/partnership';
import { companionLabel } from '../../domain/companions/types';
import { CompanionPortrait } from '../companions/CompanionAvatar';
import { useCompanions, useMyLook } from '../companions/use-companions';
import { CharacterFigure } from '../characters/CharacterFigure';
import { plural } from '../stats/format';

/** Quem mais zerou jogos com a pessoa; a história completa fica no Salão dos Heróis. */
export function ProfileCompanions() {
  const companions = useCompanions();
  const mine = useMyLook();
  const top = (companions.data ?? [])
    .filter((companion) => companion.gamesCount > 0)
    .sort((a, b) => Number(b.pinned) - Number(a.pinned) || b.gamesCount - a.gamesCount)
    .slice(0, 3);
  if (top.length === 0) {
    return null;
  }
  return (
    <section
      aria-labelledby="titulo-companheiros-perfil"
      className="flex flex-col gap-4 rounded-2xl border border-border bg-surface p-5 sm:p-6"
    >
      <div className="flex flex-wrap items-baseline justify-between gap-3">
        <h2 id="titulo-companheiros-perfil" className="font-display text-2xl">
          Quem joga comigo
        </h2>
        <Link to="/companheiros" className="text-sm text-accent hover:underline tap">
          Ir ao Salão dos Heróis
        </Link>
      </div>
      <ul className="grid grid-cols-2 gap-4 sm:grid-cols-4">
        <li className="flex flex-col items-center gap-1 text-center">
          <div className="relative aspect-[4/5] w-full max-w-40">
            <span
              aria-hidden="true"
              className="absolute inset-x-[4%] top-[14%] aspect-square rounded-full bg-accent opacity-45 blur-2xl"
            />
            <CharacterFigure look={mine} className="relative size-full" />
          </div>
          <span className="mt-1 font-display leading-tight">Eu</span>
          <Link to="/companheiros" className="text-sm text-accent hover:underline">
            Personalizar
          </Link>
        </li>
        {top.map((companion) => (
          <li key={companion.id} className="group flex flex-col items-center gap-1 text-center">
            <CompanionPortrait companion={companion} className="max-w-40" />
            <Link
              to={`/companheiros/${companion.id}`}
              className="mt-1 font-display leading-tight hover:underline"
            >
              {companionLabel(companion)}
            </Link>
            <span className="text-sm text-accent">
              {partnershipLevel(companion.gamesCount).tier?.label}
            </span>
            <span className="text-xs text-muted">
              {plural(companion.gamesCount, 'jogo zerado juntos', 'jogos zerados juntos')}
            </span>
          </li>
        ))}
      </ul>
    </section>
  );
}
