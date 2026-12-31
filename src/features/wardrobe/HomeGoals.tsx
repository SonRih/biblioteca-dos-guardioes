import { Link } from 'react-router';

import { skinModel } from '../../domain/wardrobe/models';
import { displayLook, nearestGoals } from '../../domain/wardrobe/wardrobe';
import { cn } from '../../shared/cn';
import { CharacterFigure } from '../characters/CharacterFigure';
import { petPhoto } from '../characters/photos';
import { useMyLook } from '../companions/use-companions';
import { useWardrobe } from '../progress/use-progress';
import { Bar } from './QuestList';
import { petIn, withPiece } from './wear';

/** O que está mais perto de ser ganho no Guarda-roupa, no corpo da própria pessoa (ADR-101). */
export function HomeGoals() {
  const look = useMyLook();
  const wardrobe = useWardrobe().data;
  const goals = wardrobe ? nearestGoals(wardrobe, 3) : [];
  if (goals.length === 0) {
    return null;
  }
  return (
    <section aria-labelledby="titulo-skins" className="flex flex-col gap-4">
      <div className="flex items-baseline justify-between gap-3">
        <h2 id="titulo-skins" className="font-display text-xl">
          Para conquistar
        </h2>
        <Link to="/guarda-roupa" className="text-sm text-accent hover:underline tap">
          Ver Guarda-roupa
        </Link>
      </div>
      <ul className="grid gap-4 md:grid-cols-3">
        {goals.map((goal) => {
          const pet = petIn(goal.assetRef ?? '');
          const photo = pet && petPhoto(pet);
          const worn = goal.skin
            ? skinModel(goal.skin)
            : withPiece(displayLook(look), goal.assetRef ?? '', true);
          return (
            <li key={goal.id}>
              <Link
                to={`/guarda-roupa#${goal.id}`}
                className={cn(
                  'flex h-full items-center gap-4 overflow-hidden rounded-2xl border bg-[radial-gradient(circle_at_18%_50%,rgb(240_166_58/0.24),transparent_55%)] p-3 pr-5 transition-colors hover:border-accent',
                  goal.ready ? 'border-emerald-400/70' : 'border-border',
                )}
              >
                {photo ? (
                  <img
                    src={photo}
                    alt=""
                    loading="lazy"
                    decoding="async"
                    className="w-28 shrink-0 xl:w-32"
                  />
                ) : (
                  worn && <CharacterFigure look={worn} className="w-28 shrink-0 xl:w-32" />
                )}
                <span className="flex min-w-0 flex-1 flex-col gap-2 text-sm">
                  <span className="font-display text-lg leading-tight">{goal.name}</span>
                  {goal.step ? (
                    <>
                      <span>{goal.step.label}</span>
                      <Bar
                        value={goal.step.value}
                        target={goal.step.target}
                        label={goal.step.label}
                      />
                      <span className="tabular-nums text-muted">
                        {Math.min(goal.step.value, goal.step.target)} de {goal.step.target}
                      </span>
                    </>
                  ) : (
                    <span className="text-emerald-300">Missões cumpridas. É só resgatar.</span>
                  )}
                </span>
              </Link>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
