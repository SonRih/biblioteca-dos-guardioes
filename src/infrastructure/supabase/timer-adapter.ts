import type { PostgrestError } from '@supabase/supabase-js';
import { z } from 'zod';

import { LibraryFailure } from '../../domain/library/types';
import type { TimerPort } from '../../domain/ports/timer-port';
import type { AppSupabaseClient } from './client';
import { run, toLibraryFailure } from './library-adapter';

const currentSchema = z
  .object({
    id: z.string(),
    user_game_id: z.string(),
    platform_id: z.string().nullable(),
    started_at: z.string(),
    state: z.enum(['RUNNING', 'PAUSED']),
    accumulated_seconds: z.number(),
    resumed_at: z.string(),
    paused_at: z.string().nullable(),
    server_now: z.string(),
    title: z.string(),
    cover_url: z.string().nullable(),
    session_number: z.number(),
  })
  .nullable();

const stopSchema = z.object({
  status: z.enum(['SAVED', 'TOO_SHORT', 'NEEDS_CONFIRMATION']),
  session_id: z.string(),
  duration_seconds: z.number(),
});

/** Cronômetro pelas RPCs da ADR-052; o relógio local é corrigido pelo `server_now`. */
export function createSupabaseTimerAdapter(client: AppSupabaseClient): TimerPort {
  return {
    async getCurrent() {
      const { data } = await run(() => client.rpc('current_session'));
      const receivedAt = Date.now();
      const parsed = currentSchema.parse(data);
      if (!parsed) {
        return null;
      }
      return {
        id: parsed.id,
        userGameId: parsed.user_game_id,
        platformId: parsed.platform_id,
        title: parsed.title,
        coverUrl: parsed.cover_url,
        startedAt: parsed.started_at,
        state: parsed.state,
        accumulatedSeconds: parsed.accumulated_seconds,
        resumedAt: parsed.resumed_at,
        pausedAt: parsed.paused_at,
        sessionNumber: parsed.session_number,
        clockOffsetMs: Date.parse(parsed.server_now) - receivedAt,
      };
    },

    async start(sessionId, userGameId, platformId) {
      let response: { error: PostgrestError | null };
      try {
        response = await client.rpc('start_session', {
          p_session_id: sessionId,
          p_user_game_id: userGameId,
          ...(platformId !== null && { p_platform_id: platformId }),
        });
      } catch (error) {
        throw toLibraryFailure(error);
      }
      if (response.error) {
        // Já há cronômetro: a tela oferece encerrar a atual ou trocar de jogo.
        throw response.error.hint === 'session_active'
          ? new LibraryFailure('session_active')
          : toLibraryFailure(response.error);
      }
    },

    async pause() {
      await run(() => client.rpc('pause_session'));
    },

    async resume() {
      await run(() => client.rpc('resume_session'));
    },

    async switchGame(userGameId) {
      await run(() => client.rpc('switch_session_game', { p_user_game_id: userGameId }));
    },

    async stop(sessionId, options = {}) {
      const { data } = await run(() =>
        client.rpc('stop_session', {
          p_session_id: sessionId,
          ...(options.note ? { p_note: options.note } : {}),
          ...(options.confirmLong ? { p_confirm_long: true } : {}),
          ...(options.durationSeconds != null
            ? { p_duration_seconds: options.durationSeconds }
            : {}),
          ...(options.stoppedAt ? { p_stopped_at: options.stoppedAt } : {}),
        }),
      );
      const parsed = stopSchema.parse(data);
      return {
        status: parsed.status,
        sessionId: parsed.session_id,
        durationSeconds: parsed.duration_seconds,
      };
    },

    async cancel() {
      await run(() => client.rpc('cancel_session'));
    },
  };
}
