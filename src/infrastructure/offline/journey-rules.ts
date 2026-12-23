import type { GameDetail } from '../../domain/game/types';
import type { LibraryItem } from '../../domain/library/library';
import {
  LibraryFailure,
  type AddToLibraryInput,
  type GameSearchResult,
  type HoldReason,
  type ManualGameInput,
  type PartialDate,
  type UserGameStatus,
} from '../../domain/library/types';
import type {
  AchievementInput,
  CaptureDetails,
  CaptureUpload,
  Completion,
  CompletionInput,
  Journey,
} from '../../domain/journey/types';
import type { ConflictInfo } from '../../domain/sync/types';
import type { DataPort } from '../../domain/ports/data-port';
import type { GamePort, GameUpdate } from '../../domain/ports/game-port';
import type { JourneyPort } from '../../domain/ports/journey-port';
import type { LibraryPort } from '../../domain/ports/library-port';
import type { AppSupabaseClient } from '../supabase/client';
import { run } from '../supabase/library-adapter';
import {
  decoratePort,
  offlineBatchId,
  parseOfflineBatchId,
  type OfflineRegistry,
  type PortSpec,
  type WriteRule,
} from './decorate';
import type { Executor, OfflineEngine, Rebaser } from './engine';

/**
 * Regras offline da jornada (ADR-058, Fase 10B): biblioteca, detalhe do jogo e jornada.
 * Cada escrita diz que entidades toca (ordem), o texto humano, o efeito otimista nas
 * leituras e como reenviar. Status e campos declarados usam as RPCs com base de conflito.
 */

/** Prévia local de uma captura ainda não enviada (uma URL por captura, enquanto a página viver). */
const previews = new Map<string, string>();
function localPreview(captureId: string, blob: Blob): string {
  const known = previews.get(captureId);
  if (known) return known;
  const url = URL.createObjectURL(blob);
  previews.set(captureId, url);
  return url;
}

export const JOURNEY_DUPLICATE_OK: ReadonlySet<string> = new Set([
  'library.createManualGame',
  'library.addToLibrary',
  'game.addPlatform',
  'journey.logSession',
  'journey.uploadCapture',
]);

const STATUS_LABEL: Record<UserGameStatus, string> = {
  BACKLOG: 'Na fila',
  PLAYING: 'Jogando',
  ON_HOLD: 'Pausado',
  DROPPED: 'Abandonado',
  COMPLETED: 'Concluído',
};

const userGameKey = (id: string) => `user_game:${id}`;
const existsKey = (id: string) => `ug_new:${id}`;

interface GameInfo {
  title: string;
  coverUrl: string | null;
  firstRelease: PartialDate;
  isManual: boolean;
  trackingHint: string | null;
}

const gameInfoKey = (gameId: string) => `game-info:${gameId}`;

async function libraryItem(
  engine: OfflineEngine,
  userGameId: string,
): Promise<LibraryItem | undefined> {
  const cached = await engine.loadRead('library.listMyLibrary:[]');
  return (cached?.data as LibraryItem[] | undefined)?.find((i) => i.userGameId === userGameId);
}

async function titleOf(engine: OfflineEngine, userGameId: string): Promise<string> {
  return (await libraryItem(engine, userGameId))?.title ?? 'o jogo';
}

/** Chaves camelCase do `GameUpdate` → colunas de `user_games`. */
const UPDATE_COLUMNS: Record<keyof GameUpdate, string> = {
  trackingMode: 'tracking_mode',
  visibility: 'visibility',
  rating: 'rating',
  masterpiece: 'masterpiece',
  progressPercent: 'progress_percent',
  review: 'review',
  excludedSources: 'excluded_playtime_sources',
  forcedSources: 'forced_playtime_sources',
};

const FIELD_LABEL: Record<string, string> = {
  status: 'Status',
  tracking_mode: 'Modo de acompanhamento',
  rating: 'Avaliação',
  masterpiece: 'Selo 10+',
  progress_percent: 'Progresso',
  review: 'Resenha',
  excluded_playtime_sources: 'Fontes de tempo ignoradas',
  forced_playtime_sources: 'Fontes de tempo forçadas',
};

