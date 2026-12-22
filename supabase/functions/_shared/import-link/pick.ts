/**
 * Escolha do melhor candidato do IGDB para um título da biblioteca externa (ADR-065).
 * Puro e sem I/O. O resultado é sempre SUGESTÃO: o dono confirma (ADR-011 item 4).
 */
import {
  isBareCandidate,
  normalizeTitle,
  representsGame,
  sameGameTitle,
  stripEdition,
  titleSimilarity,
  titleVariants,
  yearOf,
} from '../catalog/matching.ts';
import type { MetadataCandidate } from '../catalog/types.ts';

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
    .filter((candidate) => representsGame(title, candidate))
    .map((candidate) => {
      // A edição no fim do título não muda o jogo ("Minecraft: Java Edition" = "Minecraft").
      const similarity = Math.max(
        titleSimilarity(title, candidate.title),
        titleSimilarity(stripEdition(title), stripEdition(candidate.title)) - 0.02,
      );
      const candidateYear = yearOf(candidate);
      let score = similarity;
      if (normalizeTitle(candidate.title) === wanted) {
        score += 0.2;
      } else if (sameGameTitle(title, candidate.title)) {
        score += 0.15;
      }
      if (year !== null && candidateYear !== null) {
        // Mesmo ano ajuda; perto (o PC sai depois do console) quase não pesa; longe pesa.
        const gap = Math.abs(candidateYear - year);
        score += gap === 0 ? 0.3 : gap <= 2 ? -0.03 : -0.15;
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
  // Sem ano e com homônimos de anos diferentes (Tomb Raider 1996 e 2013, Resident Evil 4 2005 e
  // 2023), qualquer escolha é chute: melhor sem sugestão, e o dono escolhe na lista (ADR-084).
  if (year === null && best && normalizeTitle(best.title) === wanted) {
    const years = new Set(
      scored
        .filter(
          (item) =>
            normalizeTitle(item.candidate.title) === wanted && !isBareCandidate(item.candidate),
        )
        .map((item) => yearOf(item.candidate))
        .filter((value) => value !== null),
    );
    if (years.size >= 2) {
      return null;
    }
  }
  return best
    ? {
        id: best.externalId,
        title: best.title,
        year: yearOf(best),
        coverUrl: best.coverUrl,
      }
    : null;
}

/**
 * Busca com o título e, se nada servir, com até 3 variações (sem a edição, sem o selo da
 * editora, número arábico ↔ romano). Cada variação custa uma busca a mais no IGDB, só quando a
 * anterior não sugeriu nada (Fase 14.5, ADR-082).
 */
export async function suggestWithVariants(
  title: string,
  year: number | null,
  search: (term: string) => Promise<MetadataCandidate[]>,
): Promise<IgdbSuggestion | null> {
  const first = pickSuggestion(title, year, await search(title));
  if (first) {
    return first;
  }
  for (const variant of titleVariants(title)) {
    const found = pickSuggestion(variant, year, await search(variant));
    if (found) {
      return found;
    }
  }
  return null;
}
