import type { SkinPiece, Track } from '../../domain/wardrobe/wardrobe';

/** A luz atrás do vulto de uma trilha livre. */
export const GHOST_LIGHT = 'radial-gradient(closest-side, rgb(150 170 220 / 0.3), transparent)';

/** Cada trilha de missão na tela (ADR-125): o nome dela, onde se escolhe e o vulto de quem ainda não foi escolhido. */
export const TRACK_INFO: Record<
  Track,
  {
    label: string;
    pick: string;
    to: string;
    ghost: { skin: SkinPiece | null; assetRef: string | null };
  }
> = {
  SKIN: {
    label: 'Skin',
    pick: 'Escolher uma skin',
    to: '/guarda-roupa?aba=skins',
    ghost: { skin: 'valquiria', assetRef: null },
  },
  PET: {
    label: 'Mascote',
    pick: 'Escolher um mascote',
    to: '/guarda-roupa?aba=mascotes',
    ghost: { skin: null, assetRef: 'mascote-lobo' },
  },
  EXTRA: {
    label: 'Efeito ou pedestal',
    pick: 'Escolher efeito ou pedestal',
    to: '/guarda-roupa?aba=efeitos',
    ghost: { skin: null, assetRef: 'pedestal-castelo' },
  },
};
