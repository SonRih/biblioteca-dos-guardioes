import {
  currentTier,
  describeTier,
  earlierTiers,
  nextTier,
  sortAchievements,
  TIER_LABELS,
  tierProgress,
  ACHIEVEMENT_TIERS,
  type Achievement,
} from '../../domain/progress/achievements';
import trofeu from '../../shared/arte/trofeu.webp';
import { cn } from '../../shared/cn';
import { formatInstantDate } from '../../shared/format';
import { Button } from '../../shared/ui/Button';
import { EmptyState } from '../../shared/ui/EmptyState';
import { PageHeader } from '../../shared/ui/PageHeader';
import { Skeleton } from '../../shared/ui/Skeleton';
import { TrophyBadge } from './TrophyBadge';
import { useAchievements } from './use-progress';
import { OfflineDataNotice } from '../sync/OfflineDataNotice';

function MedalCard({ achievement }: { achievement: Achievement }) {
  const current = currentTier(achievement);
  const next = nextTier(achievement);
  const progress = tierProgress(achievement);
  const history = earlierTiers(achievement);
  const title = current ? `${achievement.name} ${TIER_LABELS[current.tier]}` : achievement.name;
  return (
    <li>
      <article
        aria-label={title}
        className="flex h-full gap-4 rounded-xl border border-border bg-surface p-4"
      >
        <TrophyBadge icon={achievement.icon} tier={current?.tier ?? null} size={56} />
        <div className="flex min-w-0 flex-1 flex-col gap-1.5">
          <h3 className="font-display text-lg">{title}</h3>
          {current ? (
            <p className="text-sm">
              {describeTier(achievement.description, current.threshold)}
              {current.unlockedAt && (
                <span className="block text-xs text-muted">
                  Desde {formatInstantDate(current.unlockedAt)}
                </span>
              )}
            </p>
          ) : (
            <p className="text-sm text-muted">
              Por obter: {describeTier(achievement.description, next?.threshold ?? 1)}
            </p>
          )}
          {history.length > 0 && (
            <p className="text-xs text-muted">
              Histórico:{' '}
              {history
                .map(
                  (tier) =>
                    `${TIER_LABELS[tier.tier]}${tier.unlockedAt ? ` em ${formatInstantDate(tier.unlockedAt)}` : ''}`,
                )
                .join(' · ')}
            </p>
          )}
          {next && progress ? (
            <div className="mt-1 flex flex-col gap-1">
              <div
                role="progressbar"
                aria-label={`${TIER_LABELS[next.tier]}: ${String(progress.value)} de ${String(progress.threshold)}`}
                aria-valuemin={0}
                aria-valuemax={progress.threshold}
                aria-valuenow={progress.value}
                className="h-1.5 overflow-hidden rounded-full bg-surface-raised"
              >
                <div
                  className="h-full rounded-full bg-accent"
                  style={{ width: `${String(progress.percent)}%` }}
                />
              </div>
              <p className="text-xs text-muted">
                Próximo: {TIER_LABELS[next.tier]} · {progress.value} de {progress.threshold}
              </p>
            </div>
          ) : (
            <p className="text-xs text-muted">Todos os tiers obtidos.</p>
          )}
        </div>
      </article>
    </li>
  );
}

/** Armário de troféus (23/12): quantos tiers de cada metal você já tem, do ouro ao bronze. */
function TrophyCabinet({ achievements }: { achievements: Achievement[] }) {
  const counts = ACHIEVEMENT_TIERS.map((tier) => ({
    tier,
    count: achievements.reduce(
      (sum, item) =>
        sum + item.tiers.filter((entry) => entry.tier === tier && entry.unlockedAt).length,
      0,
    ),
  })).reverse();
  const total = counts.reduce((sum, item) => sum + item.count, 0);
  return (
    <section
      aria-labelledby="titulo-armario"
      className="relative isolate flex flex-col gap-6 overflow-hidden rounded-2xl border border-border bg-[radial-gradient(ellipse_70%_130%_at_85%_110%,rgb(233_196_106/0.2),transparent_65%)] p-6 sm:p-8"
    >
      <h2 id="titulo-armario" className="font-display text-xl">
        Seu armário de troféus
      </h2>
      <ul className="grid grid-cols-3 gap-3 sm:gap-8">
        {counts.map(({ tier, count }) => (
          <li
            key={tier}
            className={cn(
              'flex flex-col items-center gap-3 sm:flex-row sm:gap-5',
              count === 0 && 'opacity-60',
            )}
          >
            <TrophyBadge icon="zerador" tier={tier} size={88} />
            <span className="flex flex-col items-center sm:items-start">
              <span className="font-display text-4xl leading-none tabular-nums sm:text-5xl">
                {count}
              </span>
              <span className="mt-1 text-sm text-muted">
                de {TIER_LABELS[tier]}
                {total > 0 && ` · ${String(Math.round((count / total) * 100))}%`}
              </span>
            </span>
          </li>
        ))}
      </ul>
    </section>
  );
}

/**
 * Medalhas (Fase 8B, ADR-051): obtidas e por obter, com o tier atual, o
 * próximo e o progresso. Medalhas da plataforma não são conquistas do jogo
 * (doc 07): as conquistas ficam na página de cada jogo.
 */
export function MedalsPage() {
  const achievements = useAchievements();

  if (achievements.isPending) {
    return (
      <div aria-busy="true" aria-label="Carregando suas medalhas" className="flex flex-col gap-4">
        <Skeleton className="h-10 w-48" />
        <Skeleton className="h-32" />
      </div>
    );
  }
  if (achievements.isError) {
    return (
      <EmptyState
        title="Não foi possível carregar suas medalhas"
        description="Verifique a conexão e tente de novo."
        action={
          <Button variant="secondary" onClick={() => void achievements.refetch()}>
            Tentar de novo
          </Button>
        }
      />
    );
  }

  const { earned, pending } = sortAchievements(achievements.data);
  return (
    <div className="flex flex-col gap-8">
      <PageHeader
        title="Medalhas"
        description="Marcos da sua jornada, em bronze, prata e ouro. Contam tudo o que você já registrou, inclusive o importado, e nunca expiram. As conquistas de cada jogo ficam na página dele."
      />
      <OfflineDataNotice port="progress" />
      <TrophyCabinet achievements={achievements.data} />
      <section aria-labelledby="titulo-obtidas" className="flex flex-col gap-3">
        <h2 id="titulo-obtidas" className="font-display text-xl">
          Obtidas ({earned.length})
        </h2>
        {earned.length === 0 ? (
          <EmptyState
            art={trofeu}
            title="O armário espera a primeira"
            description="Nenhuma ainda. A primeira costuma vir com o primeiro jogo zerado."
          />
        ) : (
          <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3 4xl:grid-cols-4">
            {earned.map((item) => (
              <MedalCard key={item.key} achievement={item} />
            ))}
          </ul>
        )}
      </section>
      {pending.length > 0 && (
        <section aria-labelledby="titulo-por-obter" className="flex flex-col gap-3">
          <h2 id="titulo-por-obter" className="font-display text-xl">
            Por obter ({pending.length})
          </h2>
          <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3 4xl:grid-cols-4">
            {pending.map((item) => (
              <MedalCard key={item.key} achievement={item} />
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}
