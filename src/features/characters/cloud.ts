import { useSyncExternalStore } from 'react';

/**
 * A nuvem do Feiticeiro das Tempestades (ADR-106) tem a cor do gênero do último jogo zerado. Quem
 * carrega o guarda-roupa avisa o gênero; os desenhos leem daqui, sem buscar nada.
 */
const COLORS: Record<string, string> = {
  'role-playing-rpg': '#baace1',
  adventure: '#9ac4b7',
  shooter: '#d8a7a4',
  racing: '#debc9d',
  platform: '#9acae5',
  puzzle: '#d7b2d4',
  strategy: '#a5b4de',
  simulator: '#aec7a9',
  fighting: '#d49fa2',
  sport: '#9acdc4',
  indie: '#d3c4e5',
  'hack-and-slash-beat-em-up': '#c69aa9',
};

let color: string | null = null;
const listeners = new Set<() => void>();

export function publishLastGenre(slug: string | null | undefined): void {
  const next = COLORS[slug ?? ''] ?? null;
  if (next === color) return;
  color = next;
  listeners.forEach((listener) => {
    listener();
  });
}

/** Nulo quando não se sabe: vale a cor escolhida para a roupa. */
export const cloudColor = () => color;

export function useCloudColor(): string | null {
  return useSyncExternalStore((listener) => {
    listeners.add(listener);
    return () => {
      listeners.delete(listener);
    };
  }, cloudColor);
}
