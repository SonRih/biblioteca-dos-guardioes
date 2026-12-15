import { bestShowcaseMedals, type ShowcaseMedal } from '../../domain/progress/rewards';
import { TIER_LABELS } from '../../domain/progress/achievements';
import { formatInstantDate } from '../../shared/format';
import { MedalIcon } from '../progress/MedalIcon';

/**
 * Vitrine no perfil público (Fase 8C, ADR-054): as medalhas que a RLS libera
 * pela seção Medalhas (`achievements_visibility`). Nada visível, nada aparece.
 */
export function PublicShowcaseSection({ medals }: { medals: ShowcaseMedal[] }) {
  if (medals.length === 0) {
    return null;
  }
  return (
    <section aria-labelledby="titulo-vitrine" className="flex flex-col gap-4">
      <h2 id="titulo-vitrine" className="font-display text-2xl">
        Vitrine
      </h2>
      <ul className="grid gap-3 sm:grid-cols-2">
        {bestShowcaseMedals(medals).map((medal) => (
          <li
            key={medal.unlockId}
            className="flex items-center gap-3 rounded-xl border border-border bg-surface p-3"
          >
            <MedalIcon icon={medal.icon} tier={medal.tier} />
            <div className="flex flex-col">
              <span className="font-display text-lg">
                {medal.name} {TIER_LABELS[medal.tier]}
              </span>
              <span className="text-sm">{medal.description}</span>
              <span className="text-xs text-muted">
                Desde {formatInstantDate(medal.unlockedAt)}
              </span>
            </div>
          </li>
        ))}
      </ul>
    </section>
  );
}
