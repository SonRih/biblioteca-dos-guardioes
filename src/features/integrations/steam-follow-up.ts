import type { IntegrationsPort } from '../../domain/ports/integrations-port';

/** Intervalo mínimo entre duas sincronizações automáticas ao abrir o app (ADR-064). */
export const AUTO_SYNC_INTERVAL_MS = 24 * 60 * 60 * 1000;

/** Há mais de um dia (ou nunca) desde a última leitura? */
/** "10 anos", "1 ano" ou "8 meses": a idade da conta, sem inventar precisão. */
export function accountAge(createdAt: string, now: number): string {
  const created = new Date(createdAt).getTime();
  if (!Number.isFinite(created) || created > now) {
    return 'menos de 1 mês';
  }
  const months = Math.floor((now - created) / (30.4375 * 24 * 3600 * 1000));
  const years = Math.floor(months / 12);
  if (years >= 1) {
    return years === 1 ? '1 ano' : `${String(years)} anos`;
  }
  if (months >= 1) {
    return months === 1 ? '1 mês' : `${String(months)} meses`;
  }
  return 'menos de 1 mês';
}

export function autoSyncDue(lastSyncAt: string | null, now: number): boolean {
  if (!lastSyncAt) {
    return true;
  }
  const last = new Date(lastSyncAt).getTime();
  return Number.isNaN(last) || now - last >= AUTO_SYNC_INTERVAL_MS;
}

/**
 * Depois de ler a Steam, procura no IGDB os jogos novos (todos têm appid, então o vínculo exato
 * resolve a maioria). Lotes sequenciais, sem paralelismo; para ao acabar, ao ser limitado ou ao
 * perder o IGDB. O estado vive no servidor: o que sobrar continua na revisão. Só liga ao catálogo,
 * nada entra na biblioteca (ADR-065).
 */
export async function lookupNewSteamGames(
  integrations: IntegrationsPort,
  maxBatches = 40,
): Promise<'done' | 'partial'> {
  const accounts = await integrations.listAccounts();
  const steam = accounts.find((item) => item.source === 'STEAM' && item.status !== 'DISCONNECTED');
  if (!steam) {
    return 'done';
  }
  for (let batch = 0; batch < maxBatches; batch += 1) {
    const outcome = await integrations.igdbSearchBatch(steam.id);
    if (outcome.status !== 'ok') {
      return 'partial';
    }
    if (outcome.remaining === 0) {
      return 'done';
    }
    if (outcome.processed === 0) {
      return 'partial';
    }
  }
  return 'partial';
}
