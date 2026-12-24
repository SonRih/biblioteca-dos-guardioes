import { missingLabel, partnershipLevel } from '../../domain/companions/partnership';
import { cn } from '../../shared/cn';

/** Faixa de parceria com a barra até a próxima. */
export function PartnershipMeter({ games, compact = false }: { games: number; compact?: boolean }) {
  const level = partnershipLevel(games);
  const label = level.tier?.label ?? 'Sem nível ainda';
  return (
    <div className={cn('flex w-full flex-col items-center gap-1', !compact && 'sm:items-start')}>
      <p className={compact ? 'text-sm font-medium text-accent' : 'font-medium text-accent'}>
        {label}
      </p>
      {level.next && (
        <>
          <div
            role="progressbar"
            aria-label={`Parceria até ${level.next.label}`}
            aria-valuemin={0}
            aria-valuemax={level.next.min}
            aria-valuenow={level.games}
            className="h-1.5 w-full max-w-56 overflow-hidden rounded-full bg-surface-raised"
          >
            <div
              className="h-full rounded-full bg-accent"
              style={{ width: `${String(Math.round(level.progress * 100))}%` }}
            />
          </div>
          {!compact && (
            <p className="text-xs text-muted">
              {missingLabel(level.missing)} para {level.next.label}
            </p>
          )}
        </>
      )}
    </div>
  );
}
