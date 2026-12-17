import { describe, expect, it } from 'vitest';

import {
  clampCrop,
  cropArea,
  CROP_ZOOM_MAX,
  INITIAL_CROP,
  zoomTo,
  type CropState,
} from './avatar-crop';

const WIDE = { width: 2000, height: 1000 };
const VIEW = 200;

describe('recorte da foto', () => {
  it('sem zoom nem arrasto, recorta o quadrado central', () => {
    const area = cropArea(INITIAL_CROP, WIDE, VIEW);
    expect(area).toEqual({ x: 500, y: 0, side: 1000 });
  });

  it('o zoom reduz a região recortada, ao redor do centro', () => {
    const area = cropArea({ ...INITIAL_CROP, zoom: 2 }, WIDE, VIEW);
    expect(area).toEqual({ x: 750, y: 250, side: 500 });
  });

  it('arrastar para a direita mostra a parte esquerda da imagem', () => {
    // Largura exibida: 400 px numa prévia de 200 → sobra 100 px de cada lado.
    const area = cropArea({ zoom: 1, offsetX: 100, offsetY: 0 }, WIDE, VIEW);
    expect(area.x).toBe(0);
  });

  it('não deixa arrastar além da borda da imagem', () => {
    const state: CropState = { zoom: 1, offsetX: 9999, offsetY: 9999 };
    expect(clampCrop(state, WIDE, VIEW)).toEqual({ zoom: 1, offsetX: 100, offsetY: 0 });
    expect(cropArea(state, WIDE, VIEW).x).toBe(0);
  });

  it('limita o zoom entre 1× e o máximo', () => {
    expect(clampCrop({ zoom: 0.2, offsetX: 0, offsetY: 0 }, WIDE, VIEW).zoom).toBe(1);
    expect(clampCrop({ zoom: 99, offsetX: 0, offsetY: 0 }, WIDE, VIEW).zoom).toBe(CROP_ZOOM_MAX);
  });

  it('mudar o zoom mantém o ponto central e o recorte dentro da imagem', () => {
    const moved = zoomTo({ zoom: 2, offsetX: 150, offsetY: 40 }, 1, WIDE, VIEW);
    expect(moved.zoom).toBe(1);
    expect(moved.offsetX).toBeLessThanOrEqual(100);
    const area = cropArea(moved, WIDE, VIEW);
    expect(area.x).toBeGreaterThanOrEqual(0);
    expect(area.x + area.side).toBeLessThanOrEqual(WIDE.width);
    expect(area.y + area.side).toBeLessThanOrEqual(WIDE.height);
  });

  it('funciona com imagem alta', () => {
    const tall = { width: 600, height: 1800 };
    expect(cropArea(INITIAL_CROP, tall, VIEW)).toEqual({ x: 0, y: 600, side: 600 });
  });
});
