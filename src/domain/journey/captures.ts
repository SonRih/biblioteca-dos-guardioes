/** Capturas (doc 06 §6): só as que o usuário envia, nos jogos dele. Limites do bucket. */
export const CAPTURE_MIME_TYPES = ['image/jpeg', 'image/png', 'image/webp'] as const;
export type CaptureMimeType = (typeof CAPTURE_MIME_TYPES)[number];

export const CAPTURE_MAX_BYTES = 10 * 1024 * 1024;
/** Lado maior do original depois da compressão no cliente. */
export const CAPTURE_MAX_EDGE = 2560;
/** Miniatura WebP (ADR-042): lado maior e limite da política do Storage. */
export const THUMB_EDGE = 480;
export const THUMB_MAX_BYTES = 512 * 1024;
export const CAPTION_MAX = 500;

export function isCaptureMimeType(type: string): type is CaptureMimeType {
  return (CAPTURE_MIME_TYPES as readonly string[]).includes(type);
}

/** Erro legível para um arquivo escolhido, ou nulo se pode seguir. */
export function captureFileError(file: { type: string; size: number }): string | null {
  if (!isCaptureMimeType(file.type)) {
    return 'Use uma imagem JPEG, PNG ou WebP.';
  }
  if (file.size <= 0) {
    return 'O arquivo está vazio.';
  }
  if (file.size > CAPTURE_MAX_BYTES) {
    return 'A imagem passa de 10 MB. Reduza e tente de novo.';
  }
  return null;
}

/** Extensão do objeto no Storage, igual à do trigger de `captures`. */
export function captureExtension(type: CaptureMimeType): 'jpg' | 'png' | 'webp' {
  return type === 'image/jpeg' ? 'jpg' : type === 'image/png' ? 'png' : 'webp';
}
