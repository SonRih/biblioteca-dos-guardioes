import { useSyncExternalStore } from 'react';

/**
 * A nuvem do Feiticeiro das Tempestades (ADR-106) tem a cor do gênero do último jogo zerado. Quem
 * carrega o guarda-roupa avisa o gênero; os desenhos leem daqui, sem buscar nada.
 */
const COLORS: Record<string, string> = {
  'role-playing-rpg': '#8a5fd0',
  adventure: '#3f9a6a',
  shooter: '#d2553f',
  racing: '#e0862c',
  platform: '#3fa8d8',
  puzzle: '#d06fb0',
  strategy: '#5a74c8',
  simulator: '#6fa04a',
  fighting: '#c8403a',
  sport: '#3fae8a',
  indie: '#c79ad8',
  'hack-and-slash-beat-em-up': '#a8344a',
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
