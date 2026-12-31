import { questLabel, questTitle, type Quest } from '../../domain/wardrobe/quests';
import { cn } from '../../shared/cn';

export function Bar({ value, target, label }: { value: number; target: number; label: string }) {
  return (
    <div
      role="progressbar"
      aria-label={label}
      aria-valuemin={0}
      aria-valuemax={target}
      aria-valuenow={Math.min(value, target)}
      className="h-1.5 overflow-hidden rounded-full bg-white/10"
    >
      <div
        className={cn('h-full rounded-full', value >= target ? 'bg-emerald-400' : 'bg-accent')}
        style={{ width: `${String(Math.min(100, (value / target) * 100))}%` }}
      />
    </div>
  );
}

const DAY = new Intl.DateTimeFormat('pt-BR', { dateStyle: 'long', timeZone: 'UTC' });

/** "2 de 5" ou "Feito". */
export function QuestCount({ quest, className }: { quest: Quest; className?: string }) {
  return (
    <span
      className={cn(
        'shrink-0 tabular-nums',
        quest.done ? 'text-emerald-300' : 'text-muted',
        className,
      )}
    >
      {quest.done
        ? 'Feito'
        : `${String(Math.min(quest.value, quest.target))} de ${String(quest.target)}`}
    </span>
  );
}

/** As missões de uma recompensa: o que falta ou, nas já ganhas, o que a deu e quando (ADR-112). */
export function QuestList({
  quests,
  dated = false,
}: {
  quests: readonly Quest[];
  /** Mostra o dia em que cada etapa foi cumprida. */
  dated?: boolean;
}) {
  return (
    <ul className="flex flex-col gap-3">
      {quests.map((quest) => (
        <li key={quest.key} className="flex flex-col gap-1.5 text-sm">
          <span className="flex items-baseline justify-between gap-3">
            <span>
              {questTitle(quest) && (
                <span className="block font-display text-base">{questTitle(quest)}</span>
              )}
              {questLabel(quest)}
              {dated && quest.reached_on && (
                <span className="block text-muted">
                  Em {DAY.format(new Date(`${quest.reached_on}T00:00:00Z`))}
                </span>
              )}
            </span>
            <QuestCount quest={quest} />
          </span>
          <Bar value={quest.value} target={quest.target} label={questLabel(quest)} />
        </li>
      ))}
    </ul>
  );
}

/** As etapas de uma missão que ainda não começou: só o que ela pede. */
export function QuestSteps({ quests }: { quests: readonly Quest[] }) {
  return (
    <ul className="flex flex-col gap-1.5 text-sm">
      {quests.map((quest) => (
        <li key={quest.key} className="flex items-baseline gap-2.5">
          <span
            aria-hidden="true"
            className="size-1.5 shrink-0 -translate-y-px rounded-full bg-accent"
          />
          {questLabel(quest)}
        </li>
      ))}
    </ul>
  );
}
