import { z } from 'zod';

import type { Visibility } from '../account/types';

/**
 * Listas pessoais (Fase 7A, ADR-047): só organização. Nada aqui muda status
 * ou jornada (ADR-012).
 */
export interface Collection {
  id: string;
  name: string;
  description: string | null;
  visibility: Visibility;
  sortOrder: number;
  /** Capa escolhida; nula = colagem das 4 primeiras capas. */
  coverUserGameId: string | null;
  /** Jogos na ordem manual. */
  userGameIds: string[];
  createdAt: string;
}

/** Jogo de uma lista que o dono ainda não tem (ADR-113). */
export interface WantedGame {
  id: string;
  collectionId: string;
  gameId: string;
  title: string;
  coverUrl: string | null;
  year: number | null;
}

export const collectionInputSchema = z.object({
  name: z.string().trim().min(1, 'Dê um nome à lista.').max(80, 'Use no máximo 80 caracteres.'),
  description: z
    .string()
    .trim()
    .max(500, 'Use no máximo 500 caracteres.')
    .transform((value) => (value === '' ? null : value)),
});
export type CollectionInput = z.output<typeof collectionInputSchema>;

/**
 * Sugestões do estado vazio (doc 16, nomes humanos). Só viram listas se o
 * usuário escolher. O ano entra no "Meu AAAA".
 */
export function collectionSuggestions(year: number): { name: string; description: string }[] {
  return [
    { name: 'No radar', description: 'Jogos que chamaram sua atenção.' },
    { name: 'Dando uma pausa', description: 'Para voltar quando der vontade.' },
    { name: 'Me salve', description: 'Os que você sempre volta para jogar.' },
    { name: 'Jogos para jogar com a squad', description: 'Co-op e partidas com a galera.' },
    { name: `Meu ${String(year)}`, description: `O que marcou o seu ${String(year)}.` },
  ];
}

/** Move o item `index` em `delta` posições (teclado e botões). Fora dos limites: igual. */
export function moveItem<T>(items: readonly T[], index: number, delta: number): T[] {
  const target = index + delta;
  if (index < 0 || index >= items.length || target < 0 || target >= items.length) {
    return [...items];
  }
  const next = [...items];
  const [item] = next.splice(index, 1);
  next.splice(target, 0, item as T);
  return next;
}

/** Arrastar: tira de `from` e põe na posição `to`. */
export function moveTo<T>(items: readonly T[], from: number, to: number): T[] {
  return moveItem(items, from, to - from);
}

/** Capas da colagem: a escolhida, ou as 4 primeiras com capa. */
export function coverUrls(
  collection: Pick<Collection, 'coverUserGameId' | 'userGameIds'>,
  coverOf: (userGameId: string) => string | null | undefined,
): string[] {
  if (collection.coverUserGameId) {
    const chosen = coverOf(collection.coverUserGameId);
    if (chosen) {
      return [chosen];
    }
  }
  return collection.userGameIds
    .map(coverOf)
    .filter((url): url is string => Boolean(url))
    .slice(0, 4);
}
