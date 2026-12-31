import {
  GEAR_LABELS,
  GEAR_LEVELS,
  gearsOf,
  PET_STAGES,
  PET_TOP,
  petKind,
  petStage,
  RIDE_LEVEL,
  type PetName,
} from '../../domain/characters/pets';
import type { Growth } from '../../domain/wardrobe/wardrobe';
import { cn } from '../../shared/cn';
import { petPhoto } from './photos';

/** O que cada fase abre, em poucas palavras. */
function opens(name: PetName, stage: number): string {
  const { from } = PET_STAGES[stage] ?? PET_STAGES[0];
  const gears = gearsOf(name).filter((gear) => GEAR_LEVELS[gear] === from);
  const news = gears.map((gear) => GEAR_LABELS[gear]);
  if (petKind(name).mount && from === RIDE_LEVEL) news.push('montaria');
  return news.join(' e ');
}

/** O nível do mascote e quanto falta para o próximo (ADR-123). */
export function PetLevel({ growth, className }: { growth: Growth; className?: string }) {
  const { level, xp, from, to } = growth;
  const done = to === null ? 1 : (xp - from) / (to - from);
  return (
    <div className={cn('flex flex-col gap-1.5', className)}>
      <p className="flex flex-wrap items-baseline justify-between gap-x-3 text-sm">
        <span>
          <span className="font-display text-lg">Nível {level}</span>
          <span className="text-muted"> de {PET_TOP}</span>
          <span className="ml-2">{petStage(level).label}</span>
        </span>
        <span className="text-muted">
          {to === null ? 'Cresceu tudo' : `${String(to - xp)} XP para o ${String(level + 1)}`}
        </span>
      </p>
      <div
        role="progressbar"
        aria-label={`Caminho até o nível ${String(level + 1)}`}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={Math.round(done * 100)}
        className="h-2 overflow-hidden rounded-full bg-white/10"
      >
        <div
          className={cn('h-full rounded-full', to === null ? 'bg-gold' : 'bg-accent')}
          style={{ width: `${String(Math.min(100, done * 100))}%` }}
        />
      </div>
    </div>
  );
}

/** Do filhote ao adulto, lado a lado. Com `onPick`, tocar numa fase mostra o mascote nela. */
export function PetStages({
  name,
  level,
  picked = null,
  onPick,
}: {
  name: PetName;
  /** O nível de agora; nulo para quem ainda não o tem. */
  level: number | null;
  picked?: number | null;
  onPick?: (stage: number) => void;
}) {
  const reached = PET_STAGES.findLastIndex(({ from }) => (level ?? 0) >= from);
  return (
    <ol className="grid grid-cols-4 gap-1.5 sm:gap-2">
      {PET_STAGES.map(({ from, label }, stage) => {
        const photo = petPhoto(name, stage);
        const body = (
          <>
            {photo && (
              <img
                src={photo}
                alt=""
                loading="lazy"
                decoding="async"
                draggable={false}
                className={cn(
                  'aspect-square w-full object-contain',
                  stage > reached && 'opacity-60 saturate-50',
                )}
              />
            )}
            <span className="block text-sm leading-tight font-medium">{label}</span>
            <span className="block text-xs leading-tight text-muted">Nível {from}</span>
            <span className="mt-0.5 block min-h-[2lh] text-xs leading-tight">
              {opens(name, stage)}
            </span>
          </>
        );
        const frame = cn(
          'block h-full w-full rounded-lg border p-1.5 text-center',
          stage === (picked ?? reached) ? 'border-accent/70 bg-accent/10' : 'border-white/10',
        );
        return (
          <li key={label}>
            {onPick ? (
              <button
                type="button"
                aria-pressed={stage === picked}
                aria-label={`Ver no nível ${String(from)}: ${label}`}
                className={cn(frame, 'hover:border-white/50')}
                onClick={() => {
                  onPick(stage);
                }}
              >
                {body}
              </button>
            ) : (
              <div className={frame}>{body}</div>
            )}
          </li>
        );
      })}
    </ol>
  );
}
