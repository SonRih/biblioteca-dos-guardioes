import { z } from 'zod';

import type { Visibility } from '../account/types';
import {
  TRACKING_MODES,
  USER_GAME_STATUSES,
  type DatePrecision,
  type HoldReason,
  type TrackingMode,
  type UserGameStatus,
} from './types';
import { matchesPlatformFilter } from './platforms';
import { consolidatedRating } from './rating';

/** Um jogo da biblioteca, como a RPC my_library devolve. */
export interface LibraryItem {
  userGameId: string;
  gameId: string;
  title: string;
  coverUrl: string | null;
  bannerUrl: string | null;
  firstRelease: { date: string | null; precision: DatePrecision };
  isManual: boolean;
  status: UserGameStatus;
  holdReason: HoldReason | null;
  statusNote: string | null;
  statusChangedAt: string;
  trackingMode: TrackingMode;
  featuredSlot: number | null;
  favorite: boolean;
  rating: number | null;
  /** Média das notas das conclusões (derivada, 14.2B) e quantas têm nota. */
  completionRatingAvg: number | null;
  completionRatingCount: number;
  /** 0–100 declarado; só exibição, nunca usado para inferir status. */
  progressPercent: number | null;
  visibility: Visibility;
  platformIds: string[];
  genreIds: string[];
  completionCount: number;
  playtimeSeconds: number;
  lastSessionOn: string | null;
  lastActivityAt: string;
  createdAt: string;
  /** Data da conclusão mais recente com data conhecida (14.6, ordenar por conclusão). */
  lastCompletedOn?: string | null;
  /** Nota 10+ (ADR-085): selo de jogo especial, só com nota 10. */
  masterpiece?: boolean;
}

/** Nota do jogo ou, sem ela, a média das conclusões (Fase 14.2B). */
export function itemRating(
  item: Pick<LibraryItem, 'rating' | 'completionRatingAvg' | 'completionRatingCount'>,
): number | null {
  return (
    consolidatedRating(item.rating, item.completionRatingAvg, item.completionRatingCount)?.value ??
    null
  );
}

export const LIBRARY_SORTS = [
  'titulo',
  'adicionado',
  'conclusao',
  'atividade',
  'tempo',
  'nota',
] as const;
export type LibrarySort = (typeof LIBRARY_SORTS)[number];

/**
 * Filtros da biblioteca na URL (ADR-023: search params validados com Zod).
 * Valor inválido vira o padrão em vez de quebrar a página.
 */
export const libraryFiltersSchema = z.object({
  status: z.enum(USER_GAME_STATUSES).optional().catch(undefined),
  plataforma: z.string().max(64).optional().catch(undefined),
  genero: z.string().max(64).optional().catch(undefined),
  modo: z.enum(TRACKING_MODES).optional().catch(undefined),
  favoritos: z.literal('1').optional().catch(undefined),
  /** Id de uma lista pessoal (Fase 7A). */
  lista: z.string().max(64).optional().catch(undefined),
  /** "Sem preço informado" (Fase 8.5C): jogos sem nenhuma compra registrada. */
  preco: z.literal('sem').optional().catch(undefined),
  q: z.string().trim().max(100).optional().catch(undefined),
  ordem: z.enum(LIBRARY_SORTS).default('titulo').catch('titulo'),
  ver: z.enum(['grade', 'compacta', 'lista']).default('grade').catch('grade'),
});

export type LibraryFilters = z.output<typeof libraryFiltersSchema>;

export function parseLibraryFilters(params: URLSearchParams): LibraryFilters {
  return libraryFiltersSchema.parse(Object.fromEntries(params.entries()));
}

const NO_FAMILIES: ReadonlyMap<string, string> = new Map();

function normalize(value: string): string {
  return value
    .normalize('NFD')
    .replace(/\p{Diacritic}/gu, '')
    .toLowerCase();
}

/** Filtros que não são status (os contadores por status usam estes). */
/**
 * `members`: jogos da lista escolhida em `lista` (sem ela carregada, nada passa).
 * `priced`: jogos com compra (sem eles carregados, "Sem preço" não mostra nada).
 */
export function applyNonStatusFilters(
  items: LibraryItem[],
  filters: LibraryFilters,
  members?: ReadonlySet<string>,
  priced?: ReadonlySet<string>,
  families?: ReadonlyMap<string, string>,
): LibraryItem[] {
  const query = filters.q ? normalize(filters.q) : '';
  return items.filter(
    (item) =>
      (!filters.plataforma ||
        matchesPlatformFilter(item.platformIds, filters.plataforma, families ?? NO_FAMILIES)) &&
      (!filters.genero || item.genreIds.includes(filters.genero)) &&
      (!filters.modo || item.trackingMode === filters.modo) &&
      (!filters.favoritos || item.favorite) &&
      (!filters.lista || (members?.has(item.userGameId) ?? false)) &&
      (!filters.preco || (priced ? !priced.has(item.userGameId) : false)) &&
      (!query || normalize(item.title).includes(query)),
  );
}

const COMPARATORS: Record<LibrarySort, (a: LibraryItem, b: LibraryItem) => number> = {
  adicionado: (a, b) => b.createdAt.localeCompare(a.createdAt),
  titulo: (a, b) => a.title.localeCompare(b.title, 'pt-BR'),
  // Mais recente primeiro; sem conclusão (ou sem data) vai para o fim.
  conclusao: (a, b) => (b.lastCompletedOn ?? '').localeCompare(a.lastCompletedOn ?? ''),
  atividade: (a, b) => b.lastActivityAt.localeCompare(a.lastActivityAt),
  tempo: (a, b) => b.playtimeSeconds - a.playtimeSeconds,
  // Sem nota vai para o fim.
  nota: (a, b) => (itemRating(b) ?? -1) - (itemRating(a) ?? -1),
};

