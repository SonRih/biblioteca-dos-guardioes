/**
 * XP e níveis (ADR-028, ADR-050). Tudo vem do servidor: o cliente só lê o
 * ledger e o nível, nunca escolhe valores.
 */

export interface XpProgress {
  totalXp: number;
  level: number;
  /** XP total exigido pelo nível atual. */
  levelXp: number;
  /** XP total exigido pelo próximo nível; `null` no último. */
  nextLevelXp: number | null;
}

/** Crédito, compensação (fonte na lixeira) ou restauração (saiu da lixeira). */
export type XpEventKind = 'GRANT' | 'COMPENSATION' | 'RESTORATION';

export interface XpHistoryEntry {
  id: string;
  ruleKey: string;
  /** Motivo legível da regra ("Jogo zerado"). */
  description: string;
  kind: XpEventKind;
  amount: number;
  sourceType: string;
  /** Jogo da fonte, quando houver (para o link). */
  userGameId: string | null;
  /** Título do jogo ou nome da lista; `null` se a fonte já foi expurgada. */
  label: string | null;
  createdAt: string;
}

/** Tamanho da página do histórico (a RPC aceita até 200). */
export const XP_HISTORY_PAGE = 50;

export const INITIAL_PROGRESS: XpProgress = { totalXp: 0, level: 1, levelXp: 0, nextLevelXp: 30 };

/** Quanto do nível atual já foi feito, para a barra. */
export function levelProgress(progress: XpProgress): {
  earned: number;
  needed: number | null;
  percent: number;
} {
  const earned = progress.totalXp - progress.levelXp;
  if (progress.nextLevelXp === null) {
    return { earned, needed: null, percent: 100 };
  }
  const needed = progress.nextLevelXp - progress.levelXp;
  return { earned, needed, percent: Math.min(100, Math.floor((earned / needed) * 100)) };
}

/** Frase do histórico, com o motivo e o que aconteceu com a fonte. */
export function xpEntryReason(entry: XpHistoryEntry): string {
  if (entry.ruleKey === 'LIBRARY_MILESTONE' && entry.label) {
    return entry.label;
  }
  const subject = entry.label ?? 'item removido';
  if (entry.kind === 'COMPENSATION') {
    return `${entry.description} · ${subject} foi para a lixeira`;
  }
  if (entry.kind === 'RESTORATION') {
    return `${entry.description} · ${subject} voltou da lixeira`;
  }
  return `${entry.description} · ${subject}`;
}

export function formatXp(amount: number): string {
  const sign = amount > 0 ? '+' : '−';
  return `${sign}${Math.abs(amount).toLocaleString('pt-BR')} XP`;
}
