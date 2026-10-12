/**
 * Recorte quadrado centralizado e redimensionamento no navegador (canvas).
 * Tenta WebP; se o navegador não codificar WebP, usa JPEG.
 */
export async function cropSquare(file: Blob, size: number): Promise<Blob> {
  const bitmap = await createImageBitmap(file);
  try {
    const side = Math.min(bitmap.width, bitmap.height);
    const sx = Math.floor((bitmap.width - side) / 2);
    const sy = Math.floor((bitmap.height - side) / 2);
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
