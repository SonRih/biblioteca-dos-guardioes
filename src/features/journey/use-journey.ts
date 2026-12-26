import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useNavigate } from 'react-router';

import { todayIn } from '../../domain/journey/dates';
import { buildHallCards, type HallGame } from '../../domain/journey/hall-of-fame';
import type {
  Achievement,
  AchievementInput,
  Capture,
  CaptureDetails,
  CaptureUpload,
  Completion,
  CompletionInput,
  Journey,
  Moment,
  MomentInput,
  SessionInput,
} from '../../domain/journey/types';
import { participantsFromInput } from '../../domain/journey/types';
import { isLibraryFailure, type HoldReason, type UserGameStatus } from '../../domain/library/types';
import { useToast } from '../../shared/ui/toast-context';
import { useAccount, useCurrentUserId } from '../account/account-queries';
import { useDependencies } from '../core/dependencies-context';
import { useFriends } from '../friends/use-social';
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
  if (isLibraryFailure(error) && error.code === 'storage_unavailable') {
    return 'Sem conexão e sem como guardar neste aparelho (pouco espaço ou armazenamento bloqueado pelo navegador). Libere espaço ou permita o armazenamento do site e tente de novo.';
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
        queryClient.invalidateQueries({ queryKey: hallKey(userId) }),
        queryClient.invalidateQueries({ queryKey: ['stats', userId] }),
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
          queryClient.invalidateQueries({ queryKey: hallKey(userId) }),
          queryClient.invalidateQueries({ queryKey: ['stats', userId] }),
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
  /** Conclusão nova: a carta do jogo chega ou evolui (ADR-102). */
  isNew?: boolean;
  input: CompletionInput;
}

export function useSaveCompletion(userGameId: string) {
  const navigate = useNavigate();
  const { journey } = useDependencies();
  const friends = useFriends();
  const friendNames = new Map(
    (friends.data ?? []).map((friend) => [friend.userId, friend.displayName]),
  );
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
          participants: participantsFromInput(
            completionId,
            input,
            existing?.participants,
            friendNames,
          ),
          createdAt: existing?.createdAt ?? new Date().toISOString(),
        };
        return {
          ...current,
          completions: existing
            ? current.completions.map((item) => (item.id === completionId ? next : item))
            : [...current.completions, next],
        };
      },
      success: ({ isNew }) => ({
        tone: 'success',
        title: 'Conclusão salva.',
        ...(isNew && {
          action: {
            label: 'Abrir a carta',
            onAction: () => navigate(`/cartas/abrir?jogo=${userGameId}`),
          },
        }),
      }),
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

export interface MomentVariables {
  momentId: string;
  input: MomentInput;
  isNew: boolean;
}

export function useSaveMoment(userGameId: string) {
  const { journey } = useDependencies();
  return useJourneyMutation(
    userGameId,
    ({ momentId, input, isNew }: MomentVariables) =>
      journey.saveMoment(userGameId, momentId, input, isNew),
    {
      optimistic: (current, { momentId, input, isNew }) => {
        const existing = current.moments.find((item) => item.id === momentId);
        const next: Moment = {
          id: momentId,
          type: input.type,
          title: input.title,
          body: input.body,
          occurredOn: input.occurredOn,
          completionId: input.completionId,
          visibility: input.visibility ?? existing?.visibility ?? 'PRIVATE',
          createdAt: existing?.createdAt ?? new Date().toISOString(),
        };
        return {
          ...current,
          moments: isNew
            ? [...current.moments, next]
            : current.moments.map((item) => (item.id === momentId ? next : item)),
        };
      },
      success: ({ input }) => ({
        tone: 'success',
        title: input.type === 'MILESTONE' ? 'Marco registrado.' : 'Momento registrado.',
      }),
    },
  );
}

export function useTrashMoment(userGameId: string) {
  const { journey } = useDependencies();
  const undo = useUndoToast(userGameId);
  return useJourneyMutation(userGameId, (momentId: string) => journey.trashMoment(momentId), {
    optimistic: (current, momentId) => ({
      ...current,
      moments: current.moments.filter((item) => item.id !== momentId),
    }),
    success: (_id, batchId) => undo('Momento apagado.', batchId),
    errorTitle: 'Não foi possível apagar o momento.',
  });
}

