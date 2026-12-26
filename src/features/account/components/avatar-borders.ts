import { isAvatarBorder, type AvatarBorder } from '../../../domain/progress/rewards';
import natal from '../../../shared/arte/moldura-natal.webp';
import natalLuz1 from '../../../shared/arte/moldura-natal-luz-1.webp';
import natalLuz2 from '../../../shared/arte/moldura-natal-luz-2.webp';
import companheiro from '../../../shared/arte/moldura-companheiro.webp';
import conquistador from '../../../shared/arte/moldura-conquistador.webp';
import especialista from '../../../shared/arte/moldura-especialista.webp';
import explorador from '../../../shared/arte/moldura-explorador.webp';
import guardiao from '../../../shared/arte/moldura-guardiao.webp';
import brinquedos from '../../../shared/arte/moldura-brinquedos.webp';
import cabra from '../../../shared/arte/moldura-cabra.webp';

/**
 * Bordas próprias (ADR-054): anéis em CSS na paleta preto/grafite/âmbar e nos
 * metais das medalhas. Nada de imagem de terceiros.
 */
const BORDER_CLASSES: Partial<Record<AvatarBorder, string>> = {
  'border-graphite': 'ring-2 ring-border-strong ring-offset-2 ring-offset-background',
  'border-bronze': 'ring-2 ring-bronze ring-offset-2 ring-offset-background',
  'border-silver': 'ring-2 ring-silver ring-offset-2 ring-offset-background',
  'border-gold': 'ring-[3px] ring-gold ring-offset-2 ring-offset-background',
  'border-amber':
    'ring-[3px] ring-accent ring-offset-2 ring-offset-background shadow-[0_0_0_7px_rgb(240_166_58_/_0.25)]',
  'border-squad': 'ring-2 ring-silver ring-offset-[3px] ring-offset-bronze',
  // Presente da Retrospectiva 2026 (ADR-087): anel âmbar e ouro que pulsa (parado com movimento reduzido).
  'border-retro-2026': 'ring-[3px] ring-accent ring-offset-2 ring-offset-background retro-eclipse',
};

/** Molduras 3D do baú do ano (ADR-091): imagem própria com o centro vazado, por cima da foto. */
const FRAME_ART: Partial<Record<AvatarBorder, string>> = {
  'border-2026-explorador': explorador,
  'border-2026-especialista': especialista,
  'border-2026-conquistador': conquistador,
  'border-2026-companheiro': companheiro,
  'border-2026-guardiao': guardiao,
  // Baú do Ano da Cabra (ADR-094).
  'border-cabra': cabra,
  // Presente de Natal de 2026 (ADR-095).
  'border-natal': natal,
  // Presente do Dia das Crianças de 2027 (ADR-107).
  'border-brinquedos': brinquedos,
};

/** Molduras com lâmpadas: camadas de luz que piscam por cima da arte. */
const FRAME_LIGHTS: Partial<Record<AvatarBorder, readonly string[]>> = {
  'border-natal': [natalLuz1, natalLuz2],
};

export function avatarFrameLights(border: string | null | undefined): readonly string[] {
  return isAvatarBorder(border) ? (FRAME_LIGHTS[border] ?? []) : [];
}

export function avatarBorderClass(border: string | null | undefined): string | null {
  return isAvatarBorder(border) ? (BORDER_CLASSES[border] ?? null) : null;
}

export function avatarFrameArt(border: string | null | undefined): string | null {
  return isAvatarBorder(border) ? (FRAME_ART[border] ?? null) : null;
}
