/**
 * Escolha do melhor candidato do IGDB para um título da biblioteca externa (ADR-065).
 * Puro e sem I/O. O resultado é sempre SUGESTÃO: o dono confirma (ADR-011 item 4).
 */
import { isBareCandidate, normalizeTitle, titleSimilarity, yearOf } from '../catalog/matching.ts';
import type { GameKind, MetadataCandidate } from '../catalog/types.ts';

/** Tipos que podem representar o jogo da biblioteca (não DLC, edição, coletânea ou port). */
const SUGGESTABLE_KINDS: readonly GameKind[] = ['MAIN', 'REMAKE', 'REMASTER'];

/** Id da plataforma PC (Windows) no IGDB: desempata a favor de quem sai no PC. */
export const IGDB_PC_PLATFORM = 6;

/** Semelhança mínima de título para sugerir (abaixo disso, melhor "sem par" que um palpite ruim). */
export const MIN_TITLE_SIMILARITY = 0.85;

/** O que o app mostra do candidato (nunca o jogo inteiro: ele só entra no catálogo no aceite). */
export interface IgdbSuggestion {
  id: string;
  title: string;
  year: number | null;
  coverUrl: string | null;
}

export function pickSuggestion(
  title: string,
  year: number | null,
  candidates: MetadataCandidate[],
): IgdbSuggestion | null {
  const wanted = normalizeTitle(title);
  if (!wanted) {
    return null;
  }
  const scored = candidates
    .filter((candidate) => SUGGESTABLE_KINDS.includes(candidate.kind))
    .map((candidate) => {
      const similarity = titleSimilarity(title, candidate.title);
      const candidateYear = yearOf(candidate);
      let score = similarity;
      if (normalizeTitle(candidate.title) === wanted) {
        score += 0.2;
      }
      if (year !== null && candidateYear !== null) {
        score += candidateYear === year ? 0.3 : -0.15;
      }
      if (candidate.platformExternalIds.includes(IGDB_PC_PLATFORM)) {
        score += 0.05;
      }
      // Entrada vazia da fonte (sem plataforma e sem data) perde para o homônimo completo (14.3B).
      if (isBareCandidate(candidate)) {
        score -= 0.3;
      }
      // Original antes de remake/remaster quando o resto empata.
      if (candidate.kind === 'MAIN') {
        score += 0.01;
      }
      return { candidate, similarity, score };
    })
    .filter((item) => item.similarity >= MIN_TITLE_SIMILARITY)
    .sort(
      (a, b) =>
        b.score - a.score ||
        (yearOf(a.candidate) ?? 9999) - (yearOf(b.candidate) ?? 9999) ||
        a.candidate.externalId.localeCompare(b.candidate.externalId),
    );
  const best = scored[0]?.candidate;
  return best
    ? {
        id: best.externalId,
        title: best.title,
        year: yearOf(best),
        coverUrl: best.coverUrl,
      }
    : null;
}
