import { questLabel, questTitle, type Quest } from '../../domain/wardrobe/wardrobe';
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

/** As missões que deram uma recompensa já resgatada (ADR-112): meta, resultado e dia. */
export function QuestHistory({ quests }: { quests: Quest[] }) {
  return (
    <ul className="flex flex-col divide-y divide-border">
      {quests.map((quest) => (
        <li key={quest.key} className="flex items-start justify-between gap-4 py-3">
          <div>
            {questTitle(quest) && <p className="font-display text-base">{questTitle(quest)}</p>}
            <p>{questLabel(quest)}</p>
            {quest.reached_on && (
              <p className="text-sm text-muted">
                Alcançada em {DAY.format(new Date(`${quest.reached_on}T00:00:00Z`))}
              </p>
            )}
          </div>
          <p className="shrink-0 text-right">
            <span className="block font-display text-lg text-emerald-300 tabular-nums">
              {quest.value} de {quest.target}
            </span>
            <span className="text-sm text-emerald-300">Concluída</span>
          </p>
        </li>
      ))}
    </ul>
  );
}

export function QuestList({ quests }: { quests: Quest[] }) {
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
            </span>
            <span
              className={cn(
                'shrink-0 tabular-nums',
                quest.done ? 'text-emerald-300' : 'text-muted',
              )}
            >
              {quest.done
                ? 'Feito'
                : `${String(Math.min(quest.value, quest.target))} de ${String(quest.target)}`}
            </span>
          </span>
          <Bar value={quest.value} target={quest.target} label={questLabel(quest)} />
        </li>
      ))}
    </ul>
  );
}
