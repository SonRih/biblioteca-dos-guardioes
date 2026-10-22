import type { AchievementTier } from '../../domain/progress/achievements';

/** Cor do metal pelo tier; sem tier, cinza (ainda por obter). */
const TIER_COLOR: Record<AchievementTier, string> = {
  BRONZE: 'var(--color-bronze)',
  SILVER: 'var(--color-silver)',
  GOLD: 'var(--color-gold)',
};

/** Desenhos próprios, traço simples em 24×24 (nada copiado de jogos ou marcas). */
const GLYPHS: Record<string, React.ReactNode> = {
  zerador: (
    <>
      <path d="M7 4h10v5a5 5 0 0 1-10 0z" />
      <path d="M7 6H4v1a3 3 0 0 0 3 3M17 6h3v1a3 3 0 0 1-3 3M12 14v4M8 20h8" />
    </>
  ),
  replay: (
    <>
      <path d="M5 12a7 7 0 1 0 2-5" />
      <path d="M5 3v4h4" />
    </>
  ),
  squad: (
    <>
      <circle cx="8" cy="9" r="2.5" />
      <circle cx="16" cy="9" r="2.5" />
      <path d="M3.5 19a4.5 4.5 0 0 1 9 0M11.5 19a4.5 4.5 0 0 1 9 0" />
    </>
  ),
  explorador: (
    <>
      <circle cx="12" cy="12" r="8" />
      <path d="m15 9-2 4-4 2 2-4z" />
    </>
  ),
  multiplataforma: (
    <>
      <rect x="4" y="5" width="10" height="7" rx="1" />
      <rect x="10" y="12" width="10" height="7" rx="1" />
    </>
  ),
  cronista: (
    <>
      <path d="M6 4h9l3 3v13H6z" />
      <path d="M9 10h6M9 13h6M9 16h4" />
    </>
  ),
  fotografo: (
    <>
      <rect x="3" y="7" width="18" height="12" rx="2" />
      <path d="M8 7l1.5-2h5L16 7" />
      <circle cx="12" cy="13" r="3" />
    </>
  ),
  curador: (
    <>
      <path d="M9 7h11M9 12h11M9 17h11" />
      <path d="M4 7h1M4 12h1M4 17h1" />
    </>
  ),
  guardiao: (
    <>
      <path d="M12 3 5 6v5c0 4.5 3 8 7 10 4-2 7-5.5 7-10V6z" />
      <path d="M9 12l2 2 4-4" />
    </>
  ),
  anfitriao: (
    <>
      <circle cx="10" cy="9" r="3" />
      <path d="M4 20a6 6 0 0 1 12 0M18 8v6M15 11h6" />
    </>
  ),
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
        {GLYPHS[icon] ?? GLYPHS.guardiao}
      </g>
    </svg>
  );
}