export function fieldLabel(field: string): string {
  return FIELD_LABEL[field] ?? field;
}

interface ConflictFieldWire {
  base: unknown;
  mine: unknown;
  server: unknown;
}

function toConflict(
  rowVersion: number,
  conflicts: Record<string, ConflictFieldWire>,
): { conflict: ConflictInfo } {
  return {
    conflict: {
      rowVersion,
      fields: Object.entries(conflicts).map(([field, value]) => ({
        field,
        base: value.base,
        mine: value.mine,
        server: value.server,
      })),
    },
  };
}

interface SyncWriteResult {
  result: 'APPLIED' | 'CONFLICT';
  row_version: number;
  conflicts?: Record<string, ConflictFieldWire>;
}

function lastPendingStatus(
  pending: Awaited<ReturnType<OfflineEngine['active']>>,
  userGameId: string,
): UserGameStatus | null {
  let found: UserGameStatus | null = null;
  for (const entry of pending) {
    if (entry.op === 'library.setStatus' && entry.args[0] === userGameId) {
      found = entry.args[2] as UserGameStatus;
    }
  }
  return found;
}

export interface JourneyOffline {
  library: LibraryPort;
  game: GamePort;
  journey: JourneyPort;
  data: DataPort;
  rebasers: Record<string, Rebaser>;
  /** Baixa o que o aparelho precisa para trabalhar sem rede (biblioteca e jogos recentes). */
  prefetch(): Promise<void>;
}

