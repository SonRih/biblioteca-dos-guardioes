import { Link } from 'react-router';

import { levelProgress, type XpProgress } from '../../domain/progress/xp';
import { cn } from '../../shared/cn';

function progressLabel(progress: XpProgress): string {
  const { earned, needed } = levelProgress(progress);
  if (needed === null) {
    return `Nível ${String(progress.level)}, o último`;
  }
  return `Nível ${String(progress.level)}: ${earned.toLocaleString('pt-BR')} de ${needed.toLocaleString('pt-BR')} XP para o nível ${String(progress.level + 1)}`;
}

/** Barra do nível atual (não é um controle: só mostra). */
export function XpBar({ progress, className }: { progress: XpProgress; className?: string }) {
  const { percent } = levelProgress(progress);
  return (
    <div
      role="progressbar"
      aria-label={progressLabel(progress)}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={percent}
      className={cn('h-1.5 overflow-hidden rounded-full bg-surface-raised', className)}
    >
      <div className="h-full rounded-full bg-accent" style={{ width: `${String(percent)}%` }} />
    </div>
  );
}

/** Nível em destaque, com quanto falta para o próximo. */
export function LevelSummary({ progress }: { progress: XpProgress }) {
  const { earned, needed } = levelProgress(progress);
  return (
    <div className="flex flex-col gap-3">
      <div className="flex items-baseline gap-3">
        <span className="font-display text-4xl">Nível {progress.level}</span>
        <span className="text-muted">{progress.totalXp.toLocaleString('pt-BR')} XP</span>
      </div>
      <XpBar progress={progress} />
      <p className="text-sm text-muted">
        {needed === null
          ? 'Você chegou ao último nível.'
          : `Faltam ${(needed - earned).toLocaleString('pt-BR')} XP para o nível ${String(progress.level + 1)}.`}
      </p>
    </div>
  );
}

/** Nível no cabeçalho: discreto, leva a "Seu progresso". */
export function LevelBadge({ progress }: { progress: XpProgress }) {
  return (
    <Link
      to="/progresso"
      aria-label={`Seu progresso. ${progressLabel(progress)}`}
      className="flex flex-col gap-1 rounded-md px-2 py-1 text-xs text-muted hover:text-text"
    >
      <span>
        <span className="hidden sm:inline">Nível </span>
        <span className="sm:hidden">Nv </span>
        <span className="font-medium text-text">{progress.level}</span>
      </span>
      <XpBar progress={progress} className="w-14" />
    </Link>
  );
}
