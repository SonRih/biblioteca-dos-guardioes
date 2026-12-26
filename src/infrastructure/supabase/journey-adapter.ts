import { captureExtension, isCaptureMimeType } from '../../domain/journey/captures';
import type { HallGame } from '../../domain/journey/hall-of-fame';
import type {
  Achievement,
  Capture,
  Completion,
  Journey,
  Moment,
  Participant,
  Session,
} from '../../domain/journey/types';
import { LibraryFailure } from '../../domain/library/types';
import type { JourneyPort } from '../../domain/ports/journey-port';
import type { AppSupabaseClient } from './client';
import type { TablesInsert } from './database.types';
import { run, toLibraryFailure } from './library-adapter';
import { isNetworkFailure } from '../offline/network';
import { fetchPages } from './pages';

/** PostgREST: tabela inexistente no schema. */
const MISSING_TABLE = 'PGRST205';

const CAPTURE_BUCKET = 'captures';

/** O Storage recusou por já haver um arquivo no caminho (envio anterior da mesma captura). */
function isAlreadyUploaded(error: unknown): boolean {
  const { statusCode, status, message } = (error ?? {}) as {
    statusCode?: unknown;
    status?: unknown;
    message?: unknown;
  };
  return (
    String(statusCode) === '409' ||
    status === 409 ||
    (typeof message === 'string' && /already exists|duplicate/i.test(message))
  );
}
const CAPTURE_URL_TTL_SECONDS = 3600;

/**
 * Linha de INSERT sem as colunas que o servidor preenche por trigger (caminho
 * no Storage, visibilidade padrão do usuário). O cliente nem tem grant nelas.
 */
type ServerFilled<T extends keyof Tables, K extends keyof Tables[T]> = Omit<Tables[T], K> &
  Partial<Pick<Tables[T], K>>;
interface Tables {
  game_moments: TablesInsert<'game_moments'>;
  captures: TablesInsert<'captures'>;
}

