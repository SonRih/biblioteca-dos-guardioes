import { bestShowcaseMedals, type ShowcaseMedal } from '../../domain/progress/rewards';
import { TIER_LABELS } from '../../domain/progress/achievements';
import { formatInstantDate } from '../../shared/format';
import { TrophyBadge } from '../progress/TrophyBadge';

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
      {/* Insígnias (23/12): o troféu e o que ele representa, sem cartão largo. */}
      <ul className="flex flex-wrap gap-x-4 gap-y-6">
        {bestShowcaseMedals(medals).map((medal) => (
          <li
            key={medal.unlockId}
            title={`${medal.description} · desde ${formatInstantDate(medal.unlockedAt)}`}
            className="group flex w-32 flex-col items-center gap-2 text-center"
          >
            <span className="transition-transform duration-200 motion-safe:group-hover:-translate-y-1 motion-safe:group-hover:scale-105">
              <TrophyBadge icon={medal.icon} tier={medal.tier} />
            </span>
            <span className="font-display text-sm leading-tight">
              {`${medal.name} ${TIER_LABELS[medal.tier]}`}
            </span>
            <span className="line-clamp-2 text-xs text-muted">{medal.description}</span>
          </li>
        ))}
      </ul>
    </section>
  );
}
