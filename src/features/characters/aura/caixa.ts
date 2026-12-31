import type { Grade } from './chegada';

/** A caixa do efeito em volta da moldura do personagem: quanto mais larga, mais alta e quanto sobe o meio. */
export const BOX = { wide: 1.9, tall: 1.24, rise: 0.1 } as const;
/** A mesma caixa, para a página. */
export const BOX_STYLE = {
  left: `${String(((1 - BOX.wide) / 2) * 100)}%`,
  top: `${String(((1 - BOX.tall) / 2 - BOX.rise / 2) * 100)}%`,
  width: `${String(BOX.wide * 100)}%`,
  height: `${String(BOX.tall * 100)}%`,
} as const;

/** De onde se vê: o giro da pessoa e o enquadramento. */
export interface Viewpoint {
  turn: number;
  high: number;
  near: number;
  across: number;
  /** Quanto o efeito cresce, para quem está montado. */
  size: number;
}
/** Quem está no meio, para o efeito nascer do contorno dele. */
export interface Silhouette {
  image: TexImageSource;
  /** Quantas molduras do personagem a imagem tem de largura. */
  wide: number;
  /** Muda quando a imagem muda. */
  stamp: number;
}
/** Onde o efeito está: numa foto parada ou no palco, que gira e se aproxima. */
export interface AuraPlace {
  view: () => Viewpoint;
  who: () => Silhouette | null;
  /** Quanto do efeito aparece, de 0 a 1. */
  power: () => number;
  /** A entrada em andamento e há quantos segundos ela começou. */
  arrival: () => { grade: Grade; seconds: number } | null;
}
/** Uma pessoa em pé, como na foto. */
export const STANDING: Viewpoint = { turn: 0.16, high: 1.66, near: 1, across: 0, size: 1 };
/** A silhueta vai pequena: ela só dá o contorno. */
export const SHADOW_SIZE = { width: 128, height: 160 } as const;

/** O efeito em volta de uma foto: o contorno sai dela mesma. `frame`: como ela foi enquadrada. */
export function photoPlace(
  url: string,
  frame: { shift: number; near: number; high: number } | null,
  rides: boolean,
): AuraPlace {
  let who: Silhouette | null = null;
  let asked = false;
  const { shift, near, high } = frame ?? { shift: 0, near: 1, high: STANDING.high };
  const view: Viewpoint = {
    ...STANDING,
    high,
    near,
    across: shift * Math.cos(STANDING.turn),
    size: rides ? 1 / near : 1,
  };
  return {
    view: () => view,
    power: () => 1,
    arrival: () => null,
    who: () => {
      if (!asked) {
        asked = true;
        const photo = new Image();
        photo.addEventListener('load', () => {
          const image = document.createElement('canvas');
          Object.assign(image, SHADOW_SIZE);
          image.getContext('2d')?.drawImage(photo, 0, 0, image.width, image.height);
          who = { image, wide: 1, stamp: 1 };
        });
        photo.src = url;
      }
      return who;
    },
  };
}
