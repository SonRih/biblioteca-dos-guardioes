import { useId } from 'react';

import type { AchievementTier } from '../../domain/progress/achievements';
import { MEDAL_GLYPHS } from './medal-glyphs';

/**
 * Insígnia de medalha (vitrine, pedido do dono em 23/12): cada tier tem formato e metal próprios —
 * Bronze é uma medalha com fita, Prata um emblema hexagonal e Ouro um escudo com coroa e brilho.
 * O desenho da categoria fica no centro. Decorativa: o nome e o tier vão em texto ao lado.
 */
const METALS: Record<AchievementTier, { light: string; mid: string; dark: string }> = {
  BRONZE: { light: '#f0b98a', mid: '#c58a5c', dark: '#7a4a28' },
  SILVER: { light: '#f7f8fa', mid: '#c9ccd3', dark: '#7d828c' },
  GOLD: { light: '#fbe9a6', mid: '#e9c46a', dark: '#a87a22' },
};

const SHAPES: Record<AchievementTier | 'NONE', { outer: string; inner: string }> = {
  // Círculo em path (centro 40,54).
  BRONZE: {
    outer: 'M40 24a30 30 0 1 1 0 60a30 30 0 1 1 0-60Z',
    inner: 'M40 32a22 22 0 1 1 0 44a22 22 0 1 1 0-44Z',
  },
  SILVER: {
    outer: 'M40 16 72 34v38L40 90 8 72V34Z',
    inner: 'M40 25 64 39v29L40 82 16 68V39Z',
  },
  GOLD: {
    outer: 'M10 22 22 30 31 14 40 26 49 14 58 30 70 22V54c0 18-13 30-30 36C23 84 10 72 10 54Z',
    inner: 'M18 36h44v18c0 13-9 23-22 28-13-5-22-15-22-28Z',
  },
  NONE: {
    outer: 'M40 24a30 30 0 1 1 0 60a30 30 0 1 1 0-60Z',
    inner: 'M40 32a22 22 0 1 1 0 44a22 22 0 1 1 0-44Z',
  },
};

export function TrophyBadge({
  icon,
  tier,
  size = 80,
}: {
  icon: string;
  tier: AchievementTier | null;
  size?: number;
}) {
  const id = useId();
  const metal = tier ? METALS[tier] : null;
  const shape = SHAPES[tier ?? 'NONE'];
  const glyphCenterY = tier === 'GOLD' ? 58 : 54;
  return (
    <svg
      aria-hidden="true"
      width={size}
      height={(size * 92) / 80}
      viewBox="0 0 80 92"
      className="shrink-0 overflow-visible"
      data-tier={tier ?? 'NONE'}
    >
      <defs>
        {metal && (
          <linearGradient id={`${id}-metal`} x1="0" y1="0" x2="1" y2="1">
            <stop offset="0" stopColor={metal.light} />
            <stop offset="0.5" stopColor={metal.mid} />
            <stop offset="1" stopColor={metal.dark} />
          </linearGradient>
        )}
        {tier === 'GOLD' && (
          <filter id={`${id}-glow`} x="-40%" y="-40%" width="180%" height="180%">
            <feGaussianBlur stdDeviation="4" />
          </filter>
        )}
      </defs>
      {tier === 'BRONZE' && metal && (
        // Fita da medalha.
        <g>
          <path d="M26 2h12l6 26h-12Z" fill="#8a2f2a" />
          <path d="M54 2H42l-6 26h12Z" fill="#b2433a" />
        </g>
      )}
      {tier === 'GOLD' && (
        <path d={shape.outer} fill={METALS.GOLD.mid} opacity="0.45" filter={`url(#${id}-glow)`} />
      )}
      <path
        d={shape.outer}
        fill={metal ? `url(#${id}-metal)` : 'var(--color-surface-raised)'}
        stroke={metal ? metal.dark : 'var(--color-border-strong)'}
        strokeWidth="1.5"
        strokeDasharray={metal ? undefined : '4 3'}
      />
      <path
        d={shape.inner}
        fill="#16161a"
        stroke={metal ? metal.light : 'var(--color-border)'}
        strokeOpacity="0.6"
        strokeWidth="1"
      />
      <g
        transform={`translate(${String(40 - 15)} ${String(glyphCenterY - 15)}) scale(${String(30 / 24)})`}
        fill="none"
        stroke={metal ? metal.light : 'var(--color-muted)'}
        strokeWidth="1.8"
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        {MEDAL_GLYPHS[icon] ?? MEDAL_GLYPHS.guardiao}
      </g>
    </svg>
  );
}
