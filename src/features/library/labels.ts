import { releaseYear, type ExternalCandidate, type GameKind } from '../../domain/catalog/types';
import type {
  HoldReason,
  PartialDate,
  TrackingMode,
  UserGameStatus,
} from '../../domain/library/types';

/** Rótulos em PT-BR, na linguagem pessoal do doc 03. */
export const STATUS_LABELS: Record<UserGameStatus, string> = {
  BACKLOG: 'Na fila',
  PLAYING: 'Jogando',
  ON_HOLD: 'Pausado',
  DROPPED: 'Abandonado',
  COMPLETED: 'Concluído',
};

export const HOLD_REASON_LABELS: Record<HoldReason, string> = {
  WAITING_GROUP: 'Aguardando o grupo',
  WAITING_CONTENT: 'Aguardando atualização ou DLC',
  TAKING_BREAK: 'Dando um tempo',
  OTHER: 'Outro motivo',
};

export const TRACKING_LABELS: Record<TrackingMode, { label: string; hint: string }> = {
  STORY: { label: 'Com final', hint: 'Jogos que você zera (e pode rejogar).' },
  OPEN_ENDED: {
    label: 'Contínuo',
    hint: 'Jogos sem fim definido: multijogador, sandbox, serviço.',
  },
};

export const RELATION_LABELS: Record<string, string> = {
  REMAKE_OF: 'remake',
  REMASTER_OF: 'remaster',
  PORT_OF: 'versão',
  EDITION_OF: 'edição',
  SEQUEL_OF: 'sequência',
};

/**
 * "Pausado · Aguardando o grupo" ou só o status. Jogando com conclusão
 * anterior vira "Rejogando" (derivado, ADR-013: nada armazenado).
 */
export function statusText(item: {
  status: UserGameStatus;
  holdReason: HoldReason | null;
  completionCount?: number;
}): string {
  if (item.status === 'PLAYING' && (item.completionCount ?? 0) > 0) {
    return 'Rejogando';
  }
  return item.holdReason
    ? `${STATUS_LABELS[item.status]} · ${HOLD_REASON_LABELS[item.holdReason]}`
    : STATUS_LABELS[item.status];
}

/** Tipo do título vindo do catálogo externo (jogo principal não leva selo). */
export const KIND_LABELS: Record<GameKind, string | null> = {
  MAIN: null,
  REMAKE: 'Remake',
  REMASTER: 'Remaster',
  EDITION: 'Edição',
  DLC: 'DLC',
  EXPANSION: 'Expansão',
  BUNDLE: 'Coletânea',
  PORT: 'Versão',
  OTHER: 'Outro',
};

/** Atribuição exigida pelos termos do IGDB (ADR-041 §8). */
export const IGDB_ATTRIBUTION = { label: 'IGDB.com', url: 'https://www.igdb.com' } as const;

/** Nome acessível único: títulos se repetem (RE4 de 2005 e de 2023). */
export function candidateLabel(candidate: Pick<ExternalCandidate, 'title' | 'firstRelease'>) {
  const year = releaseYear(candidate.firstRelease);
  return year ? `${candidate.title} (${String(year)})` : candidate.title;
}

/** Ano de lançamento para listas de busca ("" sem data). */
export function yearOf(release: PartialDate): string {
  return release.date && release.precision !== 'UNKNOWN' ? release.date.slice(0, 4) : '';
}