export interface CaptureVariables {
  captureId: string;
  upload: CaptureUpload;
  details: CaptureDetails;
}

/** Envio de captura: aparece na hora com uma prévia local; falhou, some. */
export function useUploadCapture(userGameId: string) {
  const { journey } = useDependencies();
  return useJourneyMutation(
    userGameId,
    ({ captureId, upload, details }: CaptureVariables) =>
      journey.uploadCapture(userGameId, captureId, upload, details),
    {
      optimistic: (current, { captureId, upload, details }) => {
        const preview = URL.createObjectURL(upload.thumbnail ?? upload.image);
        const capture: Capture = {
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
        };
        return { ...current, captures: [capture, ...current.captures] };
      },
      success: () => ({ tone: 'success', title: 'Captura enviada.' }),
      errorTitle: 'Não foi possível enviar a captura.',
    },
  );
}

export function useUpdateCapture(userGameId: string) {
  const { journey } = useDependencies();
  return useJourneyMutation(
    userGameId,
    ({ captureId, details }: { captureId: string; details: CaptureDetails }) =>
      journey.updateCapture(captureId, details),
    {
      optimistic: (current, { captureId, details }) => ({
        ...current,
        captures: current.captures.map((item) =>
          item.id === captureId
            ? { ...item, ...details, visibility: details.visibility ?? item.visibility }
            : item,
        ),
      }),
      success: () => ({ tone: 'success', title: 'Captura atualizada.' }),
    },
  );
}

export function useTrashCapture(userGameId: string) {
  const { journey } = useDependencies();
  const undo = useUndoToast(userGameId);
  return useJourneyMutation(userGameId, (captureId: string) => journey.trashCapture(captureId), {
    optimistic: (current, captureId) => ({
      ...current,
      captures: current.captures.filter((item) => item.id !== captureId),
    }),
    success: (_id, batchId) => undo('Captura apagada.', batchId),
    errorTitle: 'Não foi possível apagar a captura.',
  });
}

export interface AchievementVariables {
  achievementId: string;
  input: AchievementInput;
  isNew: boolean;
}

export function useSaveAchievement(userGameId: string) {
  const { journey } = useDependencies();
  return useJourneyMutation(
    userGameId,
    ({ achievementId, input, isNew }: AchievementVariables) =>
      journey.saveAchievement(userGameId, achievementId, input, isNew),
    {
      optimistic: (current, { achievementId, input, isNew }) => {
        const existing = current.achievements.find((item) => item.id === achievementId);
        const next: Achievement = {
          id: achievementId,
          name: input.name,
          description: input.description,
          unlockedOn: input.unlockedOn,
          iconUrl: input.iconUrl,
          createdAt: existing?.createdAt ?? new Date().toISOString(),
        };
        return {
          ...current,
          achievements: isNew
            ? [...current.achievements, next]
            : current.achievements.map((item) => (item.id === achievementId ? next : item)),
        };
      },
      success: ({ input }) => ({ tone: 'success', title: `Conquista "${input.name}" salva.` }),
    },
  );
}

export function useTrashAchievement(userGameId: string) {
  const { journey } = useDependencies();
  const undo = useUndoToast(userGameId);
  return useJourneyMutation(
    userGameId,
    (achievementId: string) => journey.trashAchievement(achievementId),
    {
      optimistic: (current, achievementId) => ({
        ...current,
        achievements: current.achievements.filter((item) => item.id !== achievementId),
      }),
      success: (_id, batchId) => undo('Conquista apagada.', batchId),
      errorTitle: 'Não foi possível apagar a conquista.',
    },
  );
}

export const hallKey = (userId: string) => ['hall', userId] as const;

/** Jogos com conclusões (Zerados e "Últimos zerados" do Início). */
function useHall<T>(select: (games: HallGame[]) => T) {
  const { journey } = useDependencies();
  const userId = useCurrentUserId();
  return useQuery({
    queryKey: hallKey(userId),
    queryFn: () => journey.listHallOfFame(),
    select,
    // URLs assinadas valem 1 h; renova antes.
    staleTime: 10 * 60 * 1000,
  });
}

export const useHallOfFame = () => useHall(buildHallCards);

const asIs = (games: HallGame[]) => games;
/** Os jogos zerados com cada conclusão, para comparar a carta de antes com a de agora (ADR-102). */
export const useHallGames = () => useHall(asIs);
