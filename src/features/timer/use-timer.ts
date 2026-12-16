import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router';

import {
  playedSeconds,
  type ActiveSession,
  type StopOptions,
  type StopResult,
} from '../../domain/journey/active-session';
import type { LibraryItem } from '../../domain/library/library';
import { isLibraryFailure } from '../../domain/library/types';
import { formatDuration } from '../../shared/format';
import { uuidv7 } from '../../shared/id';
import { useToast } from '../../shared/ui/toast-context';
import { useCurrentUserId } from '../account/account-queries';
import { useDependencies } from '../core/dependencies-context';
import { useChangeStatus } from '../library/use-library';

export const timerKey = (userId: string) => ['timer', userId] as const;

/**
 * Sessão em andamento no servidor (ADR-052). Relida ao voltar à aba e a cada
 * minuto: outra aba ou outro dispositivo podem ter iniciado ou encerrado.
 */
export function useActiveSession() {
  const { timer } = useDependencies();
  const userId = useCurrentUserId();
  return useQuery({
    queryKey: timerKey(userId),
    queryFn: () => timer.getCurrent(),
    refetchOnWindowFocus: true,
    refetchInterval: 60_000,
  });
}

/** Segundos jogados (sem pausas), recalculados a cada segundo a partir do servidor. */
export function usePlayed(session: ActiveSession | null | undefined): number {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    if (!session) {
      return undefined;
    }
    // Pausada, o relógio não corre: nada a recalcular.
    if (session.state === 'PAUSED') {
      return undefined;
    }
    const id = setInterval(() => {
      setNow(Date.now());
    }, 1000);
    return () => {
      clearInterval(id);
    };
  }, [session]);
  return session ? playedSeconds(session, now) : 0;
}

/** Depois de gravar a sessão, o servidor é a verdade: biblioteca, jornada, jogo e estatísticas. */
function useRefreshJourney() {
  const userId = useCurrentUserId();
  const queryClient = useQueryClient();
  return () =>
    Promise.all(
      ['timer', 'library', 'game', 'journey', 'hall', 'stats'].map((root) =>
        queryClient.invalidateQueries({ queryKey: [root, userId] }),
      ),
    );
}

/**
 * Iniciar sessão. O status não muda sozinho (ADR-012): se o jogo não está
 * "Jogando", o aviso só sugere marcar. `session_active` fica para quem chama
 * (a tela oferece encerrar a atual ou trocar de jogo).
 */
export function useStartSession() {
  const { timer } = useDependencies();
  const toast = useToast();
  const changeStatus = useChangeStatus();
  const refresh = useRefreshJourney();
  return useMutation({
    mutationFn: (item: LibraryItem) => timer.start(uuidv7(), item.userGameId, null),
    onSuccess: (_result, item) => {
      toast.show({
        tone: 'success',
        title: `Sessão de ${item.title} iniciada.`,
        ...(item.status !== 'PLAYING' && {
          description: 'O status continua o mesmo. Marcar como Jogando?',
          action: {
            label: 'Marcar como Jogando',
            onAction: () => {
              changeStatus.mutate({ item, status: 'PLAYING', holdReason: null });
            },
          },
        }),
      });
    },
    onError: (error) => {
      if (isLibraryFailure(error) && error.code === 'session_active') {
        return;
      }
      toast.show({ tone: 'error', title: 'Não foi possível iniciar a sessão.' });
    },
    onSettled: refresh,
  });
}

/**
 * Encerrar: o servidor calcula a duração. `NEEDS_CONFIRMATION` volta para a
 * tela pedir confirmação ou a duração real.
 */
export function useStopSession() {
  const { timer } = useDependencies();
  const toast = useToast();
  const navigate = useNavigate();
  const refresh = useRefreshJourney();
  return useMutation({
    mutationFn: (variables: { session: ActiveSession; options?: StopOptions }) =>
      timer.stop(variables.session.id, variables.options),
    onSuccess: (result: StopResult, { session }) => {
      if (result.status === 'SAVED') {
        toast.show({
          tone: 'success',
          title: `Sessão de ${session.title} registrada: ${formatDuration(result.durationSeconds)}`,
          action: {
            label: 'Ver no histórico',
            onAction: () => {
              void navigate(`/biblioteca/jogo/${session.userGameId}?aba=jornada`);
            },
          },
        });
      } else if (result.status === 'TOO_SHORT') {
        toast.show({
          tone: 'info',
          title: 'Sessão de menos de 1 min: nada foi registrado.',
        });
      }
    },
    onError: (error) => {
      toast.show({
        tone: 'error',
        title:
          isLibraryFailure(error) && error.code === 'invalid_input'
            ? 'Essa hora não vale: precisa ficar entre o último retomar e agora, com pelo menos 1 min jogado.'
            : 'Não foi possível encerrar a sessão.',
      });
    },
    onSettled: refresh,
  });
}

export function useCancelSession() {
  const { timer } = useDependencies();
  const toast = useToast();
  const refresh = useRefreshJourney();
  return useMutation({
    mutationFn: () => timer.cancel(),
    onSuccess: () => {
      toast.show({ tone: 'info', title: 'Sessão descartada. Nada foi registrado.' });
    },
    onSettled: refresh,
  });
}

export function useSwitchSessionGame() {
  const { timer } = useDependencies();
  const toast = useToast();
  const refresh = useRefreshJourney();
  return useMutation({
    mutationFn: (item: LibraryItem) => timer.switchGame(item.userGameId),
    onSuccess: (_result, item) => {
      toast.show({ tone: 'success', title: `A sessão agora é de ${item.title}.` });
    },
    onSettled: refresh,
  });
}

/** Pausar e retomar (ADR-060): idempotentes; não geram XP. */
export function usePauseResume() {
  const { timer } = useDependencies();
  const toast = useToast();
  const refresh = useRefreshJourney();
  return useMutation({
    mutationFn: (action: 'pause' | 'resume') =>
      action === 'pause' ? timer.pause() : timer.resume(),
    onError: () => {
      toast.show({ tone: 'error', title: 'Não foi possível pausar ou retomar a sessão.' });
    },
    onSettled: refresh,
  });
}
