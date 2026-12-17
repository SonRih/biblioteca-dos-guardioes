import type { IntegrationsPort } from '../../domain/ports/integrations-port';

/** Intervalo mínimo entre duas sincronizações automáticas ao abrir o app (ADR-064). */
export const AUTO_SYNC_INTERVAL_MS = 24 * 60 * 60 * 1000;

/** Há mais de um dia (ou nunca) desde a última leitura? */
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
