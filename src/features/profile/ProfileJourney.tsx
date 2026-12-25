import { Link } from 'react-router';

import type { LibraryItem } from '../../domain/library/library';
import { currentTier, TIER_LABELS } from '../../domain/progress/achievements';
import { formatDuration, formatInstantDate, formatPartialDate } from '../../shared/format';
import { useAchievements } from '../progress/use-progress';
import { useMilestones } from '../stats/use-stats';

interface Mark {
  label: string;
  title: string;
  detail: string | null;
  to?: string;
}

/** Marcos da jornada, só com fatos registrados; sem o fato, o marco não aparece. */
export function ProfileJourney({ items }: { items: LibraryItem[] }) {
  const milestones = useMilestones();
  const achievements = useAchievements();
  const marks: Mark[] = [];
  const link = (item: LibraryItem) => `/biblioteca/jogo/${item.userGameId}`;
  const added = [...items].sort((a, b) => a.createdAt.localeCompare(b.createdAt));

  const first = milestones.data?.completion_counts.find((mark) => mark.number === 1);
  if (first) {
    marks.push({
      label: 'Primeiro jogo zerado',
      title: first.title,
      detail: first.date
        ? formatPartialDate({ date: first.date, precision: first.precision ?? 'DAY' })
        : null,
    });
  }
  const coop = milestones.data?.first_coop;
  if (coop) {
    marks.push({
      label: 'Primeira vitória em dupla',
      title: coop.title,
      detail: coop.date
        ? formatPartialDate({ date: coop.date, precision: coop.precision ?? 'DAY' })
        : null,
    });
  }
  const longest = [...items].sort((a, b) => b.playtimeSeconds - a.playtimeSeconds)[0];
  if (longest && longest.playtimeSeconds > 0) {
    marks.push({
      label: 'Onde passei mais tempo',
      title: longest.title,
      detail: formatDuration(longest.playtimeSeconds),
      to: link(longest),
    });
  }
  const replayed = [...items].sort((a, b) => b.completionCount - a.completionCount)[0];
  if (replayed && replayed.completionCount > 1) {
    marks.push({
      label: 'O que sempre volto a zerar',
      title: replayed.title,
      detail: `${String(replayed.completionCount)} conclusões`,
      to: link(replayed),
    });
  }
  const medal = (achievements.data ?? [])
    .flatMap((achievement) => {
      const tier = currentTier(achievement);
      return tier?.unlockedAt
        ? [{ name: achievement.name, tier: tier.tier, at: tier.unlockedAt }]
        : [];
    })
    .sort((a, b) => b.at.localeCompare(a.at))[0];
  if (medal) {
    marks.push({
      label: 'Última medalha',
      title: `${medal.name} ${TIER_LABELS[medal.tier]}`,
      detail: formatInstantDate(medal.at),
      to: '/medalhas',
    });
  }
  const newest = added.at(-1);
  if (newest) {
    marks.push({
      label: 'Último a entrar na estante',
      title: newest.title,
      detail: formatInstantDate(newest.createdAt),
      to: link(newest),
    });
  }
  if (marks.length === 0) {
    return null;
  }
  return (
    <section
      aria-labelledby="titulo-jornada-perfil"
      className="flex flex-col gap-5 rounded-2xl border border-border bg-surface p-5 sm:p-6"
    >
      <h2 id="titulo-jornada-perfil" className="font-display text-2xl">
        Minha jornada
      </h2>
      <ul className="grid gap-x-8 gap-y-5 sm:grid-cols-2">
        {marks.map((mark) => (
          <li key={mark.label} className="border-l-2 border-accent/70 pl-4">
            <p className="text-sm text-muted">{mark.label}</p>
            <p className="font-display text-lg leading-snug">
              {mark.to ? (
                <Link to={mark.to} className="hover:underline">
                  {mark.title}
                </Link>
              ) : (
                mark.title
              )}
            </p>
            {mark.detail && <p className="text-sm text-accent">{mark.detail}</p>}
          </li>
        ))}
      </ul>
    </section>
  );
}
