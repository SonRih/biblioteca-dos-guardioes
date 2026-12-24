import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import type {
  ImportStatus,
  IntegrationSource,
  ResolveAction,
  ReviewFilter,
  StagedEntry,
} from '../../domain/integrations/types';
import { useDependencies } from '../core/dependencies-context';

export const integrationKeys = {
  all: ['integrations'] as const,
  accounts: ['integrations', 'accounts'] as const,
  summary: (accountId: string) => ['integrations', 'summary', accountId] as const,
  review: (accountId: string, filter: ReviewFilter) =>
    ['integrations', 'review', accountId, filter] as const,
  suggestions: ['integrations', 'suggestions'] as const,
  lastRun: ['integrations', 'last-run'] as const,
  runs: ['integrations', 'runs'] as const,
  visibility: ['integrations', 'visibility'] as const,
  gameSources: (userGameId: string) => ['integrations', 'game-sources', userGameId] as const,
};

export const REVIEW_PAGE_SIZE = 50;

export function useIntegrationAccounts() {
  const { integrations } = useDependencies();
  return useQuery({
    queryKey: integrationKeys.accounts,
    queryFn: () => integrations.listAccounts(),
  });
}

export function useImportSummary(accountId: string) {
  const { integrations } = useDependencies();
  return useQuery({
    queryKey: integrationKeys.summary(accountId),
    queryFn: () => integrations.summary(accountId),
  });
}

export function useImportReview(accountId: string, filter: ReviewFilter, limit: number) {
  const { integrations } = useDependencies();
  return useQuery({
    queryKey: [...integrationKeys.review(accountId, filter), limit],
    queryFn: () => integrations.review(accountId, filter, limit, 0),
  });
}

export function useImportVisibility() {
  const { integrations } = useDependencies();
  return useQuery({
    queryKey: integrationKeys.visibility,
    queryFn: () => integrations.importVisibilityOverview(),
    retry: false,
  });
}

export function useImportSuggestions() {
  const { integrations } = useDependencies();
  return useQuery({
    queryKey: integrationKeys.suggestions,
    queryFn: () => integrations.listSuggestions(),
  });
}

export function useLastImportRun() {
  const { integrations } = useDependencies();
  return useQuery({ queryKey: integrationKeys.lastRun, queryFn: () => integrations.lastRun() });
}

/** Histórico da central: as últimas importações que criaram jogos ou conclusões. */
export function useImportRuns() {
  const { integrations } = useDependencies();
  return useQuery({ queryKey: integrationKeys.runs, queryFn: () => integrations.listRuns(10) });
}

export function useGameSources(userGameId: string) {
  const { integrations } = useDependencies();
  return useQuery({
    queryKey: integrationKeys.gameSources(userGameId),
    queryFn: () => integrations.gameSources(userGameId),
    retry: false,
  });
}

/**
 * Mutações da importação. Só o que muda a biblioteca recarrega tudo (Biblioteca, jogo, stats); o que
 * mexe apenas na conexão ou na revisão recarrega só as integrações. Antes, um arquivo de 1.500 jogos
 * (8 lotes) recarregava o app inteiro 8 vezes.
 */
export function useIntegrationActions() {
  const { integrations } = useDependencies();
  const queryClient = useQueryClient();
  const refreshAll = () => queryClient.invalidateQueries();
  const refreshOwn = () => queryClient.invalidateQueries({ queryKey: integrationKeys.all });

  return {
    connect: useMutation({
      mutationFn: (input: { source: IntegrationSource; externalId: string; name?: string }) =>
        integrations.connect(input.source, input.externalId, input.name),
      onSuccess: refreshOwn,
    }),
    disconnect: useMutation({
      mutationFn: (input: { source: IntegrationSource; removeStaging: boolean }) =>
        integrations.disconnect(input.source, input.removeStaging),
      onSuccess: refreshOwn,
    }),
    stage: useMutation({
      mutationFn: (input: { accountId: string; entries: StagedEntry[] }) =>
        integrations.stage(input.accountId, input.entries),
      onSuccess: refreshOwn,
    }),
    resolveEntry: useMutation({
      mutationFn: (input: { entryId: string; action: ResolveAction; gameId?: string }) =>
        integrations.resolveEntry(input.entryId, input.action, input.gameId),
      onSuccess: refreshOwn,
    }),
    accept: useMutation({
      mutationFn: (input: { accountId: string; entryIds: string[] | null; status: ImportStatus }) =>
        integrations.accept(input.accountId, input.entryIds, input.status),
      onSuccess: refreshAll,
    }),
    resolveSuggestion: useMutation({
      mutationFn: (input: { id: string; accept: boolean }) =>
        integrations.resolveSuggestion(input.id, input.accept),
      onSuccess: refreshAll,
    }),
    setSyncOnOpen: useMutation({
      mutationFn: (input: { accountId: string; enabled: boolean }) =>
        integrations.setSyncOnOpen(input.accountId, input.enabled),
      onSuccess: refreshOwn,
    }),
    applyImportVisibility: useMutation({
      mutationFn: () => integrations.applyImportVisibilityDefault(),
      onSuccess: refreshAll,
    }),
    dismissImportVisibility: useMutation({
      mutationFn: () => integrations.dismissImportVisibilityPrompt(),
      onSuccess: refreshOwn,
    }),
    undo: useMutation({ mutationFn: () => integrations.undoLast(), onSuccess: refreshAll }),
  };
}
