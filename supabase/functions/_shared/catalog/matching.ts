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
 * Expansões independentes (Marvel's Spider-Man: Miles Morales, Uncharted: The Lost Legacy) são
 * jogos próprios para quem as tem na biblioteca, mas o IGDB as marca como expansão. Com o título
 * normalizado idêntico, elas também representam o jogo (Fase 14.5, ADR-082).
 */
export function representsGame(title: string, candidate: MetadataCandidate): boolean {
  if (LINKABLE_KINDS.includes(candidate.kind)) {
    return true;
  }
  return candidate.kind === 'EXPANSION' && sameGameTitle(title, candidate.title);
}

/**
 * Edição comercial no fim do título ("Deluxe Edition", "GOTY", "Java Edition", "(PC)", "™"):
 * fora, sobra o nome do jogo. Nunca tira subtítulo de verdade ("Miles Morales").
 */
export function stripEdition(title: string): string {
  return title
    .replace(/[™®©]/g, '')
    .replace(/\s*\((?:pc|windows|steam|epic|gog|xbox|\d{4})\)\s*$/i, '')
    .replace(
      /\s*[-–—:]?\s*\b(?:game of the year|goty|definitive|complete|deluxe|digital deluxe|enhanced|ultimate|gold|premium|standard|special|anniversary|collector'?s|legendary|java|bedrock|windows 10|pc)(?:\s+edition)?\s*$/i,
      '',
    )
    .replace(/\s*[-–—:]\s*(?:edition|director'?s cut)\s*$/i, '')
    .replace(/\s+director'?s cut\s*$/i, '')
    .trim();
}

/** Mesmo jogo pelo título: igual depois de normalizar, ou igual tirando a edição dos dois lados. */
export function sameGameTitle(a: string, b: string): boolean {
  const left = normalizeTitle(a);
  const right = normalizeTitle(b);
  if (!left || !right) return false;
  if (left === right) return true;
  const strippedLeft = normalizeTitle(stripEdition(a));
  const strippedRight = normalizeTitle(stripEdition(b));
  return strippedLeft !== '' && strippedLeft === strippedRight;
}

const ROMAN: Record<string, string> = {
  '2': 'ii',
  '3': 'iii',
  '4': 'iv',
  '5': 'v',
  '6': 'vi',
  '7': 'vii',
  '8': 'viii',
  '9': 'ix',
};
const ARABIC = Object.fromEntries(Object.entries(ROMAN).map(([arabic, roman]) => [roman, arabic]));

/**
 * Outras formas do título para buscar quando a primeira não achou (Fase 14.5): sem a edição,
 * sem o selo da editora no começo ("Marvel's", "Tom Clancy's") e com o número trocado entre
 * arábico e romano. Nunca corta o subtítulo (isso trocaria o jogo). No máximo 3, sem repetir.
 */
export function titleVariants(title: string): string[] {
  const seen = new Set([normalizeTitle(title)]);
  const variants: string[] = [];
  const add = (value: string) => {
    const key = normalizeTitle(value);
    if (key && !seen.has(key)) {
      seen.add(key);
      variants.push(value.trim());
    }
  };
  const base = stripEdition(title);
  add(base);
  add(base.replace(/^(?:marvel'?s|tom clancy'?s|sid meier'?s|disney'?s|disney pixar'?s?)\s+/i, ''));
  const words = normalizeTitle(base).split(' ');
  if (words.some((word) => (ROMAN[word] ?? ARABIC[word]) !== undefined)) {
    add(words.map((word) => ROMAN[word] ?? ARABIC[word] ?? word).join(' '));
  }
  return variants.slice(0, 3);
}

/**
 * Sugestões de vínculo para um jogo manual: mesmo jogo pelo título (normalizado ou sem a edição)
 * e tipo que represente o jogo em si (não DLC, coletânea ou port; expansão independente com o
 * mesmo título vale). Com o ano informado, ele desempata ("Resident Evil 4" 2005 × 2023) e põe o
 * ano mais próximo primeiro; ano diferente não descarta (o PC costuma sair depois do console):
 * é sugestão, o dono confere. Lista vazia = nada a sugerir.
 */
export function linkSuggestions<T extends MetadataCandidate>(
  title: string,
  candidates: T[],
  year?: number,
): T[] {
  const exact = candidates.filter(
    (candidate) => sameGameTitle(title, candidate.title) && representsGame(title, candidate),
  );
  if (year !== undefined) {
    const sameYear = exact.filter((candidate) => yearOf(candidate) === year);
    if (sameYear.length > 0) {
      return sameYear;
    }
    const distance = (candidate: T) => {
      const candidateYear = yearOf(candidate);
      return candidateYear === null ? 50 : Math.abs(candidateYear - year);
    };
    return [...exact].sort((a, b) => distance(a) - distance(b));
  }
  return [...exact].sort(
    (a, b) => kindOrder(a.kind) - kindOrder(b.kind) || (yearOf(a) ?? 9999) - (yearOf(b) ?? 9999),
  );
}

function kindOrder(kind: GameKind): number {
  const index = LINKABLE_KINDS.indexOf(kind);
  return index >= 0 ? index : LINKABLE_KINDS.length;
}

const PRECISION_SCORE = { DAY: 3, MONTH: 2, YEAR: 1, UNKNOWN: 0 } as const;

/** Sem plataforma e sem data: entrada vazia da fonte (ex.: o "Hollow Knight Silksong" de 2021). */
export function isBareCandidate(
  candidate: Pick<MetadataCandidate, 'platformExternalIds' | 'firstRelease'>,
): boolean {
  return candidate.platformExternalIds.length === 0 && yearOf(candidate) === null;
}

/** Tem plataforma e ano: dá para reconhecer o jogo. */
function isCompleteCandidate(candidate: MetadataCandidate): boolean {
  return candidate.platformExternalIds.length > 0 && yearOf(candidate) !== null;
}

/** Quanto o candidato diz sobre o jogo: plataformas, capa e precisão da data. */
export function completeness(candidate: MetadataCandidate): number {
  return (
    (candidate.platformExternalIds.length > 0 ? 4 : 0) +
    (candidate.coverUrl ? 2 : 0) +
    PRECISION_SCORE[candidate.firstRelease.date ? candidate.firstRelease.precision : 'UNKNOWN']
  );
}

const mostComplete = <T extends MetadataCandidate>(list: T[]): T | undefined =>
  list.reduce<T | undefined>(
    (best, item) => (!best || completeness(item) > completeness(best) ? item : best),
    undefined,
  );

/**
 * Homônimos da fonte (14.3B, ADR-076): títulos iguais depois de normalizar viram um resultado só
 * quando só um deles é reconhecível (plataforma e ano). Fica o mais completo; os vazios vão para
 * "Edições e extras" dele. Dois jogos completos com o mesmo título (Resident Evil 4 de 2005 e o
 * remake de 2023) continuam separados. Por fim, quem não tem plataforma nem data vai para o fim.
 */
export function mergeHomonyms<T extends MetadataCandidate>(groups: Grouped<T>[]): Grouped<T>[] {
  const byTitle = new Map<string, Grouped<T>[]>();
  for (const group of groups) {
    const key = normalizeTitle(group.title);
    byTitle.set(key, [...(byTitle.get(key) ?? []), group]);
  }
  const absorbed = new Set<string>();
  const extra = new Map<string, T[]>();
  for (const list of byTitle.values()) {
    if (list.length < 2) {
      continue;
    }
    const complete = list.filter(isCompleteCandidate);
    const keep =
      complete.length > 0 ? complete : list.filter((item) => item === mostComplete(list));
    const host = mostComplete(keep);
    if (!host) {
      continue;
    }
    for (const group of list) {
      if (keep.includes(group)) {
        continue;
      }
      absorbed.add(group.externalId);
      const { children, ...self } = group;
      extra.set(host.externalId, [
        ...(extra.get(host.externalId) ?? []),
        self as unknown as T,
        ...children,
      ]);
    }
  }
  const merged = groups
    .filter((group) => !absorbed.has(group.externalId))
    .map((group) => ({
      ...group,
      children: [...group.children, ...(extra.get(group.externalId) ?? [])],
    }));
  return [
    ...merged.filter((group) => !isBareCandidate(group)),
    ...merged.filter((group) => isBareCandidate(group)),
  ];
}

/** No vínculo: havendo uma opção reconhecível, as vazias (sem plataforma e sem data) saem. */
export function preferRecognizable<T extends MetadataCandidate>(candidates: T[]): T[] {
  const recognizable = candidates.filter((candidate) => !isBareCandidate(candidate));
  return recognizable.length > 0 ? recognizable : candidates;
}

/** Distância de edição com troca de letras vizinhas (OSA): "knigth" → "knight" custa 1. */
function editDistance(a: string, b: string): number {
  const cols = b.length + 1;
  // Matriz (a.length + 1) × (b.length + 1) num vetor só; fora dos limites vale 0.
  const d = new Array<number>((a.length + 1) * cols).fill(0);
  const at = (i: number, j: number) => d[i * cols + j] ?? 0;
  for (let i = 0; i <= a.length; i += 1) d[i * cols] = i;
  for (let j = 0; j <= b.length; j += 1) d[j] = j;
  for (let i = 1; i <= a.length; i += 1) {
    for (let j = 1; j <= b.length; j += 1) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      let best = Math.min(at(i - 1, j) + 1, at(i, j - 1) + 1, at(i - 1, j - 1) + cost);
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) {
        best = Math.min(best, at(i - 2, j - 2) + 1);
      }
      d[i * cols + j] = best;
    }
  }
  return at(a.length, b.length);
}

/**
 * Semelhança tolerante a erro de digitação (0–1): compara o termo com o título inteiro e com o
 * começo do título do mesmo tamanho ("hollow knigth" ≈ "Hollow Knight: Silksong"). Só para a busca
 * de socorro, quando a fonte não achou nada com o termo exato (Fase 14.6E).
 */
export function typoSimilarity(term: string, title: string): number {
  const query = normalizeTitle(term);
  const candidate = normalizeTitle(title);
  if (!query || !candidate) {
    return 0;
  }
  const whole = 1 - editDistance(query, candidate) / Math.max(query.length, candidate.length);
  const head = candidate.slice(0, query.length);
  const prefix = 1 - editDistance(query, head) / Math.max(query.length, head.length);
  return Math.max(whole, prefix);
}

/** Semelhança mínima para mostrar um resultado da busca de socorro. */
export const TYPO_MIN_SIMILARITY = 0.8;

/**
 * Palavras do termo para a busca de socorro: as mais longas primeiro (4+ letras), no máximo 2.
 * Uma palavra digitada certo costuma bastar para a fonte trazer o jogo.
 */
export function typoSearchTerms(term: string): string[] {
  const words = [...new Set(normalizeTitle(term).split(' '))].filter((word) => word.length >= 4);
  if (words.length < 2) {
    return [];
  }
  return words.sort((a, b) => b.length - a.length).slice(0, 2);
}
