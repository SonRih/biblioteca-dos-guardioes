/**
 * Tradução IGDB → domínio do catálogo (ADR-041). Funções puras.
 */
import type {
  DatePrecision,
  ExternalRelation,
  GameKind,
  MetadataCandidate,
  MetadataGame,
  PartialDate,
  TrackingHint,
} from '../catalog/types.ts';
import type { IgdbGame } from './schemas.ts';

/** CDN oficial de imagens do IGDB; tamanhos fixos (ADR-041). */
export const IGDB_IMAGE_BASE = 'https://images.igdb.com/igdb/image/upload';

export type IgdbImageSize = 'cover_small_2x' | 'cover_big_2x' | '1080p';

export function igdbImageUrl(imageId: string, size: IgdbImageSize): string {
  return `${IGDB_IMAGE_BASE}/t_${size}/${imageId}.jpg`;
}

/**
 * `game_type` do IGDB (endpoint game_types): 0 principal, 1 DLC, 2 expansão,
 * 3 coletânea, 4 expansão independente, 5 mod, 6 episódio, 7 temporada,
 * 8 remake, 9 remaster, 10 jogo expandido, 11 port, 12 fork, 13 pacote,
 * 14 atualização. Com `version_parent`, é uma edição (GOTY, Deluxe…).
 */
export function kindOf(game: Pick<IgdbGame, 'game_type' | 'version_parent'>): GameKind {
  const type = game.game_type ?? 0;
  if (game.version_parent && ![8, 9].includes(type)) {
    return 'EDITION';
  }
  switch (type) {
    case 0:
      return 'MAIN';
    case 1:
    case 6:
    case 7:
      return 'DLC';
    case 2:
    case 4:
      return 'EXPANSION';
    case 3:
      return 'BUNDLE';
    case 8:
      return 'REMAKE';
    case 9:
      return 'REMASTER';
    case 10:
      return 'EDITION';
    case 11:
      return 'PORT';
    default:
      return 'OTHER';
  }
}

/** `date_format` das datas de lançamento: 0 dia, 1 mês, 2 ano, 3–6 trimestre, 7 a definir. */
function precisionOf(format: number | undefined): DatePrecision {
  switch (format) {
    case 0:
      return 'DAY';
    case 1:
      return 'MONTH';
    case 2:
    case 3:
    case 4:
    case 5:
    case 6:
      return 'YEAR';
    default:
      return 'UNKNOWN';
  }
}

/**
 * Primeiro lançamento com a precisão real: a do registro de lançamento que
 * coincide com `first_release_date`. Sem esse registro, só o ano (não afirmar
 * um dia que a fonte não garante). Data normalizada como o banco exige.
 */
export function releaseOf(
  game: Pick<IgdbGame, 'first_release_date' | 'release_dates'>,
): PartialDate {
  const timestamp = game.first_release_date;
  if (timestamp === undefined) {
    return { date: null, precision: 'UNKNOWN' };
  }
  const match = game.release_dates?.find((entry) => entry.date === timestamp);
  const precision = match ? precisionOf(match.date_format) : 'YEAR';
  const day = new Date(timestamp * 1000).toISOString().slice(0, 10);
  const year = Number(day.slice(0, 4));
  if (precision === 'UNKNOWN' || !Number.isFinite(year) || year < 1950 || year > 2100) {
    return { date: null, precision: 'UNKNOWN' };
  }
  switch (precision) {
    case 'YEAR':
      return { date: `${day.slice(0, 4)}-01-01`, precision };
    case 'MONTH':
      return { date: `${day.slice(0, 7)}-01`, precision };
    default:
      return { date: day, precision };
  }
}

/**
 * Dica de modo (ADR-015): só sugere "contínuo" quando é claramente online
 * (MMO, battle royale, ou multijogador sem campanha solo). Na dúvida, nenhuma.
 * `game_modes`: 1 single player, 2 multiplayer, 3 coop, 4 tela dividida, 5 MMO, 6 battle royale.
 */
export function trackingHintOf(modes: number[] | undefined): TrackingHint | null {
  if (!modes || modes.length === 0) {
    return null;
  }
  if (modes.includes(5) || modes.includes(6)) {
    return 'OPEN_ENDED';
  }
  if (modes.includes(2) && !modes.includes(1)) {
    return 'OPEN_ENDED';
  }
  return null;
}

/** Títulos acima do limite do banco (300) são cortados sem quebrar palavra ao meio. */
export function clampTitle(title: string): string {
  const trimmed = title.trim();
  if (trimmed.length <= 300) {
    return trimmed;
  }
  const cut = trimmed.slice(0, 300);
  const space = cut.lastIndexOf(' ');
  return (space > 200 ? cut.slice(0, space) : cut).trim();
}

export function toCandidate(game: IgdbGame): MetadataCandidate {
  const parent = game.version_parent ?? game.parent_game;
  return {
    externalId: String(game.id),
    title: clampTitle(game.name),
    firstRelease: releaseOf(game),
    coverUrl: game.cover ? igdbImageUrl(game.cover.image_id, 'cover_small_2x') : null,
    kind: kindOf(game),
    editionTitle: game.version_title ? game.version_title.slice(0, 120) : null,
    parent: parent ? { externalId: String(parent.id), title: clampTitle(parent.name) } : null,
    platformExternalIds: game.platforms ?? [],
    genreExternalIds: game.genres ?? [],
    trackingHint: trackingHintOf(game.game_modes),
  };
}

const PARENT_RELATION: Partial<Record<GameKind, ExternalRelation['relation']>> = {
  REMAKE: 'REMAKE_OF',
  REMASTER: 'REMASTER_OF',
  PORT: 'PORT_OF',
  EDITION: 'EDITION_OF',
};

/** Jogo para o catálogo: capa grande e banner (arte; sem arte, uma captura de tela). */
export function toGame(game: IgdbGame): MetadataGame {
  const candidate = toCandidate(game);
  const banner = game.artworks?.[0] ?? game.screenshots?.[0];
  const relations: ExternalRelation[] = [];
  const parentRelation = PARENT_RELATION[candidate.kind];
  if (candidate.parent && parentRelation) {
    relations.push({
      relation: parentRelation,
      direction: 'to',
      externalId: candidate.parent.externalId,
    });
  }
  for (const remake of game.remakes ?? []) {
    relations.push({ relation: 'REMAKE_OF', direction: 'from', externalId: String(remake) });
  }
  for (const remaster of game.remasters ?? []) {
    relations.push({ relation: 'REMASTER_OF', direction: 'from', externalId: String(remaster) });
  }
  return {
    ...candidate,
    coverUrl: game.cover ? igdbImageUrl(game.cover.image_id, 'cover_big_2x') : null,
    bannerUrl: banner ? igdbImageUrl(banner.image_id, '1080p') : null,
    url: game.url ?? null,
    relations: relations.filter((relation) => relation.externalId !== candidate.externalId),
  };
}
