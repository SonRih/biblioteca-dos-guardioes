import type { PlaytimeEntry, PlaytimeSource } from './types';

/** Fontes que vêm de integração (tudo menos o total manual). */
const INTEGRATION_SOURCES: readonly PlaytimeSource[] = [
  'STEAM',
  'GOG',
  'EPIC',
  'PLAYNITE',
  'OTHER',
];

export function isIntegrationSource(source: PlaytimeEntry['source']): boolean {
  return (INTEGRATION_SOURCES as readonly string[]).includes(source);
}

/** Total = Σ das linhas incluídas (sessões + último snapshot de cada fonte). */
export function playtimeTotal(entries: readonly PlaytimeEntry[]): number {
  return entries.reduce((sum, entry) => sum + (entry.included ? entry.totalSeconds : 0), 0);
}

/**
 * Possível dupla contagem (ADR-016 §6): uma fonte de integração entra no total
 * junto com o total manual ou com sessões. Só avisa; nada é desmarcado sozinho.
 */
export function hasDoubleCountRisk(entries: readonly PlaytimeEntry[]): boolean {
  const included = entries.filter((entry) => entry.included && entry.totalSeconds > 0);
  const integration = included.some((entry) => isIntegrationSource(entry.source));
  const declared = included.some(
    (entry) => entry.source === 'MANUAL' || entry.source === 'SESSIONS',
  );
  return integration && declared;
}

/**
 * Novas preferências ao marcar/desmarcar uma fonte: desmarcar vai para
 * `excluded`; marcar uma agregadora excluída automaticamente vai para `forced`.
 */
export function toggleSource(
  entry: PlaytimeEntry,
  excluded: readonly PlaytimeSource[],
  forced: readonly PlaytimeSource[],
): { excluded: PlaytimeSource[]; forced: PlaytimeSource[] } {
  if (entry.source === 'SESSIONS') {
    return { excluded: [...excluded], forced: [...forced] };
  }
  const source = entry.source;
  const without = (list: readonly PlaytimeSource[]) => list.filter((item) => item !== source);
  if (entry.included) {
    return { excluded: [...without(excluded), source], forced: without(forced) };
  }
  return {
    excluded: without(excluded),
    forced: entry.autoExcluded ? [...without(forced), source] : without(forced),
  };
}

/** Horas e minutos digitados → segundos (null se inválido). */
export function parseDuration(hours: string, minutes: string): number | null {
  const h = hours.trim() === '' ? 0 : Number(hours);
  const m = minutes.trim() === '' ? 0 : Number(minutes);
  if (!Number.isInteger(h) || !Number.isInteger(m) || h < 0 || m < 0 || m > 59 || h > 100_000) {
    return null;
  }
  const total = h * 3600 + m * 60;
  return total <= 360_000_000 ? total : null;
}
