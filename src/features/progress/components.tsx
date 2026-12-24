import { useId, type ReactNode } from 'react';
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
      className={cn(
        'overflow-hidden rounded-full bg-surface-raised',
        !className?.includes('h-') && 'h-1.5',
        className,
      )}
    >
      <div
        className="h-full rounded-full bg-gradient-to-r from-accent to-gold"
        style={{ width: `${String(percent)}%` }}
      />
    </div>
  );
}

/** Emblema do nível: escudo âmbar com o número, o mesmo desenho do logo. */
export function LevelEmblem({ level, className = 'w-24' }: { level: number; className?: string }) {
  const id = useId();
  return (
    <svg viewBox="0 0 96 108" aria-hidden="true" className={cn('shrink-0', className)}>
      <defs>
        <linearGradient id={id} x1="0" y1="0" x2="0.6" y2="1">
          <stop offset="0" stopColor="#ffd88f" />
          <stop offset="0.5" stopColor="#f0a63a" />
          <stop offset="1" stopColor="#9a5d12" />
        </linearGradient>
      </defs>
      <path
        d="M48 3 90 16v38c0 26-18 42-42 51C24 96 6 80 6 54V16Z"
        fill="#1a1204"
        stroke={`url(#${id})`}
        strokeWidth="5"
        strokeLinejoin="round"
      />
      <path d="M48 14 80 24v30c0 20-13 32-32 40Z" fill="#f0a63a" opacity="0.14" />
      <text
        x="48"
        y="53"
        textAnchor="middle"
        dominantBaseline="central"
        className="font-display"
        fontSize={level > 99 ? 30 : 40}
        fill={`url(#${id})`}
      >
        {level}
      </text>
    </svg>
  );
}

/** Nível em destaque, com quanto falta para o próximo. */
export function LevelSummary({
  progress,
  children,
}: {
  progress: XpProgress;
  children?: ReactNode;
}) {
  const { earned, needed } = levelProgress(progress);
  return (
    <div className="flex items-center gap-5 sm:gap-8">
      <LevelEmblem level={progress.level} className="w-20 sm:w-28" />
      <div className="flex min-w-0 flex-1 flex-col gap-3">
        <div className="flex flex-wrap items-baseline gap-x-3">
          <span className="font-display text-3xl sm:text-4xl">Nível {progress.level}</span>
          <span className="text-muted">{progress.totalXp.toLocaleString('pt-BR')} XP</span>
        </div>
        <XpBar progress={progress} className="h-3" />
        <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-1">
          <p className="text-sm text-muted">
            {needed === null
              ? 'Você chegou ao último nível.'
              : `Faltam ${(needed - earned).toLocaleString('pt-BR')} XP para o nível ${String(progress.level + 1)}.`}
          </p>
          {children}
        </div>
      </div>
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
        Nível <span className="font-medium text-text">{progress.level}</span>
      </span>
      <XpBar progress={progress} className="w-14" />
    </Link>
  );
}
