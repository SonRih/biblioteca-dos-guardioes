import { knownGoals, type YearGift } from '../../domain/stats/gift';
import { cn } from '../../shared/cn';

const KINDS = [
  { kind: 'PLAY', title: 'O que você jogou' },
  { kind: 'LOG', title: 'O que você registrou aqui' },
] as const;

/** Por que o baú tem este tamanho: as oito metas do ano, com o que já foi feito (ADR-091). */
export function GiftGoals({ gift }: { gift: YearGift }) {
  const goals = knownGoals(gift);
  return (
    <div className="grid gap-x-8 gap-y-4 text-left sm:grid-cols-2">
      {KINDS.map(({ kind, title }) => (
        <section key={kind} aria-label={title}>
          <h2 className="mb-2 font-semibold">{title}</h2>
          <ul className="flex flex-col gap-2">
            {goals
              .filter((goal) => goal.kind === kind)
              .map((goal) => (
                <li key={goal.key} className="flex items-center gap-2.5 text-sm">
                  <span
                    className={cn(
                      'grid size-5 shrink-0 place-items-center rounded-full border',
                      goal.done ? 'border-gold bg-gold text-[#1a1408]' : 'border-white/35',
                    )}
                  >
                    {goal.done && (
                      <svg viewBox="0 0 16 16" aria-hidden="true" className="size-3.5">
                        <path
                          d="M3 8.5 6.5 12 13 4.5"
                          fill="none"
                          stroke="currentColor"
                          strokeWidth="2.4"
                          strokeLinecap="round"
                          strokeLinejoin="round"
                        />
                      </svg>
                    )}
                  </span>
                  <span className={cn(!goal.done && 'text-white/75')}>{goal.label}</span>
                  <span className="ml-auto shrink-0 tabular-nums text-white/75">
                    {goal.done ? (
                      <span className="sr-only">Meta cumprida</span>
                    ) : (
                      `${String(goal.value)} de ${String(goal.target)}`
                    )}
                  </span>
                </li>
              ))}
          </ul>
        </section>
      ))}
    </div>
  );
}
