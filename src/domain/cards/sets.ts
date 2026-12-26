import { franchiseProgress, type Franchise } from '../stats/franchises';
import { itemRating, type LibraryItem } from '../library/library';

/**
 * Páginas do álbum (ADR-102): uma por franquia e uma por gênero. Tudo derivado: comprar outro jogo da
 * franquia pode reabrir a página, como apagar uma conclusão tira a carta.
 */
export interface SetSlot {
  title: string;
  coverUrl: string | null;
  userGameId: string | null;
  done: boolean;
}

export interface CardSet {
  key: string;
  kind: 'FRANQUIA' | 'GENERO';
  name: string;
  /** Prata: tudo o que a pessoa tem da franquia, ou 9 do gênero. Ouro: a franquia inteira, ou 27. */
  tier: 'PRATA' | 'OURO' | null;
  done: number;
  /** Quantos zerados para o próximo prêmio; nulo com o ouro na mão. */
  goal: number | null;
  slots: SetSlot[];
}

export const GENRE_SILVER = 9;
export const GENRE_GOLD = 27;

function franchiseSet(franchise: Franchise): CardSet | null {
  const { total, owned, completed } = franchiseProgress(franchise);
  if (total < 2 || completed === 0) return null;
  const tier = completed === total ? 'OURO' : owned >= 2 && completed === owned ? 'PRATA' : null;
  return {
    key: `franquia-${franchise.id}`,
    kind: 'FRANQUIA',
    name: franchise.name,
    tier,
    done: completed,
    // Com um jogo só na biblioteca, a prata pede o segundo.
    goal: tier === 'OURO' ? null : tier === 'PRATA' ? total : Math.max(2, owned),
    slots: [...franchise.members]
      .sort((a, b) => (a.release_year ?? 9999) - (b.release_year ?? 9999))
      .map((member) => ({
        title: member.title,
        coverUrl: member.cover_url,
        userGameId: member.user_game_id,
        done: member.completed,
      })),
  };
}

function genreSet(genre: { id: string; name: string }, games: LibraryItem[]): CardSet | null {
  if (games.length < 3) return null;
  const done = games.length;
  const tier = done >= GENRE_GOLD ? 'OURO' : done >= GENRE_SILVER ? 'PRATA' : null;
  const pockets = tier === null ? GENRE_SILVER : GENRE_GOLD;
  return {
    key: `genero-${genre.id}`,
    kind: 'GENERO',
    name: genre.name,
    tier,
    done,
    goal: tier === 'OURO' ? null : pockets,
    slots: [
      ...[...games]
        .sort(
          (a, b) =>
            Number(b.masterpiece ?? false) - Number(a.masterpiece ?? false) ||
            (itemRating(b) ?? 0) - (itemRating(a) ?? 0) ||
            a.title.localeCompare(b.title, 'pt-BR'),
        )
        .map((item) => ({
          title: item.title,
          coverUrl: item.coverUrl,
          userGameId: item.userGameId,
          done: true,
        })),
      ...Array.from({ length: Math.max(0, pockets - done) }, () => ({
        title: '',
        coverUrl: null,
        userGameId: null,
        done: false,
      })),
    ],
  };
}

const TIER_ORDER = { OURO: 0, PRATA: 1 };

/** Primeiro as completas; depois, as que estão mais perto. */
export function cardSets(
  franchises: readonly Franchise[],
  library: readonly LibraryItem[],
  genres: readonly { id: string; name: string }[],
): CardSet[] {
  const finished = library.filter((item) => item.completionCount > 0);
  const closeness = (set: CardSet) => (set.goal === null ? 1 : set.done / set.goal);
  return [
    ...franchises.map(franchiseSet),
    ...genres.map((genre) =>
      genreSet(
        genre,
        finished.filter((item) => item.genreIds.includes(genre.id)),
      ),
    ),
  ]
    .filter((set) => set !== null)
    .sort(
      (a, b) =>
        (a.tier ? TIER_ORDER[a.tier] : 2) - (b.tier ? TIER_ORDER[b.tier] : 2) ||
        closeness(b) - closeness(a) ||
        a.name.localeCompare(b.name, 'pt-BR'),
    );
}
