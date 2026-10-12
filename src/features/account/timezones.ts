const FALLBACK = 'America/Sao_Paulo';

/** Fuso do navegador (IANA). O banco valida contra a lista do servidor. */
export function detectTimezone(): string {
  try {
    return Intl.DateTimeFormat().resolvedOptions().timeZone || FALLBACK;
  } catch {
    return FALLBACK;
  }
}

/** Lista IANA do navegador, sempre incluindo o valor atual e UTC. */
export function listTimezones(current?: string): string[] {
  let zones: string[];
  try {
    zones = Intl.supportedValuesOf('timeZone');
  } catch {
    zones = [FALLBACK];
  }
  const all = new Set([...zones, 'UTC', ...(current ? [current] : [])]);
  return [...all].sort((a, b) => a.localeCompare(b));
}
