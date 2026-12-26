import { POSE_RANK } from '../../domain/companions/display';
import { partnershipRank } from '../../domain/companions/partnership';
import type { Companion } from '../../domain/companions/types';
import type { HeroDisplay } from '../../domain/ports/companions-port';
import { cn } from '../../shared/cn';
import { FormError } from '../../shared/ui/FormError';
import { CharacterFigure } from '../characters/CharacterFigure';
import { heroLook } from './figures';
import {
  companionErrorMessage,
  useCompanionActions,
  useCompanions,
  useHeroTitles,
} from './use-companions';

const option = (on: boolean) =>
  cn(
    'flex rounded-xl border bg-surface p-3 text-left text-sm transition-colors enabled:hover:border-accent/70 disabled:cursor-not-allowed',
    on ? 'border-accent' : 'border-border',
  );

/**
 * A vitrine do herói (ADR-099): a pose no pedestal e o título embaixo do nome. Os títulos vêm do que os
 * dois zeraram juntos. Se o servidor ainda não os conhece, a página segue sem eles.
 */
export function HeroShowcase({ companion }: { companion: Companion }) {
  const titles = useHeroTitles(companion.id).data;
  const heroes = useCompanions().data ?? [];
  const { setDisplay } = useCompanionActions();
  if (!titles) return null;
  const choose = (change: Partial<HeroDisplay>) => {
    setDisplay.mutate({ companionId: companion.id, display: { ...companion, ...change } });
  };
  const look = heroLook(companion, heroes);
  const canPose = partnershipRank(companion.gamesCount) >= POSE_RANK;
  return (
    <section aria-labelledby="titulo-vitrine" className="flex flex-col gap-4">
      <div>
        <h2 id="titulo-vitrine" className="font-display text-xl">
          Pose e título
        </h2>
        <p className="text-sm text-muted">Como {companion.name} aparece no Salão.</p>
      </div>
      <FormError message={setDisplay.isError ? companionErrorMessage(setDisplay.error) : null} />
      <div className="grid gap-4 lg:grid-cols-[minmax(0,20rem)_minmax(0,1fr)]">
        <div role="group" aria-label="Pose" className="grid grid-cols-2 content-start gap-3">
          {(
            [
              [null, 'De pé', true],
              ['vitoria', 'Comemorando', canPose],
            ] as const
          ).map(([pose, label, open]) => (
            <button
              key={label}
              type="button"
              aria-pressed={companion.pose === pose}
              disabled={!open || setDisplay.isPending}
              className={cn(option(companion.pose === pose), 'flex-col items-center gap-2')}
              onClick={() => {
                choose({ pose });
              }}
            >
              <CharacterFigure
                look={look}
                pose={pose ?? 'pe'}
                scale={0.5}
                className={cn('w-full max-w-36', !open && 'opacity-40 grayscale')}
              />
              <span className="font-medium">{label}</span>
              {!open && <span className="text-center text-muted">Com 8 jogos juntos</span>}
            </button>
          ))}
        </div>
        <ul aria-label="Títulos" className="grid content-start gap-3 sm:grid-cols-2">
          {titles.map((title) => {
            const on = companion.titleKey === title.key;
            return (
              <li key={title.key} className="grid">
                <button
                  type="button"
                  aria-pressed={on}
                  disabled={!title.done || setDisplay.isPending}
                  className={cn(option(on), 'flex-col gap-0.5')}
                  onClick={() => {
                    choose({ titleKey: on ? null : title.key });
                  }}
                >
                  <span className={cn('font-medium', title.done ? 'text-gold' : 'text-muted')}>
                    {title.name}
                  </span>
                  <span className="text-muted">{title.how}</span>
                  <span className={on ? 'text-accent' : 'text-muted'}>
                    {on
                      ? 'Em exibição'
                      : title.done
                        ? 'Conquistado: toque para exibir'
                        : `${String(title.value)} de ${String(title.target)} ${title.unit}`}
                  </span>
                </button>
              </li>
            );
          })}
        </ul>
      </div>
    </section>
  );
}
