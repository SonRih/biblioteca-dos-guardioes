import type { ReactNode } from 'react';

import { isProfileBanner, type ProfileBannerArt } from '../../domain/progress/rewards';
import { cn } from '../../shared/cn';

/**
 * Banners do perfil (Fase 13A, ADR-054 emenda): arte própria em SVG/CSS na paleta do
 * projeto (preto, grafite, âmbar e os metais das medalhas). Nada de imagem de terceiros.
 * Cada arte é decorativa (`aria-hidden`); o fundo padrão vale para quem não equipou nenhum.
 */
const NOISE =
  'repeating-linear-gradient(135deg, rgb(255 255 255 / 0.03) 0 2px, transparent 2px 14px)';

function Graphite() {
  return (
    <>
      <div
        className="absolute inset-0"
        style={{ background: 'linear-gradient(120deg, #1b1b20 0%, #2c2c31 55%, #1b1b20 100%)' }}
      />
      <div className="absolute inset-0" style={{ background: NOISE }} />
    </>
  );
}

function Ember() {
  return (
    <>
      <div className="absolute inset-0 bg-[#141012]" />
      <div
        className="absolute inset-0"
        style={{
          background:
            'radial-gradient(ellipse 60% 120% at 85% 110%, rgb(240 166 58 / 0.55), transparent 70%), radial-gradient(ellipse 40% 80% at 15% 120%, rgb(197 138 92 / 0.35), transparent 70%)',
        }}
      />
    </>
  );
}

function Library() {
  const books = [
    [8, 62, '#3a2f26'],
    [14, 78, '#4a3b2d'],
    [10, 55, '#2f2a35'],
    [16, 84, '#5a4632'],
    [9, 70, '#34302a'],
    [13, 60, '#443629'],
    [11, 88, '#2d2d33'],
    [15, 66, '#52412e'],
  ] as const;
  let x = 4;
  return (
    <svg
      className="absolute inset-0 size-full"
      viewBox="0 0 400 100"
      preserveAspectRatio="xMidYMax slice"
    >
      <rect width="400" height="100" fill="#15151a" />
      {[0, 1, 2, 3, 4].flatMap((group) =>
        books.map(([width, height, fill], index) => {
          const left = x;
          x += width + 1;
          return (
            <rect
              key={`${String(group)}-${String(index)}`}
              x={left}
              y={100 - height}
              width={width}
              height={height}
              fill={fill}
              opacity={0.9}
            />
          );
        }),
      )}
      <rect y="94" width="400" height="6" fill="#0c0c0e" />
      <rect y="93" width="400" height="1" fill="#f0a63a" opacity="0.5" />
    </svg>
  );
}

function Constellation() {
  const stars = [
    [30, 22],
    [80, 60],
    [135, 30],
    [190, 70],
    [240, 25],
    [300, 58],
    [350, 18],
    [380, 75],
  ] as const;
  return (
    <svg
      className="absolute inset-0 size-full"
      viewBox="0 0 400 100"
      preserveAspectRatio="xMidYMid slice"
    >
      <rect width="400" height="100" fill="#0e0e14" />
      <polyline
        points={stars.map(([x, y]) => `${String(x)},${String(y)}`).join(' ')}
        fill="none"
        stroke="#c9ccd3"
        strokeOpacity="0.35"
        strokeWidth="0.8"
      />
      {stars.map(([x, y], index) => (
        <circle
          key={`${String(x)}-${String(y)}`}
          cx={x}
          cy={y}
          r={index % 3 === 0 ? 2.4 : 1.6}
          fill={index % 3 === 0 ? '#f0a63a' : '#c9ccd3'}
        />
      ))}
    </svg>
  );
}

function Gold() {
  return (
    <>
      <div
        className="absolute inset-0"
        style={{
          background:
            'linear-gradient(115deg, #3b2e14 0%, #8a6a24 35%, #e9c46a 50%, #8a6a24 65%, #3b2e14 100%)',
        }}
      />
      <div className="absolute inset-0" style={{ background: NOISE }} />
    </>
  );
}

function Aurora() {
  return (
    <>
      <div className="absolute inset-0 bg-[#0b0d12]" />
      <div
        className="absolute inset-0"
        style={{
          background:
            'radial-gradient(ellipse 70% 90% at 20% 0%, rgb(134 199 154 / 0.45), transparent 70%), radial-gradient(ellipse 60% 90% at 70% 10%, rgb(240 166 58 / 0.4), transparent 70%), radial-gradient(ellipse 50% 80% at 100% 0%, rgb(201 204 211 / 0.3), transparent 70%)',
        }}
      />
    </>
  );
}

/** Banner Eclipse 2026 (presente da Retrospectiva, ADR-087): sol âmbar atrás de um disco escuro. */
function Eclipse2026() {
  const stars = [
    [30, 18],
    [62, 70],
    [110, 30],
    [150, 82],
    [205, 14],
    [250, 64],
    [330, 22],
    [372, 76],
    [92, 52],
    [290, 40],
  ] as const;
  return (
    <svg
      className="absolute inset-0 size-full"
      viewBox="0 0 400 100"
      preserveAspectRatio="xMidYMid slice"
    >
      <defs>
        <radialGradient id="eclipse-2026-corona" cx="0.5" cy="0.5" r="0.5">
          <stop offset="0.55" stopColor="#f5b85c" stopOpacity="0.9" />
          <stop offset="0.75" stopColor="#f0a63a" stopOpacity="0.35" />
          <stop offset="1" stopColor="#f0a63a" stopOpacity="0" />
        </radialGradient>
      </defs>
      <rect width="400" height="100" fill="#0a0a0d" />
      {stars.map(([cx, cy]) => (
        <circle
          key={`${String(cx)}-${String(cy)}`}
          cx={cx}
          cy={cy}
          r="0.8"
          fill="#e9c46a"
          opacity="0.7"
        />
      ))}
      <text
        x="40"
        y="88"
        fontSize="58"
        fontWeight="800"
        fill="#f0a63a"
        opacity="0.08"
        fontFamily="Sora Variable, sans-serif"
      >
        2026
      </text>
      <circle cx="300" cy="50" r="62" fill="url(#eclipse-2026-corona)" />
      <circle cx="300" cy="50" r="34" fill="#0a0a0d" />
      <circle
        cx="300"
        cy="50"
        r="34"
        fill="none"
        stroke="#e9c46a"
        strokeWidth="1.2"
        opacity="0.8"
      />
    </svg>
  );
}

const ARTS: Record<ProfileBannerArt, () => ReactNode> = {
  'banner-graphite': Graphite,
  'banner-ember': Ember,
  'banner-library': Library,
  'banner-constellation': Constellation,
  'banner-gold': Gold,
  'banner-aurora': Aurora,
  'banner-retro-2026': Eclipse2026,
};

/** Fundo do bloco do perfil: o banner equipado ou o fundo grafite padrão. */
export function ProfileBanner({
  art,
  className,
}: {
  art: string | null | undefined;
  className?: string;
}) {
  const Art = isProfileBanner(art) ? ARTS[art] : null;
  return (
    <div
      aria-hidden="true"
      data-banner={isProfileBanner(art) ? art : 'default'}
      className={cn('absolute inset-0 overflow-hidden', className)}
    >
      {Art ? <Art /> : <div className="absolute inset-0 bg-surface-raised" />}
      {/* Escurece a base para o texto do cabeçalho manter contraste sobre qualquer arte. */}
      <div className="absolute inset-0 bg-gradient-to-t from-background/90 via-background/40 to-transparent" />
    </div>
  );
}
