import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import { todayIn } from '../../domain/journey/dates';
import type {
  Completion,
  CompletionInput,
  Journey,
  SessionInput,
} from '../../domain/journey/types';
import { isLibraryFailure, type HoldReason, type UserGameStatus } from '../../domain/library/types';
import { useToast } from '../../shared/ui/toast-context';
import { useAccount, useCurrentUserId } from '../account/account-queries';
import { useDependencies } from '../core/dependencies-context';
import { gameDetailKey } from '../game/use-game';
import { myLibraryKey } from '../library/use-library';

export const journeyKey = (userId: string, userGameId: string) =>
  ['journey', userId, userGameId] as const;

export function useJourney(userGameId: string) {
  const { journey } = useDependencies();
  const userId = useCurrentUserId();
  return useQuery({
    queryKey: journeyKey(userId, userGameId),
    queryFn: () => journey.getJourney(userGameId),
  });
}

/** Fuso do usuário (configurações) e o "hoje" nele: padrão das datas do fato. */
export function useUserClock(): { timeZone: string; today: string } {
  const account = useAccount();
  const timeZone =
    account.data?.settings.timezone ?? Intl.DateTimeFormat().resolvedOptions().timeZone;
  return { timeZone, today: todayIn(timeZone) };
}

type ToastInput = Parameters<ReturnType<typeof useToast>['show']>[0];

function failureDescription(error: unknown): string {
  if (isLibraryFailure(error) && error.code === 'invalid_input') {
    return 'Algum dado ficou fora dos limites. Confira e tente de novo.';
  }
  if (isLibraryFailure(error) && error.code === 'network') {
    return 'Sem conexão. Nada mudou; tente de novo.';
  }
  return 'Nada mudou. Tente de novo.';
}

/**
 * Escrita da jornada com atualização otimista: aplica `optimistic` no cache
 * do jogo, desfaz se o servidor recusar e, no fim, recarrega jornada,
 * detalhe (tempo, histórico) e biblioteca — o servidor é a verdade.
 */
function useJourneyMutation<V, R>(
  userGameId: string,
  mutationFn: (variables: V) => Promise<R>,
  options: {
    optimistic?: (journey: Journey, variables: V) => Journey;
    success?: (variables: V, result: R) => ToastInput;
    errorTitle?: string;
  } = {},
) {
  const userId = useCurrentUserId();
  const queryClient = useQueryClient();
  const toast = useToast();
  const key = journeyKey(userId, userGameId);
  return useMutation({
    mutationFn,
    onMutate: async (variables: V) => {
      await queryClient.cancelQueries({ queryKey: key });
      const previous = queryClient.getQueryData<Journey>(key);
      if (previous && options.optimistic) {
        queryClient.setQueryData<Journey>(key, options.optimistic(previous, variables));
      }
      return { previous };
    },
    onError: (error, _variables, context) => {
      if (context?.previous) {
        queryClient.setQueryData(key, context.previous);
      }
      toast.show({
        tone: 'error',
        title: options.errorTitle ?? 'Não foi possível salvar.',
        description: failureDescription(error),
      });
    },
    onSuccess: (result, variables) => {
      if (options.success) {
        toast.show(options.success(variables, result));
      }
    },
    onSettled: () =>
      Promise.all([
        queryClient.invalidateQueries({ queryKey: key }),
        queryClient.invalidateQueries({ queryKey: gameDetailKey(userId, userGameId) }),
        queryClient.invalidateQueries({ queryKey: myLibraryKey(userId) }),
      ]),
  });
}

/** Aviso com "Desfazer" (restaura o lote da lixeira, ADR-019). */
function useUndoToast(userGameId: string) {
  const { data } = useDependencies();
  const userId = useCurrentUserId();
  const queryClient = useQueryClient();
  return (title: string, batchId: string): ToastInput => ({
    tone: 'info',
    title,
    description: 'Fica na lixeira por 30 dias.',
    action: {
      label: 'Desfazer',
      onAction: async () => {
        await data.restoreBatch(batchId);
        await Promise.all([
          queryClient.invalidateQueries({ queryKey: journeyKey(userId, userGameId) }),
          queryClient.invalidateQueries({ queryKey: gameDetailKey(userId, userGameId) }),
          queryClient.invalidateQueries({ queryKey: myLibraryKey(userId) }),
        ]);
      },
    },
  });
}

