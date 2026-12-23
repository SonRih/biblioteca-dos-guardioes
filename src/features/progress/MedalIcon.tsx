import type { AchievementTier } from '../../domain/progress/achievements';
import { MEDAL_GLYPHS } from './medal-glyphs';

/** Cor do metal pelo tier; sem tier, cinza (ainda por obter). */
const TIER_COLOR: Record<AchievementTier, string> = {
  BRONZE: 'var(--color-bronze)',
  SILVER: 'var(--color-silver)',
  GOLD: 'var(--color-gold)',
};

/** Medalha: anel no metal do tier e o desenho da categoria. Decorativa (o texto ao lado diz o resto). */
export function MedalIcon({
  icon,
  tier,
  size = 48,
}: {
  icon: string;
  tier: AchievementTier | null;
  size?: number;
}) {
  const color = tier ? TIER_COLOR[tier] : 'var(--color-border-strong)';
  return (
    <svg
      aria-hidden="true"
      width={size}
      height={size}
      viewBox="0 0 48 48"
      className="shrink-0"
      data-tier={tier ?? 'NONE'}
    >
      <circle
        cx="24"
        cy="24"
        r="22"
        fill="var(--color-surface-raised)"
        stroke={color}
        strokeWidth="3"
      />
      <circle
        cx="24"
        cy="24"
        r="17"
        fill="none"
        stroke={color}
        strokeOpacity="0.35"
        strokeWidth="1"
      />
      <g
        transform="translate(12 12)"
        fill="none"
        stroke={tier ? color : 'var(--color-muted)'}
        strokeWidth="1.8"
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        {MEDAL_GLYPHS[icon] ?? MEDAL_GLYPHS.guardiao}
      </g>
    </svg>
  );
}
