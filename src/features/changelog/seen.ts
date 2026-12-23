import { CHANGELOG } from './entries';

/**
 * Última novidade vista, só neste aparelho (estado de interface, sem banco): marca o ponto em
 * "Novidades" até a pessoa abrir a página. Sem armazenamento disponível, nada é marcado.
 */
const KEY = 'bdg:novidades-vistas';

export const latestChange = (): string | null => CHANGELOG[0]?.date ?? null;

export function hasUnseenChanges(): boolean {
  const latest = latestChange();
  if (!latest) {
    return false;
  }
  try {
    const seen = window.localStorage.getItem(KEY);
    return seen === null || seen < latest;
  } catch {
    return false;
  }
}

export function markChangesSeen(): void {
  const latest = latestChange();
  if (!latest) {
    return;
  }
  try {
    window.localStorage.setItem(KEY, latest);
  } catch {
    // Navegador sem armazenamento: o ponto continua, sem prejuízo.
  }
}
