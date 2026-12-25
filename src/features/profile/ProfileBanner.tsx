import type { ReactNode } from 'react';

import { isProfileBanner, type ProfileBannerArt } from '../../domain/progress/rewards';
import amanhecer from '../../shared/arte/banner-amanhecer.webp';
import companheiro from '../../shared/arte/banner-companheiro.webp';
import conquistador from '../../shared/arte/banner-conquistador.webp';
import especialista from '../../shared/arte/banner-especialista.webp';
import explorador from '../../shared/arte/banner-explorador.webp';
import guardiao from '../../shared/arte/banner-guardiao.webp';
import aurora from '../../shared/arte/banner-aurora.webp';
import brasa from '../../shared/arte/banner-brasa.webp';
import noite from '../../shared/arte/banner-noite.webp';
import ouro from '../../shared/arte/banner-ouro.webp';
import { cn } from '../../shared/cn';

/**
 * Banners do perfil (Fase 13A, ADR-054 emenda): arte própria em SVG/CSS na paleta do
 * projeto (preto, grafite, âmbar e os metais das medalhas). Nada de imagem de terceiros.
 * Cada arte é decorativa (`aria-hidden`); a paisagem do amanhecer vale para quem não
 * equipou nenhum.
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

/** Paisagens próprias em 3D (`scripts/arte/horizonte.py`), no mundo da Retrospectiva (ADR-090). */
function Panorama({ src }: { src: string }) {
  return (
    <img
      src={src}
      alt=""
      decoding="async"
      className="absolute inset-0 size-full object-cover object-[66%_60%]"
    />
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
  'banner-ember': () => <Panorama src={brasa} />,
  'banner-library': Library,
  'banner-constellation': () => <Panorama src={noite} />,
  'banner-gold': () => <Panorama src={ouro} />,
  'banner-aurora': () => <Panorama src={aurora} />,
  'banner-retro-2026': Eclipse2026,
  'banner-2026-explorador': () => <Panorama src={explorador} />,
  'banner-2026-especialista': () => <Panorama src={especialista} />,
  'banner-2026-conquistador': () => <Panorama src={conquistador} />,
  'banner-2026-companheiro': () => <Panorama src={companheiro} />,
  'banner-2026-guardiao': () => <Panorama src={guardiao} />,
};

/** Fundo do bloco do perfil: o banner equipado ou o fundo grafite padrão. */
export function ProfileBanner({
  art,
  className,
  shaded = true,
}: {
  art: string | null | undefined;
  className?: string;
  /** Escurece a base para o texto por cima; desligado quando a arte aparece sozinha. */
  shaded?: boolean;
}) {
  const Art = isProfileBanner(art) ? ARTS[art] : null;
  return (
    <div
      aria-hidden="true"
      data-banner={isProfileBanner(art) ? art : 'default'}
      className={cn('absolute inset-0 overflow-hidden', className)}
    >
      {Art ? <Art /> : <Panorama src={amanhecer} />}
      {shaded && (
        <div className="absolute inset-0 bg-gradient-to-t from-background/95 from-10% via-background/60 via-50% to-transparent to-90%" />
      )}
    </div>
  );
}
