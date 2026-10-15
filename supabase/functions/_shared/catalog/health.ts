/**
 * Saúde da conexão com a fonte (Configurações → Saúde das conexões, ADR-017
 * item 8, ADR-041). Só três estados para o usuário; nada técnico.
 */

export type ConnectionStatus = 'available' | 'unconfigured' | 'unstable';

export interface HealthRecord {
  lastSuccessAt: string | null;
  lastFailureAt: string | null;
}

/** Falha mais recente que o último sucesso, nos últimos 30 minutos = instável. */
export const UNSTABLE_WINDOW_MS = 30 * 60 * 1000;

export function connectionStatus(
  configured: boolean,
  record: HealthRecord | null,
  now: number,
): ConnectionStatus {
  if (!configured) {
    return 'unconfigured';
  }
  const failure = record?.lastFailureAt ? Date.parse(record.lastFailureAt) : Number.NaN;
  if (Number.isNaN(failure) || now - failure > UNSTABLE_WINDOW_MS) {
    return 'available';
  }
  const success = record?.lastSuccessAt ? Date.parse(record.lastSuccessAt) : Number.NaN;
  return Number.isNaN(success) || failure > success ? 'unstable' : 'available';
}
