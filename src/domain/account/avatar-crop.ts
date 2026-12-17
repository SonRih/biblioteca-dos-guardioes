/**
 * Geometria do recorte da foto de perfil (Fase 13A). Tudo em px da **prévia**: um quadrado de
 * lado `view`, onde a imagem cobre a prévia por inteiro (`cover`) e pode ser ampliada
 * (`zoom` ≥ 1) e arrastada (`offset` = deslocamento do centro da imagem em relação ao
 * centro da prévia). Funções puras, testáveis sem navegador.
 */
export const CROP_ZOOM_MIN = 1;
export const CROP_ZOOM_MAX = 4;

export interface CropState {
  zoom: number;
  offsetX: number;
  offsetY: number;
}

export interface CropArea {
  /** Retângulo quadrado da imagem original que vira a foto. */
  x: number;
  y: number;
  side: number;
}

export const INITIAL_CROP: CropState = { zoom: 1, offsetX: 0, offsetY: 0 };

export function clampZoom(zoom: number): number {
  return Math.min(CROP_ZOOM_MAX, Math.max(CROP_ZOOM_MIN, zoom));
}

/** Escala (px da prévia por px da imagem) que faz a imagem cobrir a prévia. */
export function displayScale(
  image: { width: number; height: number },
  view: number,
  zoom: number,
): number {
  return (view / Math.min(image.width, image.height)) * clampZoom(zoom);
}

/** Mantém a imagem cobrindo a prévia: nunca deixa um vazio aparecer. */
export function clampCrop(
  state: CropState,
  image: { width: number; height: number },
  view: number,
): CropState {
  const zoom = clampZoom(state.zoom);
  const scale = displayScale(image, view, zoom);
  const maxX = Math.max(0, (image.width * scale - view) / 2);
  const maxY = Math.max(0, (image.height * scale - view) / 2);
  return {
    zoom,
    offsetX: Math.min(maxX, Math.max(-maxX, state.offsetX)),
    offsetY: Math.min(maxY, Math.max(-maxY, state.offsetY)),
  };
}

/** Região da imagem original que está dentro da prévia. */
export function cropArea(
  state: CropState,
  image: { width: number; height: number },
  view: number,
): CropArea {
  const clamped = clampCrop(state, image, view);
  const scale = displayScale(image, view, clamped.zoom);
  const side = view / scale;
  const x = image.width / 2 - (view / 2 + clamped.offsetX) / scale;
  const y = image.height / 2 - (view / 2 + clamped.offsetY) / scale;
  return {
    x: Math.min(image.width - side, Math.max(0, x)),
    y: Math.min(image.height - side, Math.max(0, y)),
    side,
  };
}

/** Amplia ou reduz mantendo o ponto central da prévia no lugar. */
export function zoomTo(
  state: CropState,
  zoom: number,
  image: { width: number; height: number },
  view: number,
): CropState {
  const next = clampZoom(zoom);
  const ratio = next / clampZoom(state.zoom);
  return clampCrop(
    { zoom: next, offsetX: state.offsetX * ratio, offsetY: state.offsetY * ratio },
    image,
    view,
  );
}
