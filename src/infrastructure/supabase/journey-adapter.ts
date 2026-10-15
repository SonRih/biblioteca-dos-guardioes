import type { JourneyPort } from '../../domain/ports/journey-port';
import type { Completion, Journey, Moment, Session } from '../../domain/journey/types';
import { LibraryFailure } from '../../domain/library/types';
import type { AppSupabaseClient } from './client';
import { run } from './library-adapter';

export function createSupabaseJourneyAdapter(client: AppSupabaseClient): JourneyPort {
  return {
    async getJourney(userGameId) {
      const [sessions, completions, moments] = await Promise.all([
        run(() =>
          client
            .from('game_sessions')
            .select('id, local_date, duration_seconds, platform_id, note, created_at')
            .eq('user_game_id', userGameId)
            .is('deleted_at', null)
            .order('local_date', { ascending: false })
            .limit(500),
        ),
        run(() =>
          client
            .from('game_completions')
            .select(
              'id, completed_on, date_precision, kind, mode, platform_id, duration_seconds, rating, notes, visibility, created_at, participants:completion_participants(id, kind, display_name, deleted_at, created_at)',
            )
            .eq('user_game_id', userGameId)
            .is('deleted_at', null),
        ),
        run(() =>
          client
            .from('game_moments')
            .select('id, type, title, body, occurred_on, date_precision, visibility, created_at')
            .eq('user_game_id', userGameId)
            .is('deleted_at', null)
            .limit(500),
        ),
      ]);

      const journey: Journey = {
        userGameId,
        sessions: (sessions.data ?? []).map((row): Session => ({
          id: row.id,
          localDate: row.local_date,
          durationSeconds: row.duration_seconds,
          platformId: row.platform_id,
          note: row.note,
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
          notes: row.notes,
          visibility: row.visibility,
          // Fase 5: só participantes por nome (GUEST), ativos, na ordem em que entraram.
          participants: row.participants
            .filter((p) => p.deleted_at === null && p.kind === 'GUEST' && p.display_name)
            .sort((a, b) => a.created_at.localeCompare(b.created_at))
            .map((p) => ({ id: p.id, name: p.display_name ?? '' })),
          createdAt: row.created_at,
        })),
        moments: (moments.data ?? []).map((row): Moment => ({
          id: row.id,
          type: row.type,
          title: row.title,
          body: row.body,
          occurredOn: { date: row.occurred_on, precision: row.date_precision },
          completionId: null,
          visibility: row.visibility,
          createdAt: row.created_at,
        })),
      };
      return journey;
    },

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
          p_mark_completed: input.markCompleted,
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