export function createSupabaseJourneyAdapter(client: AppSupabaseClient): JourneyPort {
  const trash = async (entity: 'moment' | 'capture' | 'achievement', id: string) => {
    const { data } = await run(() => client.rpc('trash_item', { p_entity: entity, p_id: id }));
    if (!data) {
      throw new LibraryFailure('unknown');
    }
    return data;
  };

  const currentUserId = async () => {
    const { data } = await client.auth.getSession();
    const userId = data.session?.user.id;
    if (!userId) {
      throw new LibraryFailure('rejected');
    }
    return userId;
  };

  /** Anotações das sessões, numa tabela só do dono (ADR-089): para terceiros volta vazio. */
  const sessionNotesOf = async (userGameId: string): Promise<Map<string, string>> => {
    const { data, error } = await client
      .from('game_session_notes')
      .select('session_id, body, session:game_sessions!inner(user_game_id)')
      .eq('session.user_game_id', userGameId)
      .limit(500);
    if (error) {
      // Tabela ainda não criada no banco: a anotação continua vindo de game_sessions.
      if (error.code === MISSING_TABLE) return new Map();
      throw toLibraryFailure(error);
    }
    return new Map(data.map((row) => [row.session_id, row.body]));
  };

  return {
    async listHallOfFame() {
      // A RLS também deixa ler conclusões visíveis de outras pessoas: filtra o dono.
      const userId = await currentUserId();
      // Em páginas de 500 (14.3C): o PostgREST corta em 1.000 linhas por resposta.
      const [completionRows, captureRows] = await Promise.all([
        fetchPages(
          async (from, to) =>
            (
              await run(() =>
                client
                  .from('game_completions')
                  .select(
                    'id, user_game_id, completed_on, date_precision, kind, mode, platform_id, duration_seconds, rating, origin, created_at, user_game:user_games!inner(id, rating, masterpiece, deleted_at, game:games(title, cover_url))',
                  )
                  .eq('user_id', userId)
                  .is('deleted_at', null)
                  .is('user_game.deleted_at', null)
                  .order('id')
                  .range(from, to),
              )
            ).data,
          5000,
        ),
        fetchPages(
          async (from, to) =>
            (
              await run(() =>
                client
                  .from('captures')
                  .select(
                    'id, user_game_id, completion_id, caption, storage_path, thumb_path, has_thumbnail, created_at',
                  )
                  .eq('user_id', userId)
                  .is('deleted_at', null)
                  .order('created_at', { ascending: false })
                  .order('id')
                  .range(from, to),
              )
            ).data,
          2000,
        ),
      ]);
      const completions = { data: completionRows };
      const captures = { data: captureRows };

      const games = new Map<string, HallGame>();
      for (const row of completions.data) {
        const game = games.get(row.user_game_id) ?? {
          userGameId: row.user_game_id,
          title: row.user_game.game.title,
          coverUrl: row.user_game.game.cover_url,
          rating: row.user_game.rating,
          masterpiece: row.user_game.masterpiece,
          completions: [],
          highlight: null,
        };
        game.completions.push({
          id: row.id,
          completedOn: { date: row.completed_on, precision: row.date_precision },
          kind: row.kind,
          mode: row.mode,
          platformId: row.platform_id,
          durationSeconds: row.duration_seconds,
          rating: row.rating,
          createdAt: row.created_at,
          imported: row.origin === 'IMPORT',
        });
        games.set(row.user_game_id, game);
      }

      // Destaque: a captura mais recente ligada a uma conclusão; senão, a mais recente.
      const chosen = new Map<string, NonNullable<typeof captures.data>[number]>();
      for (const row of captures.data) {
        const current = chosen.get(row.user_game_id);
        if (
          games.has(row.user_game_id) &&
          (!current || (!current.completion_id && row.completion_id))
        ) {
          chosen.set(row.user_game_id, row);
        }
      }
      const paths = [...chosen.values()].map((row) =>
        row.has_thumbnail ? row.thumb_path : row.storage_path,
      );
      if (paths.length > 0) {
        const { data } = await run(() =>
          client.storage.from(CAPTURE_BUCKET).createSignedUrls(paths, CAPTURE_URL_TTL_SECONDS),
        );
        const signed = new Map((data ?? []).map((item) => [item.path, item.signedUrl]));
        for (const [userGameId, row] of chosen) {
          const game = games.get(userGameId);
          if (game) {
            game.highlight = {
              thumbUrl: signed.get(row.has_thumbnail ? row.thumb_path : row.storage_path) ?? null,
              caption: row.caption,
            };
          }
        }
      }
      return [...games.values()];
    },

    async getJourney(userGameId) {
      const [sessions, sessionNotes, completions, moments, captures, achievements] =
        await Promise.all([
          run(() =>
            client
              .from('game_sessions')
              .select('id, local_date, duration_seconds, platform_id, note, created_at')
              .eq('user_game_id', userGameId)
              .is('deleted_at', null)
              .order('local_date', { ascending: false })
              .limit(500),
          ),
          sessionNotesOf(userGameId),
          run(() =>
            client
              .from('game_completions')
              .select(
                // Observações em tabela só do dono (ADR-055): o embed volta vazio para terceiros.
                'id, completed_on, date_precision, kind, mode, platform_id, duration_seconds, rating, difficulty, visibility, created_at, note:completion_notes(body), participants:completion_participants(id, kind, display_name, participant_user_id, invite_status, deleted_at, created_at, friend:profiles!participant_user_id(display_name))',
              )
              .eq('user_game_id', userGameId)
              .is('deleted_at', null),
          ),
          run(() =>
            client
              .from('game_moments')
              .select(
                'id, type, title, body, occurred_on, date_precision, completion_id, visibility, created_at',
              )
              .eq('user_game_id', userGameId)
              .is('deleted_at', null)
              .limit(500),
          ),
          run(() =>
            client
              .from('captures')
              .select(
                'id, caption, taken_on, date_precision, completion_id, moment_id, visibility, width, height, storage_path, thumb_path, has_thumbnail, created_at',
              )
              .eq('user_game_id', userGameId)
              .is('deleted_at', null)
              .order('created_at', { ascending: false })
              .limit(500),
          ),
          fetchPages(
            async (from, to) =>
              (
                await run(() =>
                  client
                    .from('user_game_achievements')
                    .select(
                      'id, custom_name, description, unlocked_on, date_precision, icon_url, created_at',
                    )
                    .eq('user_game_id', userGameId)
                    .is('deleted_at', null)
                    .order('id')
                    .range(from, to),
                )
              ).data,
            1000,
          ).then((data) => ({ data })),
        ]);

      // Arquivos privados: URLs assinadas de 1 h para miniaturas e originais.
      const captureRows = captures.data ?? [];
      const paths = captureRows.flatMap((row) =>
        row.has_thumbnail ? [row.storage_path, row.thumb_path] : [row.storage_path],
      );
      const signed = new Map<string, string>();
      if (paths.length > 0) {
        const { data } = await run(() =>
          client.storage.from(CAPTURE_BUCKET).createSignedUrls(paths, CAPTURE_URL_TTL_SECONDS),
        );
        for (const item of data ?? []) {
          if (item.path && item.signedUrl) {
            signed.set(item.path, item.signedUrl);
          }
        }
      }

      const journey: Journey = {
        userGameId,
        sessions: (sessions.data ?? []).map((row): Session => ({
          id: row.id,
          localDate: row.local_date,
          durationSeconds: row.duration_seconds,
          platformId: row.platform_id,
          // `row.note` só tem texto enquanto o banco não recebeu a migration da ADR-089.
          note: sessionNotes.get(row.id) ?? row.note,
          createdAt: row.created_at,
        })),
        completions: (completions.data ?? []).map((row): Completion => ({
          id: row.id,
          completedOn: { date: row.completed_on, precision: row.date_precision },
          kind: row.kind,
          mode: row.mode,
          platformId: row.platform_id,
          durationSeconds: row.duration_seconds,
          rating: row.rating,
          difficulty: row.difficulty,
          notes: row.note?.body ?? null,
          visibility: row.visibility,
          // Nomes soltos (GUEST) e amigos marcados (USER), ativos, na ordem em que entraram.
          participants: row.participants
            .filter((p) => p.deleted_at === null && (p.kind === 'GUEST' || p.kind === 'USER'))
            .sort((a, b) => a.created_at.localeCompare(b.created_at))
            .flatMap((p): Participant[] => {
              if (p.kind === 'USER' && p.participant_user_id && p.invite_status) {
                return [
                  {
                    id: p.id,
                    name: p.friend?.display_name ?? 'Amigo',
                    userId: p.participant_user_id,
                    status: p.invite_status,
                  },
                ];
              }
              return p.kind === 'GUEST' && p.display_name
                ? [{ id: p.id, name: p.display_name }]
                : [];
            }),
          createdAt: row.created_at,
        })),
        moments: (moments.data ?? []).map((row): Moment => ({
          id: row.id,
          type: row.type,
          title: row.title,
          body: row.body,
          occurredOn: { date: row.occurred_on, precision: row.date_precision },
          completionId: row.completion_id,
          visibility: row.visibility,
          createdAt: row.created_at,
        })),
        captures: captureRows.map((row): Capture => ({
          id: row.id,
          caption: row.caption,
          takenOn: { date: row.taken_on, precision: row.date_precision },
          completionId: row.completion_id,
          momentId: row.moment_id,
          visibility: row.visibility,
          width: row.width,
          height: row.height,
          url: signed.get(row.storage_path) ?? null,
          thumbUrl: row.has_thumbnail
            ? (signed.get(row.thumb_path) ?? null)
            : (signed.get(row.storage_path) ?? null),
          createdAt: row.created_at,
        })),
        achievements: achievements.data.map((row): Achievement => ({
          id: row.id,
          name: row.custom_name ?? '',
          description: row.description,
          unlockedOn: { date: row.unlocked_on, precision: row.date_precision },
          iconUrl: row.icon_url,
          createdAt: row.created_at,
        })),
      };
      return journey;
    },

    async saveMoment(userGameId, momentId, input, isNew) {
      const fields = {
        type: input.type,
        title: input.title,
        body: input.body,
        occurred_on: input.occurredOn.date,
        date_precision: input.occurredOn.precision,
        completion_id: input.completionId,
      };
      if (isNew) {
        const row: ServerFilled<'game_moments', 'visibility'> = {
          id: momentId,
          user_game_id: userGameId,
          ...fields,
          ...(input.visibility && { visibility: input.visibility }),
        };
        await run(() => client.from('game_moments').insert(row as TablesInsert<'game_moments'>));
      } else {
        await run(() =>
          client
            .from('game_moments')
            .update({ ...fields, ...(input.visibility && { visibility: input.visibility }) })
            .eq('id', momentId),
        );
      }
    },

    trashMoment: (momentId) => trash('moment', momentId),

    async uploadCapture(userGameId, captureId, upload, details) {
      const userId = await currentUserId();
      if (!isCaptureMimeType(upload.mimeType)) {
        throw new LibraryFailure('invalid_input');
      }
      // Mesmo caminho que o trigger de `captures` gera a partir do id e do tipo.
      const base = `${userId}/captures/${captureId}`;
      const imagePath = `${base}.${captureExtension(upload.mimeType)}`;
      const thumbPath = `${base}.thumb.webp`;
      const bucket = client.storage.from(CAPTURE_BUCKET);

      // Retomável (ADR-058): o caminho vem do id da captura, então um envio anterior que
      // chegou ao Storage mas não à linha é reaproveitado em vez de falhar por "já existe".
      const sent = await bucket
        .upload(imagePath, upload.image, { contentType: upload.mimeType, upsert: false })
        .catch((error: unknown) => ({ data: null, error }));
      if (sent.error && !isAlreadyUploaded(sent.error)) {
        throw toLibraryFailure(sent.error);
      }
      let hasThumbnail = false;
      if (upload.thumbnail) {
        // Miniatura é conveniência: se falhar, a galeria usa o original.
        const { error } = await bucket.upload(thumbPath, upload.thumbnail, {
          contentType: 'image/webp',
          upsert: false,
        });
        hasThumbnail = !error || isAlreadyUploaded(error);
      }

      const row: ServerFilled<'captures', 'visibility' | 'storage_path'> = {
        id: captureId,
        user_game_id: userGameId,
        mime_type: upload.mimeType,
        size_bytes: upload.image.size,
        width: upload.width,
        height: upload.height,
        has_thumbnail: hasThumbnail,
        caption: details.caption,
        taken_on: details.takenOn.date,
        date_precision: details.takenOn.precision,
        completion_id: details.completionId,
        moment_id: details.momentId,
        ...(details.visibility && { visibility: details.visibility }),
      };
      try {
        await run(() => client.from('captures').insert(row as TablesInsert<'captures'>));
      } catch (error) {
        // Rejeitada pelo servidor: sem linha, os arquivos são órfãos e a política permite apagá-los.
        // Falha de rede: os arquivos ficam para a próxima tentativa reaproveitar.
        if (!isNetworkFailure(error)) {
          await bucket.remove(hasThumbnail ? [imagePath, thumbPath] : [imagePath]);
        }
        throw error;
      }
    },

    async updateCapture(captureId, details) {
      await run(() =>
        client
          .from('captures')
          .update({
            caption: details.caption,
            taken_on: details.takenOn.date,
            date_precision: details.takenOn.precision,
            completion_id: details.completionId,
            moment_id: details.momentId,
            ...(details.visibility && { visibility: details.visibility }),
          })
          .eq('id', captureId),
      );
    },

    trashCapture: (captureId) => trash('capture', captureId),

    async saveAchievement(userGameId, achievementId, input, isNew) {
      const fields = {
        custom_name: input.name,
        description: input.description,
        unlocked_on: input.unlockedOn.date,
        date_precision: input.unlockedOn.precision,
        icon_url: input.iconUrl,
      };
      await run(() =>
        isNew
          ? client
              .from('user_game_achievements')
              .insert({ id: achievementId, user_game_id: userGameId, ...fields })
          : client.from('user_game_achievements').update(fields).eq('id', achievementId),
      );
    },

    trashAchievement: (achievementId) => trash('achievement', achievementId),

    async logSession(userGameId, sessionId, input) {
      await run(() =>
        client.from('game_sessions').insert({
          id: sessionId,
          user_game_id: userGameId,
          local_date: input.localDate,
          tz: input.timeZone,
          duration_seconds: input.durationSeconds,
          platform_id: input.platformId,
          note: input.note,
        }),
      );
    },

    async updateSession(sessionId, input) {
      await run(() =>
        client
          .from('game_sessions')
          .update({
            local_date: input.localDate,
            duration_seconds: input.durationSeconds,
            platform_id: input.platformId,
            note: input.note,
          })
          .eq('id', sessionId),
      );
    },

    async trashSession(sessionId) {
      const { data } = await run(() =>
        client.rpc('trash_item', { p_entity: 'session', p_id: sessionId }),
      );
      if (!data) {
        throw new LibraryFailure('unknown');
      }
      return data;
    },

    async saveCompletion(userGameId, completionId, input) {
      // Parâmetros omitidos valem nulo (padrão da RPC): editar substitui os campos.
      await run(() =>
        client.rpc('save_completion', {
          p_completion_id: completionId,
          p_user_game_id: userGameId,
          p_date_precision: input.completedOn.precision,
          p_completed_on: input.completedOn.date ?? undefined,
          p_kind: input.kind,
          p_mode: input.mode,
          p_platform_id: input.platformId ?? undefined,
          p_duration_seconds: input.durationSeconds ?? undefined,
          p_rating: input.rating ?? undefined,
          p_notes: input.notes ?? undefined,
          p_visibility: input.visibility ?? undefined,
          p_participants: input.participants,
          p_friend_ids: input.friendIds ?? undefined,
          p_mark_completed: input.markCompleted,
          // Ausente = manter; nulo = apagar (a RPC lê vazio como apagar).
          ...(input.difficulty === undefined ? {} : { p_difficulty: input.difficulty ?? '' }),
        }),
      );
    },

    async trashCompletion(completionId, newStatus) {
      const { data } = await run(() =>
        client.rpc(
          'trash_item',
          newStatus
            ? {
                p_entity: 'completion',
                p_id: completionId,
                p_new_status: newStatus.status,
                p_hold_reason: newStatus.holdReason ?? undefined,
              }
            : { p_entity: 'completion', p_id: completionId },
        ),
      );
      if (!data) {
        throw new LibraryFailure('unknown');
      }
      return data;
    },
  };
}
