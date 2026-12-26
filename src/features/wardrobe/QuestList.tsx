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
