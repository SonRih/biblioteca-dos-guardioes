import type { ReactNode } from 'react';

import { isProfileBanner, type ProfileBannerArt } from '../../domain/progress/rewards';
import amanhecer from '../../shared/arte/banner-amanhecer.webp';
import companheiro from '../../shared/arte/banner-companheiro.webp';
import conquistador from '../../shared/arte/banner-conquistador.webp';
import especialista from '../../shared/arte/banner-especialista.webp';
import explorador from '../../shared/arte/banner-explorador.webp';
import guardiao from '../../shared/arte/banner-guardiao.webp';
import cabra from '../../shared/arte/banner-cabra.webp';
import carnaval from '../../shared/arte/banner-carnaval.webp';
import chegada from '../../shared/arte/banner-chegada.webp';
import brinquedos from '../../shared/arte/banner-brinquedos.webp';
import folclore from '../../shared/arte/banner-folclore.webp';
import halloween from '../../shared/arte/banner-halloween.webp';
import arraial from '../../shared/arte/banner-arraial.webp';
import pascoa from '../../shared/arte/banner-pascoa.webp';
import biblioteca from '../../shared/arte/nivel-biblioteca.webp';
import constelacao from '../../shared/arte/nivel-constelacao.webp';
import cristal from '../../shared/arte/nivel-cristal.webp';
import eclipse from '../../shared/arte/nivel-eclipse.webp';
import forja from '../../shared/arte/nivel-forja.webp';
import grafite from '../../shared/arte/nivel-grafite.webp';
import tesouro from '../../shared/arte/nivel-tesouro.webp';
import natal from '../../shared/arte/banner-natal.webp';
import natalLuz1 from '../../shared/arte/banner-natal-luz-1.webp';
import natalLuz2 from '../../shared/arte/banner-natal-luz-2.webp';
import { cn } from '../../shared/cn';
import { Lights, Particles } from '../../shared/fx/Effects';
import type { ParticleName } from '../../shared/fx/particles';

/**
 * Banners do perfil (ADR-054 e emendas): arte própria em 3D, nada de imagem de terceiros. Os de
 * nível, o Eclipse e os do baú do ano são lugares diferentes (`scripts/arte/banners.py`). Cada arte é decorativa (`aria-hidden`); a paisagem do
 * amanhecer vale para quem não equipou nenhum.
 */
/** Paisagens próprias em 3D (`scripts/arte/horizonte.py`), no mundo da Retrospectiva (ADR-090). */
function Panorama({ src }: { src: string }) {
  return (
    <img
      src={src}
      alt=""
      decoding="async"
      className="absolute inset-0 size-full object-cover object-[66%_34%]"
    />
  );
}

/** Cena 4:1 com o assunto a dois terços da largura. */
function Place({ src, position = 'object-[72%_50%]' }: { src: string; position?: string }) {
  return (
    <img
      src={src}
      alt=""
      decoding="async"
      className={cn('absolute inset-0 size-full object-cover', position)}
    />
  );
}

/** Cena com algo se movendo na frente (ADR-107): vaga-lumes, aviões de papel, morcegos. */
function LivePlace({ src, kind, amount }: { src: string; kind: ParticleName; amount: number }) {
  return (
    <>
      <Place src={src} position="object-[68%_50%]" />
      <Particles kind={kind} amount={amount} />
    </>
  );
}

/** Cena viva (ADR-095): luzes que piscam e neve caindo na frente. */
function SnowyPlace({ src, lights }: { src: string; lights: readonly string[] }) {
  // Em telas largas o corte fica embaixo: a estrela do pinheiro aparece inteira.
  const position = 'object-[72%_10%]';
  return (
    <>
      <Place src={src} position={position} />
      <Lights layers={lights} className={cn('object-cover', position)} />
      <Particles kind="neve" amount={0.8} />
    </>
  );
}

const ARTS: Record<ProfileBannerArt, () => ReactNode> = {
  'banner-graphite': () => <Place src={grafite} />,
  'banner-ember': () => <Place src={forja} />,
  'banner-library': () => <Place src={biblioteca} />,
  'banner-constellation': () => <Place src={constelacao} />,
  'banner-gold': () => <Place src={tesouro} />,
  'banner-aurora': () => <Place src={cristal} />,
  'banner-retro-2026': () => <Place src={eclipse} />,
  'banner-2026-explorador': () => <Place src={explorador} />,
  'banner-2026-especialista': () => <Place src={especialista} />,
  'banner-2026-conquistador': () => <Place src={conquistador} />,
  'banner-2026-companheiro': () => <Place src={companheiro} />,
  'banner-2026-guardiao': () => <Place src={guardiao} />,
  'banner-cabra': () => <Place src={cabra} />,
  'banner-carnaval': () => <Place src={carnaval} />,
  'banner-pascoa': () => <Place src={pascoa} />,
  'banner-arraial': () => <Place src={arraial} />,
  'banner-folclore': () => <LivePlace src={folclore} kind="fagulha" amount={0.35} />,
  'banner-brinquedos': () => <LivePlace src={brinquedos} kind="aviao" amount={0.5} />,
  'banner-halloween': () => <LivePlace src={halloween} kind="morcego" amount={0.8} />,
  'banner-chegada': () => <LivePlace src={chegada} kind="fagulha" amount={0.35} />,
  'banner-natal': () => <SnowyPlace src={natal} lights={[natalLuz1, natalLuz2]} />,
};

/** Fundo do bloco do perfil: o banner equipado ou o fundo grafite padrão. */
export function ProfileBanner({
  art,
  className,
  shaded = true,
}: {
  art: string | null | undefined;
  className?: string;
  /** Escurece o lado do texto (a base, no celular) para o texto por cima; desligado quando a arte aparece sozinha. */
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
        <div className="absolute inset-0 bg-gradient-to-t from-background/95 from-25% via-background/60 via-60% to-transparent sm:bg-[linear-gradient(90deg,rgb(12_12_14/0.96)_12rem,rgb(12_12_14/0.86)_30rem,rgb(12_12_14/0.62)_42rem,transparent_58rem)]" />
      )}
    </div>
  );
}
