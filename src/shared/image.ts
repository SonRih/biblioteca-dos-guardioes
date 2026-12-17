/**
 * Recorte quadrado centralizado e redimensionamento no navegador (canvas).
 * Tenta WebP; se o navegador não codificar WebP, usa JPEG.
 */
export async function cropSquare(
  file: Blob,
  size: number,
  /** Região escolhida pelo usuário (Fase 13A); sem ela, o quadrado central. */
  area?: { x: number; y: number; side: number },
): Promise<Blob> {
  const bitmap = await createImageBitmap(file);
  try {
    const centered = Math.min(bitmap.width, bitmap.height);
    const side = Math.max(1, Math.min(Math.floor(area?.side ?? centered), centered));
    const sx = area
      ? Math.max(0, Math.min(Math.round(area.x), bitmap.width - side))
      : Math.floor((bitmap.width - side) / 2);
    const sy = area
      ? Math.max(0, Math.min(Math.round(area.y), bitmap.height - side))
      : Math.floor((bitmap.height - side) / 2);
    const target = Math.min(size, side);

    const canvas = document.createElement('canvas');
    canvas.width = target;
    canvas.height = target;
    const context = canvas.getContext('2d');
    if (!context) {
      throw new Error('Canvas 2D indisponível.');
    }
    context.imageSmoothingQuality = 'high';
    context.drawImage(bitmap, sx, sy, side, side, 0, 0, target, target);

    const webp = await toBlob(canvas, 'image/webp', 0.9);
    if (webp?.type === 'image/webp') {
      return webp;
    }
    const jpeg = await toBlob(canvas, 'image/jpeg', 0.9);
    if (!jpeg) {
      throw new Error('Não foi possível gerar a imagem.');
    }
    return jpeg;
  } finally {
    bitmap.close();
  }
}

function toBlob(canvas: HTMLCanvasElement, type: string, quality: number): Promise<Blob | null> {
  return new Promise((resolve) => {
    canvas.toBlob(resolve, type, quality);
  });
}

export interface PreparedImage {
  image: Blob;
  mimeType: 'image/jpeg' | 'image/png' | 'image/webp';
  width: number;
  height: number;
  /** Miniatura WebP; nula se o navegador não codificar WebP. */
  thumbnail: Blob | null;
}

interface PrepareOptions {
  maxEdge: number;
  maxBytes: number;
  thumbEdge: number;
  thumbMaxBytes: number;
}

function draw(bitmap: ImageBitmap, width: number, height: number): HTMLCanvasElement {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const context = canvas.getContext('2d');
  if (!context) {
    throw new Error('Canvas 2D indisponível.');
  }
  context.imageSmoothingQuality = 'high';
  context.drawImage(bitmap, 0, 0, width, height);
  return canvas;
}

/** Dimensões que cabem em `maxEdge` mantendo a proporção (nunca amplia). */
export function fit(width: number, height: number, maxEdge: number) {
  const scale = Math.min(1, maxEdge / Math.max(width, height));
  return {
    width: Math.max(1, Math.round(width * scale)),
    height: Math.max(1, Math.round(height * scale)),
  };
}

async function encode(canvas: HTMLCanvasElement, quality: number): Promise<Blob> {
  const webp = await toBlob(canvas, 'image/webp', quality);
  const encoded = webp?.type === 'image/webp' ? webp : await toBlob(canvas, 'image/jpeg', quality);
  if (!encoded) {
    throw new Error('Não foi possível gerar a imagem.');
  }
  return encoded;
}

/**
 * Prepara uma captura no navegador (ADR-042): **sempre** recodifica pelo
 * canvas — o que descarta metadados (EXIF, inclusive localização) —, reduzindo
 * ao lado máximo quando preciso, e gera a miniatura WebP da galeria.
 */
export async function prepareImage(file: Blob, options: PrepareOptions): Promise<PreparedImage> {
  const bitmap = await createImageBitmap(file);
  try {
    const size = fit(bitmap.width, bitmap.height, options.maxEdge);
    const canvas = draw(bitmap, size.width, size.height);
    let image = await encode(canvas, 0.9);
    if (image.size > options.maxBytes) {
      image = await encode(canvas, 0.75);
    }
    if (image.size > options.maxBytes) {
      throw new Error('Imagem grande demais mesmo depois de comprimida.');
    }

    const thumbSize = fit(bitmap.width, bitmap.height, options.thumbEdge);
    const thumb = await toBlob(draw(bitmap, thumbSize.width, thumbSize.height), 'image/webp', 0.8);
    const thumbnail =
      thumb?.type === 'image/webp' && thumb.size <= options.thumbMaxBytes ? thumb : null;

    return {
      image,
      mimeType: image.type as PreparedImage['mimeType'],
      width: size.width,
      height: size.height,
      thumbnail,
    };
  } finally {
    bitmap.close();
  }
}