export function filterAndSort(
  items: LibraryItem[],
  filters: LibraryFilters,
  members?: ReadonlySet<string>,
  priced?: ReadonlySet<string>,
  families?: ReadonlyMap<string, string>,
): LibraryItem[] {
  return applyNonStatusFilters(items, filters, members, priced, families)
    .filter((item) => !filters.status || item.status === filters.status)
    .sort((a, b) => COMPARATORS[filters.ordem](a, b) || a.title.localeCompare(b.title, 'pt-BR'));
}

export function countByStatus(items: LibraryItem[]): Record<UserGameStatus, number> {
  const counts = Object.fromEntries(USER_GAME_STATUSES.map((status) => [status, 0])) as Record<
    UserGameStatus,
    number
  >;
  for (const item of items) {
    counts[item.status] += 1;
  }
  return counts;
}

/** Primeira posição secundária livre (2–4); se todas ocupadas, a 4. */
export function nextSecondarySlot(items: LibraryItem[]): number {
  const taken = new Set(items.map((item) => item.featuredSlot));
  return [2, 3, 4].find((slot) => !taken.has(slot)) ?? 4;
}

/** Data local (YYYY-MM-DD) de um instante, para comparar com `lastSessionOn`. */
const dayOf = (iso: string) => iso.slice(0, 10);

/**
 * "Continuar jogando" (Fase 8.5B): os jogos `PLAYING`, do mais recente para o
 * mais antigo pela última sessão; sem sessão, pela última mudança de status.
 * Empate: o status mudado por último primeiro, depois o título.
 */
export function continuePlaying(items: LibraryItem[]): LibraryItem[] {
  const key = (item: LibraryItem) => item.lastSessionOn ?? dayOf(item.statusChangedAt);
  return items
    .filter((item) => item.status === 'PLAYING')
    .sort(
      (a, b) =>
        key(b).localeCompare(key(a)) ||
        b.statusChangedAt.localeCompare(a.statusChangedAt) ||
        a.title.localeCompare(b.title, 'pt-BR'),
    );
}

/** Jogo principal do Início: o destaque no slot 1, se houver. */
export function mainMission(items: LibraryItem[]): LibraryItem | null {
  return items.find((item) => item.featuredSlot === 1) ?? null;
}

/**
 * Faixa "Continuar jogando" do Início unificado (Fase 9A): os outros destaques
 * (pelo slot) e depois os demais `PLAYING` (como em `continuePlaying`), sem o
 * jogo principal e sem repetir ninguém.
 */
export function homeStrip(items: LibraryItem[]): LibraryItem[] {
  const featured = items
    .filter((item) => item.featuredSlot !== null && item.featuredSlot !== 1)
    .sort((a, b) => (a.featuredSlot ?? 0) - (b.featuredSlot ?? 0));
  const seen = new Set(featured.map((item) => item.userGameId));
  const playing = continuePlaying(items).filter(
    (item) => item.featuredSlot !== 1 && !seen.has(item.userGameId),
  );
  return [...featured, ...playing];
}

/** Sugestões para o próximo jogo quando nada está em andamento: o backlog, os mais antigos primeiro. */
export function backlogSuggestions(items: LibraryItem[], limit = 3): LibraryItem[] {
  return items
    .filter((item) => item.status === 'BACKLOG')
    .sort((a, b) => a.statusChangedAt.localeCompare(b.statusChangedAt))
    .slice(0, limit);
}

/** Jogos da biblioteca cujo título contém o termo (sem acento, sem caixa). */
export function findOwnedByTitle(items: LibraryItem[], term: string): LibraryItem[] {
  const query = normalize(term.trim());
  if (query.length < 2) {
    return [];
  }
  return items
    .filter((item) => normalize(item.title).includes(query))
    .sort((a, b) => a.title.localeCompare(b.title, 'pt-BR'));
}

/** Nomes (ordenados) das plataformas/lojas em que o jogo está. */
export function ownedPlatformNames(
  item: Pick<LibraryItem, 'platformIds'>,
  platformNames: ReadonlyMap<string, string>,
): string[] {
  return item.platformIds
    .flatMap((id) => platformNames.get(id) ?? [])
    .sort((a, b) => a.localeCompare(b, 'pt-BR'));
}

/** Contagem de jogos por plataforma/loja (uma entrada por jogo). */
export function countByPlatform(
  items: LibraryItem[],
  families: ReadonlyMap<string, string> = NO_FAMILIES,
): Map<string, number> {
  const counts = new Map<string, number>();
  for (const item of items) {
    // Cada console conta para si e para a família dele ("PlayStation" inclui o PS2).
    const ids = new Set(item.platformIds.flatMap((id) => [id, families.get(id) ?? id]));
    for (const id of ids) {
      counts.set(id, (counts.get(id) ?? 0) + 1);
    }
  }
  return counts;
}

/** "Você já tem este jogo na GOG e na Steam." (aviso de repetido, Fase 11C). */
export function ownershipNotice(names: string[]): string {
  if (names.length === 0) {
    return 'Você já tem este jogo na sua biblioteca.';
  }
  const list =
    names.length === 1
      ? (names[0] ?? '')
      : `${names.slice(0, -1).join(', ')} e ${names[names.length - 1] ?? ''}`;
  return `Você já tem este jogo na ${list}.`;
}
