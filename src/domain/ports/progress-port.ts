import type { Achievement } from '../progress/achievements';
import type { XpHistoryEntry, XpProgress } from '../progress/xp';

/**
 * Progresso pessoal (Fase 8, ADR-028): só leitura. O XP nasce no servidor
 * junto com cada escrita da jornada (ADR-050). Falhas são `LibraryFailure`.
 */
export interface ProgressPort {
  getProgress(): Promise<XpProgress>;
  /** Mais recentes primeiro; `before` pagina pelo `createdAt` do último. */
  listHistory(before?: string): Promise<XpHistoryEntry[]>;
  /** Medalhas ativas com tiers, desbloqueios e o valor atual (ADR-051). */
  listAchievements(): Promise<Achievement[]>;
}