export interface SessionVariables {
  /** UUID v7 do cliente: id e chave de idempotência. */
  sessionId: string;
  input: SessionInput;
}

export function useLogSession(userGameId: string, title: string) {
  const { journey } = useDependencies();
  return useJourneyMutation(
    userGameId,
    ({ sessionId, input }: SessionVariables) => journey.logSession(userGameId, sessionId, input),
    {
      optimistic: (current, { sessionId, input }) => ({
        ...current,
        sessions: [
          {
            id: sessionId,
            localDate: input.localDate,
            durationSeconds: input.durationSeconds,
            platformId: input.platformId,
            note: input.note,
            createdAt: new Date().toISOString(),
          },
          ...current.sessions,
        ],
      }),
      success: () => ({ tone: 'success', title: `Sessão de ${title} registrada.` }),
    },
  );
}

export function useUpdateSession(userGameId: string) {
  const { journey } = useDependencies();
  return useJourneyMutation(
    userGameId,
    ({ sessionId, input }: SessionVariables) => journey.updateSession(sessionId, input),
    {
      optimistic: (current, { sessionId, input }) => ({
        ...current,
        sessions: current.sessions.map((session) =>
          session.id === sessionId
            ? {
                ...session,
                localDate: input.localDate,
                durationSeconds: input.durationSeconds,
                platformId: input.platformId,
                note: input.note,
              }
            : session,
        ),
      }),
      success: () => ({ tone: 'success', title: 'Sessão atualizada.' }),
    },
  );
}

export function useTrashSession(userGameId: string) {
  const { journey } = useDependencies();
  const undo = useUndoToast(userGameId);
  return useJourneyMutation(userGameId, (sessionId: string) => journey.trashSession(sessionId), {
    optimistic: (current, sessionId) => ({
      ...current,
      sessions: current.sessions.filter((session) => session.id !== sessionId),
    }),
    success: (_id, batchId) => undo('Sessão apagada.', batchId),
    errorTitle: 'Não foi possível apagar a sessão.',
  });
}

export interface CompletionVariables {
  completionId: string;
  input: CompletionInput;
}

export function useSaveCompletion(userGameId: string) {
  const { journey } = useDependencies();
  return useJourneyMutation(
    userGameId,
    ({ completionId, input }: CompletionVariables) =>
      journey.saveCompletion(userGameId, completionId, input),
    {
      optimistic: (current, { completionId, input }) => {
        const existing = current.completions.find((item) => item.id === completionId);
        const next: Completion = {
          id: completionId,
          completedOn: input.completedOn,
          kind: input.kind,
          mode: input.mode,
          platformId: input.platformId,
          durationSeconds: input.durationSeconds,
          rating: input.rating,
          notes: input.notes,
          visibility: input.visibility ?? existing?.visibility ?? 'PRIVATE',
          participants: input.participants.map((name, index) => ({
            id: `${completionId}-p${String(index)}`,
            name,
          })),
          createdAt: existing?.createdAt ?? new Date().toISOString(),
        };
        return {
          ...current,
          completions: existing
            ? current.completions.map((item) => (item.id === completionId ? next : item))
            : [...current.completions, next],
        };
      },
      success: () => ({ tone: 'success', title: 'Conclusão salva.' }),
    },
  );
}

export interface TrashCompletionVariables {
  completionId: string;
  /** Obrigatório ao apagar a última conclusão de um jogo Concluído. */
  newStatus?: { status: Exclude<UserGameStatus, 'COMPLETED'>; holdReason: HoldReason | null };
}

export function useTrashCompletion(userGameId: string) {
  const { journey } = useDependencies();
  const undo = useUndoToast(userGameId);
  return useJourneyMutation(
    userGameId,
    ({ completionId, newStatus }: TrashCompletionVariables) =>
      journey.trashCompletion(completionId, newStatus),
    {
      optimistic: (current, { completionId }) => ({
        ...current,
        completions: current.completions.filter((item) => item.id !== completionId),
      }),
      success: (_variables, batchId) => undo('Conclusão apagada.', batchId),
      errorTitle: 'Não foi possível apagar a conclusão.',
    },
  );
}
