/**
 * Matching de títulos (ADR-011 item 4): ordena candidatos e sugere vínculos.
 * Nunca decide sozinho: o resultado vira **sugestão** e o usuário confirma.
 */
import { NESTED_KINDS, type GameKind, type MetadataCandidate } from './types.ts';

/**
 * Mesmo resultado de `private.normalize_title` no banco: minúsculas, sem
 * acento, sem apóstrofo, pontuação vira espaço, espaços colapsados.
 */
export function normalizeTitle(title: string): string {
  return title
    .normalize('NFD')
    .replace(/\p{M}/gu, '')
    .toLowerCase()
    .replace(/['’‘`´]/g, '')
    .replace(/[\p{P}\p{S}]/gu, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function tokens(normalized: string): string[] {
  return normalized.split(' ').filter(Boolean);
}

/**
 * Semelhança entre o termo e o título (0–1; 1 só quando os títulos
 * normalizados são iguais). Cobre o termo inteiro e pune palavras a mais:
 * "The Crew" fica longe de "The Crew Motorfest". A última palavra do termo
 * vale como prefixo (o usuário ainda está digitando).
 */
export function titleSimilarity(term: string, title: string): number {
  const query = normalizeTitle(term);
  const candidate = normalizeTitle(title);
  if (!query || !candidate) {
    return 0;
  }
  if (query === candidate) {
    return 1;
  }
  const queryTokens = tokens(query);
  const candidateTokens = tokens(candidate);
  const remaining = [...candidateTokens];
  let hits = 0;
  queryTokens.forEach((token, index) => {
    const exact = remaining.indexOf(token);
    if (exact >= 0) {
      remaining.splice(exact, 1);
      hits += 1;
      return;
    }
    const isLast = index === queryTokens.length - 1;
    const prefix = isLast ? remaining.findIndex((other) => other.startsWith(token)) : -1;
    if (prefix >= 0) {
      remaining.splice(prefix, 1);
      hits += 0.8;
    }
  });
  const coverage = hits / queryTokens.length;
  const precision = hits / candidateTokens.length;
  return Math.round((0.65 * coverage + 0.35 * precision) * 0.99 * 1000) / 1000;
}

const KIND_WEIGHT: Record<GameKind, number> = {
  MAIN: 0.1,
  REMAKE: 0.08,
  REMASTER: 0.06,
  EDITION: 0,
  PORT: 0,
  BUNDLE: -0.05,
  EXPANSION: -0.05,
  DLC: -0.1,
  OTHER: -0.1,
};

export function yearOf(candidate: Pick<MetadataCandidate, 'firstRelease'>): number | null {
  const { date, precision } = candidate.firstRelease;
  return date && precision !== 'UNKNOWN' ? Number(date.slice(0, 4)) : null;
}

/** Pontuação de relevância para a busca (título, tipo e ano quando informado). */
export function relevance(term: string, candidate: MetadataCandidate, year?: number): number {
  let score = titleSimilarity(term, candidate.title) + KIND_WEIGHT[candidate.kind];
  const candidateYear = yearOf(candidate);
  if (year !== undefined && candidateYear !== null) {
    score += candidateYear === year ? 0.2 : -0.1;
  }
  return Math.round(score * 1000) / 1000;
}

export interface Ranked<T> {
  item: T;
  score: number;
}

/** Mais relevantes primeiro; empate: título, depois o lançamento mais antigo. */
export function rankCandidates<T extends MetadataCandidate>(
  term: string,
  candidates: T[],
  year?: number,
): Ranked<T>[] {
  return candidates
    .map((item) => ({ item, score: relevance(term, item, year) }))
    .sort(
      (a, b) =>
        b.score - a.score ||
        a.item.title.localeCompare(b.item.title) ||
        (yearOf(a.item) ?? 9999) - (yearOf(b.item) ?? 9999),
    );
}

export type Grouped<T> = T & { children: T[] };

/**
 * Edições, DLCs, expansões e ports ficam sob o jogo de origem quando ele está
 * nos resultados (doc 07: não poluir a busca). Remakes e remasters são jogos
 * próprios e continuam no primeiro nível, com a referência ao original.
 * A ordem de entrada é preservada.
 */
export function groupUnderParents<T extends MetadataCandidate>(candidates: T[]): Grouped<T>[] {
  const present = new Set(candidates.map((candidate) => candidate.externalId));
  const children = new Map<string, T[]>();
  const top: T[] = [];
  for (const candidate of candidates) {
    const parentId = candidate.parent?.externalId;
    if (
      parentId &&
      parentId !== candidate.externalId &&
      present.has(parentId) &&
      NESTED_KINDS.includes(candidate.kind)
    ) {
      children.set(parentId, [...(children.get(parentId) ?? []), candidate]);
    } else {
      top.push(candidate);
    }
  }
  // Neto (DLC de uma edição) sobe para o mesmo grupo: um só nível de aninhamento.
  const placed = new Set<string>();
  const collect = (parentId: string): T[] =>
    (children.get(parentId) ?? []).flatMap((child) => {
      if (placed.has(child.externalId)) {
        return [];
      }
      placed.add(child.externalId);
      return [child, ...collect(child.externalId)];
    });
  const result: Grouped<T>[] = top.map((candidate) => {
    placed.add(candidate.externalId);
    return { ...candidate, children: collect(candidate.externalId) };
  });
  // Ciclo de pais na fonte (dado inconsistente): ninguém some da busca.
  for (const candidate of candidates) {
    if (!placed.has(candidate.externalId)) {
      placed.add(candidate.externalId);
      result.push({ ...candidate, children: [] });
    }
  }
  return result;
}

/** Tipos que podem representar o mesmo jogo que um cadastro manual. */
const LINKABLE_KINDS: readonly GameKind[] = ['MAIN', 'REMAKE', 'REMASTER'];

/**
 * Sugestões de vínculo para um jogo manual: só título normalizado idêntico e
 * tipo que represente o jogo em si (não DLC, edição, coletânea ou port).
 * Com o ano informado, ele desempata ("Resident Evil 4" 2005 × 2023); sem
 * ano, devolve as opções e o usuário escolhe. Lista vazia = nada a sugerir.
 */
export function linkSuggestions<T extends MetadataCandidate>(
  title: string,
  candidates: T[],
  year?: number,
): T[] {
  const wanted = normalizeTitle(title);
  const exact = candidates.filter(
    (candidate) =>
      normalizeTitle(candidate.title) === wanted && LINKABLE_KINDS.includes(candidate.kind),
  );
  if (year !== undefined) {
    const sameYear = exact.filter((candidate) => yearOf(candidate) === year);
    if (sameYear.length > 0) {
      return sameYear;
    }
    // Ano diferente de todos: não é o mesmo jogo com segurança.
    return exact.filter((candidate) => yearOf(candidate) === null);
  }
  return [...exact].sort(
    (a, b) =>
      LINKABLE_KINDS.indexOf(a.kind) - LINKABLE_KINDS.indexOf(b.kind) ||
      (yearOf(a) ?? 9999) - (yearOf(b) ?? 9999),
  );
}
