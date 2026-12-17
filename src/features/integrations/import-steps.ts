/** Página "Como importar sua biblioteca" (Fase 13E). */
export const IMPORT_GUIDE_PATH = '/ajuda/importar';

/** Passo atual: 1 escolher, 2 conectar, 3 procurando, 4 revisar, 5 pronto. */
export function importStep(overview: {
  hasAccounts: boolean;
  pending: number;
  imported: number;
  searching: number;
}): number {
  if (!overview.hasAccounts) return 1;
  if (overview.searching > 0) return 3;
  if (overview.pending > 0) return 4;
  if (overview.imported > 0) return 5;
  return 2;
}
