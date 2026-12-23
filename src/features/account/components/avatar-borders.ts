import { isAvatarBorder, type AvatarBorder } from '../../../domain/progress/rewards';

/**
 * Bordas próprias (ADR-054): anéis em CSS na paleta preto/grafite/âmbar e nos
 * metais das medalhas. Nada de imagem de terceiros.
 */
const BORDER_CLASSES: Record<AvatarBorder, string> = {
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

export function avatarBorderClass(border: string | null | undefined): string | null {
  return isAvatarBorder(border) ? BORDER_CLASSES[border] : null;
}