/** Mantém `rebasers` e `duplicateOk` do motor, preenchidos aqui antes do primeiro envio. */
export function createJourneyOffline(
  online: { library: LibraryPort; game: GamePort; journey: JourneyPort; data: DataPort },
  client: AppSupabaseClient,
  engine: OfflineEngine,
  registry: OfflineRegistry,
  rebasers: Record<string, Rebaser>,
): JourneyOffline {
  const refuse = (): never => {
    throw new LibraryFailure('network');
  };

  // ---------------------------------------------------------------- biblioteca
  const setStatusExecutor: Executor = async (entry) => {
    const [userGameId, eventId, status, holdReason, when] = entry.args as [
      string,
      string,
      UserGameStatus,
      HoldReason | null,
      PartialDate | undefined,
    ];
    const { data } = await run(() =>
      client.rpc('sync_set_status', {
        p_user_game_id: userGameId,
        p_status: status,
        p_event_id: eventId,
        p_expected_status: (entry.meta.expectedStatus as UserGameStatus | null) ?? status,
        p_hold_reason: holdReason ?? undefined,
        p_local_date: when?.date ?? undefined,
        p_date_precision: when?.precision ?? 'DAY',
      }),
    );
    const outcome = data as unknown as SyncWriteResult;
    if (outcome.result === 'CONFLICT') {
      return toConflict(outcome.row_version, outcome.conflicts ?? {});
    }
    return undefined;
  };
  rebasers['library.setStatus'] = (meta, conflict) => {
    const field = conflict.fields.find((f) => f.field === 'status');
    return { ...meta, expectedStatus: field ? field.server : meta.expectedStatus };
  };

  const updateItem = (
    data: LibraryItem[],
    userGameId: string,
    patch: (item: LibraryItem) => Partial<LibraryItem>,
  ) => data.map((item) => (item.userGameId === userGameId ? { ...item, ...patch(item) } : item));

  const libraryRules: Record<string, WriteRule> = {
    setStatus: {
      op: 'library.setStatus',
      keys: ([id]: [string]) => [userGameKey(id)],
      label: ([, , status]: [string, string, UserGameStatus]) =>
        `Mudar o status para ${STATUS_LABEL[status]}`,
      userGameId: ([id]: [string]) => id,
      meta: async ([id]: [string]) => {
        const pending = await engine.active();
        const mirror = await engine.mirrorRow('user_games', id);
        return {
          expectedStatus: lastPendingStatus(pending, id) ?? mirror?.status ?? null,
          title: await titleOf(engine, id),
        };
      },
      executor: setStatusExecutor,
      overlays: [
        {
          read: 'library.listMyLibrary',
          apply: (
            data: LibraryItem[],
            [id, , status, holdReason]: [string, string, UserGameStatus, HoldReason | null],
          ) =>
            updateItem(data, id, () => ({
              status,
              holdReason: status === 'ON_HOLD' ? holdReason : null,
              statusChangedAt: new Date().toISOString(),
            })),
        },
      ],
    },
    setFavorite: {
      op: 'library.setFavorite',
      keys: ([id]: [string]) => [userGameKey(id)],
      label: ([, favorite]: [string, boolean]) =>
        favorite ? 'Marcar como favorito' : 'Tirar dos favoritos',
      overlays: [
        {
          read: 'library.listMyLibrary',
          apply: (data: LibraryItem[], [id, favorite]: [string, boolean]) =>
            updateItem(data, id, () => ({ favorite })),
        },
      ],
    },
    setFeatured: {
      op: 'library.setFeatured',
      keys: ([id]: [string]) => [userGameKey(id)],
      label: () => 'Mudar o destaque do jogo',
      overlays: [
        {
          read: 'library.listMyLibrary',
          apply: (data: LibraryItem[], [id, slot]: [string, number | null]) =>
            updateItem(data, id, () => ({ featuredSlot: slot })),
        },
      ],
    },
    createManualGame: {
      op: 'library.createManualGame',
      keys: ([gameId]: [string]) => [`game:${gameId}`],
      label: ([, input]: [string, ManualGameInput]) => `Criar o jogo “${input.title}”`,
    },
    addToLibrary: {
      op: 'library.addToLibrary',
      keys: ([id, , input]: [string, string | null, AddToLibraryInput]) => [
        userGameKey(id),
        existsKey(id),
        `game:${input.gameId}`,
      ],
      label: ([, , input]: [string, string | null, AddToLibraryInput]) =>
        `Adicionar à biblioteca (${STATUS_LABEL[input.status]})`,
      userGameId: ([id]: [string]) => id,
      meta: async ([, , input]: [string, string | null, AddToLibraryInput]) => {
        const cached = await engine.loadRead(gameInfoKey(input.gameId));
        return { info: cached?.data ?? null };
      },
      queued: ([id]: [string]) => id,
      overlays: [
        {
          read: 'library.listMyLibrary',
          apply: (
            data: LibraryItem[],
            [id, , input]: [string, string | null, AddToLibraryInput],
            _read: unknown,
            meta: { info: GameInfo | null },
          ) => {
            if (data.some((item) => item.userGameId === id)) return data;
            const now = new Date().toISOString();
            const item: LibraryItem = {
              userGameId: id,
              gameId: input.gameId,
              title: meta.info?.title ?? 'Jogo adicionado offline',
              coverUrl: meta.info?.coverUrl ?? null,
              bannerUrl: null,
              firstRelease: meta.info?.firstRelease ?? { date: null, precision: 'UNKNOWN' },
              isManual: meta.info?.isManual ?? false,
              status: input.status,
              holdReason: input.holdReason,
              statusNote: null,
              statusChangedAt: now,
              trackingMode: input.trackingMode,
              featuredSlot: null,
              favorite: false,
              rating: null,
              completionRatingAvg: null,
              completionRatingCount: 0,
              progressPercent: null,
              visibility: input.visibility ?? 'PRIVATE',
              platformIds: input.platformIds,
              genreIds: [],
              completionCount: input.completion ? 1 : 0,
              playtimeSeconds: 0,
              lastSessionOn: null,
              lastActivityAt: now,
              createdAt: now,
            };
            return [item, ...data];
          },
        },
      ],
    },
    trash: {
      op: 'library.trash',
      keys: ([id]: [string]) => [userGameKey(id), existsKey(id)],
      label: () => 'Mover o jogo para a lixeira',
      userGameId: ([id]: [string]) => id,
      queued: (_args: unknown, seq: number) => offlineBatchId(seq),
      overlays: [
        {
          read: 'library.listMyLibrary',
          apply: (data: LibraryItem[], [id]: [string]) =>
            data.filter((item) => item.userGameId !== id),
        },
      ],
    },
  };

  // ---------------------------------------------------------------- detalhe do jogo
  const updateExecutor: Executor = async (entry) => {
    const [userGameId, changes] = entry.args as [string, GameUpdate];
    const wire: Record<string, unknown> = {};
    for (const key of Object.keys(changes) as (keyof GameUpdate)[]) {
      if (changes[key] !== undefined) wire[UPDATE_COLUMNS[key]] = changes[key];
    }
    const { data } = await run(() =>
      client.rpc('sync_update_user_game', {
        p_user_game_id: userGameId,
        p_base_version: (entry.meta.baseVersion as number | null) ?? (null as unknown as number),
        p_base: (entry.meta.base ?? {}) as never,
        p_changes: wire as never,
      }),
    );
    const outcome = data as unknown as SyncWriteResult;
    if (outcome.result === 'CONFLICT') {
      return toConflict(outcome.row_version, outcome.conflicts ?? {});
    }
    return undefined;
  };
  rebasers['game.update'] = (meta, conflict) => {
    const base = { ...((meta.base as Record<string, unknown> | undefined) ?? {}) };
    for (const field of conflict.fields) base[field.field] = field.server;
    return { ...meta, baseVersion: conflict.rowVersion, base };
  };

  const detailPatch = (
    detail: GameDetail,
    userGameId: string,
    patch: (d: GameDetail) => Partial<GameDetail>,
  ): GameDetail => (detail.userGameId === userGameId ? { ...detail, ...patch(detail) } : detail);

  const gameRules: Record<string, WriteRule> = {
    update: {
      op: 'game.update',
      keys: ([id]: [string]) => [userGameKey(id)],
      label: ([, changes]: [string, GameUpdate]) => {
        const names = (Object.keys(changes) as (keyof GameUpdate)[]).map((k) =>
          fieldLabel(UPDATE_COLUMNS[k]).toLowerCase(),
        );
        return `Mudar ${names.length > 0 ? names.join(', ') : 'o jogo'}`;
      },
      userGameId: ([id]: [string]) => id,
      meta: async ([id, changes]: [string, GameUpdate]) => {
        const mirror = await engine.mirrorRow('user_games', id);
        const pending = await engine.active();
        const base: Record<string, unknown> = {};
        for (const key of Object.keys(changes) as (keyof GameUpdate)[]) {
          const column = UPDATE_COLUMNS[key];
          // Mudança pendente anterior no mesmo campo: o servidor terá o valor dela.
          let value: unknown = mirror?.[column] ?? null;
          for (const entry of pending) {
            if (entry.op === 'game.update' && entry.args[0] === id) {
              const earlier = entry.args[1] as GameUpdate;
              if (earlier[key] !== undefined) value = earlier[key];
            }
          }
          base[column] = value;
        }
        return {
          baseVersion: mirror?.row_version ?? null,
          base,
          title: await titleOf(engine, id),
        };
      },
      executor: updateExecutor,
      overlays: [
        {
          read: 'library.listMyLibrary',
          apply: (data: LibraryItem[], [id, changes]: [string, GameUpdate]) =>
            updateItem(data, id, () => ({
              ...(changes.trackingMode !== undefined && { trackingMode: changes.trackingMode }),
              ...(changes.visibility !== undefined && { visibility: changes.visibility }),
              ...(changes.rating !== undefined && { rating: changes.rating }),
              ...(changes.masterpiece !== undefined && { masterpiece: changes.masterpiece }),
              ...(changes.progressPercent !== undefined && {
                progressPercent: changes.progressPercent,
              }),
            })),
        },
        {
          read: 'game.getDetail',
          apply: (detail: GameDetail, [id, changes]: [string, GameUpdate]) =>
            detailPatch(detail, id, () => ({
              ...(changes.review !== undefined && { review: changes.review }),
              ...(changes.excludedSources !== undefined && {
                excludedSources: changes.excludedSources,
              }),
              ...(changes.forcedSources !== undefined && { forcedSources: changes.forcedSources }),
            })),
        },
      ],
    },
    saveNote: {
      op: 'game.saveNote',
      keys: ([id]: [string]) => [existsKey(id), `note:${id}`],
      label: () => 'Salvar a nota privada',
      userGameId: ([id]: [string]) => id,
      overlays: [
        {
          read: 'game.getDetail',
          apply: (detail: GameDetail, [id, noteId, body]: [string, string, string]) =>
            detailPatch(detail, id, () => ({ note: { id: noteId, body } })),
        },
      ],
    },
    addPlatform: {
      op: 'game.addPlatform',
      keys: ([id, linkId]: [string, string]) => [existsKey(id), `ug_platform:${linkId}`],
      label: () => 'Adicionar uma plataforma',
      userGameId: ([id]: [string]) => id,
      overlays: [
        {
          read: 'game.getDetail',
          apply: (detail: GameDetail, [id, linkId, platformId]: [string, string, string]) =>
            detailPatch(detail, id, (d) => ({
              platforms: d.platforms.some((p) => p.id === linkId)
                ? d.platforms
                : [...d.platforms, { id: linkId, platformId }],
            })),
        },
      ],
    },
    removePlatform: {
      op: 'game.removePlatform',
      keys: ([linkId]: [string]) => [`ug_platform:${linkId}`],
      label: () => 'Remover uma plataforma',
      queued: (_args: unknown, seq: number) => offlineBatchId(seq),
      overlays: [
        {
          read: 'game.getDetail',
          apply: (detail: GameDetail, [linkId]: [string]) => ({
            ...detail,
            platforms: detail.platforms.filter((p) => p.id !== linkId),
          }),
        },
      ],
    },
    setManualPlaytime: {
      op: 'game.setManualPlaytime',
      keys: ([id]: [string]) => [existsKey(id), `playtime:${id}`],
      label: () => 'Registrar o tempo de jogo informado',
      userGameId: ([id]: [string]) => id,
    },
  };

  // ---------------------------------------------------------------- jornada
  const journeyPatch = (
    journey: Journey,
    userGameId: string,
    patch: (j: Journey) => Partial<Journey>,
  ): Journey => (journey.userGameId === userGameId ? { ...journey, ...patch(journey) } : journey);

  const upsert = <T extends { id: string }>(list: T[], item: T): T[] =>
    list.some((x) => x.id === item.id)
      ? list.map((x) => (x.id === item.id ? { ...x, ...item } : x))
      : [item, ...list];

  const journeyRules: Record<string, WriteRule> = {
    logSession: {
      op: 'journey.logSession',
      keys: ([id, sessionId]: [string, string]) => [existsKey(id), `session:${sessionId}`],
      label: () => 'Registrar uma sessão',
      userGameId: ([id]: [string]) => id,
      overlays: [
        {
          read: 'journey.getJourney',
          apply: (
            journey: Journey,
            [id, sessionId, input]: [
              string,
              string,
              import('../../domain/journey/types').SessionInput,
            ],
          ) =>
            journeyPatch(journey, id, (j) => ({
              sessions: upsert(j.sessions, {
                id: sessionId,
                localDate: input.localDate,
                durationSeconds: input.durationSeconds,
                platformId: input.platformId,
                note: input.note,
                createdAt: new Date().toISOString(),
              }),
            })),
        },
      ],
    },
    updateSession: {
      op: 'journey.updateSession',
      keys: ([sessionId]: [string]) => [`session:${sessionId}`],
      label: () => 'Editar uma sessão',
      overlays: [
        {
          read: 'journey.getJourney',
          apply: (
            journey: Journey,
            [sessionId, input]: [string, import('../../domain/journey/types').SessionInput],
          ) => ({
            ...journey,
            sessions: journey.sessions.map((s) =>
              s.id === sessionId
                ? {
                    ...s,
                    localDate: input.localDate,
                    durationSeconds: input.durationSeconds,
                    platformId: input.platformId,
                    note: input.note,
                  }
                : s,
            ),
          }),
        },
      ],
    },
    trashSession: {
      op: 'journey.trashSession',
      keys: ([sessionId]: [string]) => [`session:${sessionId}`],
      label: () => 'Apagar uma sessão',
      queued: (_args: unknown, seq: number) => offlineBatchId(seq),
      overlays: [
        {
          read: 'journey.getJourney',
          apply: (journey: Journey, [sessionId]: [string]) => ({
            ...journey,
            sessions: journey.sessions.filter((s) => s.id !== sessionId),
          }),
        },
      ],
    },
    saveCompletion: {
      op: 'journey.saveCompletion',
      keys: ([id, completionId]: [string, string]) => [
        existsKey(id),
        userGameKey(id),
        `completion:${completionId}`,
      ],
      label: () => 'Registrar uma conclusão',
      userGameId: ([id]: [string]) => id,
      overlays: [
        {
          read: 'journey.getJourney',
          apply: (journey: Journey, [id, completionId, input]: [string, string, CompletionInput]) =>
            journeyPatch(journey, id, (j) => {
              const previous = j.completions.find((c) => c.id === completionId);
              const completion: Completion = {
                id: completionId,
                completedOn: input.completedOn,
                kind: input.kind,
                mode: input.mode,
                platformId: input.platformId,
                durationSeconds: input.durationSeconds,
                rating: input.rating,
                difficulty:
                  input.difficulty === undefined
                    ? (previous?.difficulty ?? null)
                    : input.difficulty,
                notes: input.notes,
                visibility: input.visibility ?? previous?.visibility ?? 'PRIVATE',
                participants: input.participants.map((name, index) => ({
                  id: `offline-participant:${completionId}:${String(index)}`,
                  name,
                })),
                createdAt: previous?.createdAt ?? new Date().toISOString(),
              };
              return { completions: upsert(j.completions, completion) };
            }),
        },
        {
          read: 'library.listMyLibrary',
          apply: (data: LibraryItem[], [id, , input]: [string, string, CompletionInput]) =>
            // ADR-083: conclusão nova leva o jogo a Concluído; sendo a primeira, a nota vai para o jogo.
            input.markCompleted
              ? updateItem(data, id, (item) => ({
                  status: 'COMPLETED',
                  holdReason: null,
                  completionCount: item.completionCount + 1,
                  rating:
                    item.rating === null && item.completionCount === 0 ? input.rating : item.rating,
                }))
              : data,
        },
      ],
    },
    trashCompletion: {
      op: 'journey.trashCompletion',
      keys: ([completionId]: [string]) => [`completion:${completionId}`],
      label: () => 'Apagar uma conclusão',
      queued: (_args: unknown, seq: number) => offlineBatchId(seq),
      overlays: [
        {
          read: 'journey.getJourney',
          apply: (journey: Journey, [completionId]: [string]) => ({
            ...journey,
            completions: journey.completions.filter((c) => c.id !== completionId),
          }),
        },
      ],
    },
    saveMoment: {
      op: 'journey.saveMoment',
      keys: ([id, momentId, input]: [string, string, { completionId: string | null }]) => [
        existsKey(id),
        `moment:${momentId}`,
        ...(input.completionId ? [`completion:${input.completionId}`] : []),
      ],
      label: () => 'Salvar um momento',
      userGameId: ([id]: [string]) => id,
      overlays: [
        {
          read: 'journey.getJourney',
          apply: (
            journey: Journey,
            [id, momentId, input]: [
              string,
              string,
              import('../../domain/journey/types').MomentInput,
            ],
          ) =>
            journeyPatch(journey, id, (j) => {
              const previous = j.moments.find((m) => m.id === momentId);
              return {
                moments: upsert(j.moments, {
                  id: momentId,
                  type: input.type,
                  title: input.title,
                  body: input.body,
                  occurredOn: input.occurredOn,
                  completionId: input.completionId,
                  visibility: input.visibility ?? previous?.visibility ?? 'PRIVATE',
                  createdAt: previous?.createdAt ?? new Date().toISOString(),
                }),
              };
            }),
        },
      ],
    },
    uploadCapture: {
      op: 'journey.uploadCapture',
      keys: ([id, captureId]: [string, string]) => [existsKey(id), `capture:${captureId}`],
      label: () => 'Enviar uma captura',
      userGameId: ([id]: [string]) => id,
      overlays: [
        {
          read: 'journey.getJourney',
          apply: (
            journey: Journey,
            [id, captureId, upload, details]: [string, string, CaptureUpload, CaptureDetails],
          ) =>
            journeyPatch(journey, id, (j) => {
              const preview = localPreview(captureId, upload.thumbnail ?? upload.image);
              return {
                captures: upsert(j.captures, {
                  id: captureId,
                  caption: details.caption,
                  takenOn: details.takenOn,
                  completionId: details.completionId,
                  momentId: details.momentId,
                  visibility: details.visibility ?? 'PRIVATE',
                  width: upload.width,
                  height: upload.height,
                  url: preview,
                  thumbUrl: preview,
                  createdAt: new Date().toISOString(),
                }),
              };
            }),
        },
      ],
    },
    updateCapture: {
      op: 'journey.updateCapture',
      keys: ([captureId]: [string]) => [`capture:${captureId}`],
      label: () => 'Editar uma captura',
      overlays: [
        {
          read: 'journey.getJourney',
          apply: (journey: Journey, [captureId, details]: [string, CaptureDetails]) => ({
            ...journey,
            captures: journey.captures.map((c) =>
              c.id === captureId
                ? {
                    ...c,
                    caption: details.caption,
                    takenOn: details.takenOn,
                    completionId: details.completionId,
                    momentId: details.momentId,
                    visibility: details.visibility ?? c.visibility,
                  }
                : c,
            ),
          }),
        },
      ],
    },
    trashCapture: {
      op: 'journey.trashCapture',
      keys: ([captureId]: [string]) => [`capture:${captureId}`],
      label: () => 'Apagar uma captura',
      queued: (_args: unknown, seq: number) => offlineBatchId(seq),
      overlays: [
        {
          read: 'journey.getJourney',
          apply: (journey: Journey, [captureId]: [string]) => ({
            ...journey,
            captures: journey.captures.filter((c) => c.id !== captureId),
          }),
        },
      ],
    },
    saveAchievement: {
      op: 'journey.saveAchievement',
      keys: ([id, achievementId]: [string, string]) => [
        existsKey(id),
        `achievement:${achievementId}`,
      ],
      label: () => 'Salvar uma conquista',
      userGameId: ([id]: [string]) => id,
      overlays: [
        {
          read: 'journey.getJourney',
          apply: (
            journey: Journey,
            [id, achievementId, input]: [string, string, AchievementInput],
          ) =>
            journeyPatch(journey, id, (j) => ({
              achievements: upsert(j.achievements, {
                id: achievementId,
                name: input.name,
                description: input.description,
                unlockedOn: input.unlockedOn,
                iconUrl: input.iconUrl,
                createdAt: new Date().toISOString(),
              }),
            })),
        },
      ],
    },
    trashAchievement: {
      op: 'journey.trashAchievement',
      keys: ([achievementId]: [string]) => [`achievement:${achievementId}`],
      label: () => 'Apagar uma conquista',
      queued: (_args: unknown, seq: number) => offlineBatchId(seq),
      overlays: [
        {
          read: 'journey.getJourney',
          apply: (journey: Journey, [achievementId]: [string]) => ({
            ...journey,
            achievements: journey.achievements.filter((a) => a.id !== achievementId),
          }),
        },
      ],
    },
    trashMoment: {
      op: 'journey.trashMoment',
      keys: ([momentId]: [string]) => [`moment:${momentId}`],
      label: () => 'Apagar um momento',
      queued: (_args: unknown, seq: number) => offlineBatchId(seq),
      overlays: [
        {
          read: 'journey.getJourney',
          apply: (journey: Journey, [momentId]: [string]) => ({
            ...journey,
            moments: journey.moments.filter((m) => m.id !== momentId),
          }),
        },
      ],
    },
  };

  // ---------------------------------------------------------------- composição
  const librarySpec: PortSpec<LibraryPort> = {
    name: 'library',
    reads: ['listMyLibrary', 'listPlatforms', 'listGenres', 'searchGames'],
    writes: libraryRules,
  };
  const gameSpec: PortSpec<GamePort> = {
    name: 'game',
    reads: ['getDetail'],
    writes: gameRules,
  };
  const journeySpec: PortSpec<JourneyPort> = {
    name: 'journey',
    reads: ['getJourney', 'listHallOfFame'],
    writes: journeyRules,
  };

  const library = withSearchMemory(
    decoratePort(online.library, librarySpec, engine, registry),
    engine,
  );
  const game = decoratePort(online.game, gameSpec, engine, registry);
  const journey = withOnlyFriends(
    decoratePort(online.journey, journeySpec, engine, registry),
    engine,
    refuse,
  );

  // Desfazer uma exclusão que ainda está na fila é só descartar a entrada.
  const data = new Proxy(online.data, {
    get(target, property, receiver) {
      const original = Reflect.get(target, property, receiver) as unknown;
      if (property !== 'restoreBatch' || typeof original !== 'function') return original;
      return async (batchId: string, ...rest: unknown[]) => {
        const seq = parseOfflineBatchId(batchId);
        if (seq !== null) {
          await engine.discard(seq);
          return 1;
        }
        return (original as (...args: unknown[]) => Promise<unknown>).call(
          target,
          batchId,
          ...rest,
        );
      };
    },
  });

  const registerKnownGames = async (results: GameSearchResult[]) => {
    for (const r of results) {
      const info: GameInfo = {
        title: r.title,
        coverUrl: r.coverUrl,
        firstRelease: r.firstRelease,
        isManual: r.isManual,
        trackingHint: r.trackingHint,
      };
      await engine.saveRead(gameInfoKey(r.id), info);
    }
  };

  let prefetching = false;
  const prefetch = async () => {
    if (prefetching || !engine.isOnline()) return;
    prefetching = true;
    try {
      const items = await library.listMyLibrary();
      await Promise.all([library.listPlatforms(), library.listGenres(), journey.listHallOfFame()]);
      const recent = [...items]
        .sort((a, b) => b.lastActivityAt.localeCompare(a.lastActivityAt))
        .slice(0, 25);
      for (const item of recent) {
        await Promise.all([game.getDetail(item.userGameId), journey.getJourney(item.userGameId)]);
      }
    } catch {
      // Prefetch é oportunista: falhar não atrapalha ninguém.
    } finally {
      prefetching = false;
    }
  };

  return { library, game, journey, data, rebasers, prefetch };

  // As funções abaixo usam `engine` do fechamento.
  function withSearchMemory(port: LibraryPort, owner: OfflineEngine): LibraryPort {
    return new Proxy(port, {
      get(target, property, receiver) {
        const original = Reflect.get(target, property, receiver) as unknown;
        if (typeof original !== 'function') return original;
        const call = (original as (...args: unknown[]) => Promise<unknown>).bind(target);
        if (property === 'searchGames') {
          return async (query: string) => {
            const results = (await call(query)) as GameSearchResult[];
            if (owner.isOnline()) await registerKnownGames(results);
            return results;
          };
        }
        if (property === 'createManualGame') {
          return async (gameId: string, input: ManualGameInput) => {
            // O jogo manual precisa existir para quem for adicioná-lo logo depois.
            await owner.saveRead(gameInfoKey(gameId), {
              title: input.title,
              coverUrl: input.coverUrl,
              firstRelease: input.firstRelease,
              isManual: true,
              trackingHint: input.trackingHint,
            } satisfies GameInfo);
            return call(gameId, input);
          };
        }
        return call;
      },
    });
  }

  function withOnlyFriends(
    port: JourneyPort,
    owner: OfflineEngine,
    deny: () => never,
  ): JourneyPort {
    return new Proxy(port, {
      get(target, property, receiver) {
        const original = Reflect.get(target, property, receiver) as unknown;
        if (typeof original !== 'function') return original;
        const call = (original as (...args: unknown[]) => Promise<unknown>).bind(target);
        if (property === 'saveCompletion') {
          return async (userGameId: string, completionId: string, input: CompletionInput) => {
            // Marcar amigo cadastrado é social: só com conexão (nomes soltos podem ir offline).
            if (!owner.isOnline() && input.friendIds && input.friendIds.length > 0) deny();
            return call(userGameId, completionId, input);
          };
        }
        return call;
      },
    });
  }
}
