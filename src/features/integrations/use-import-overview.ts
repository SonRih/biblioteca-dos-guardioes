import { useQueries } from '@tanstack/react-query';

import { useDependencies } from '../core/dependencies-context';
import { integrationKeys, useIntegrationAccounts } from './integration-queries';

export interface ImportOverview {
  loading: boolean;
  /** Há alguma fonte conectada ou com jogos enviados? */
  hasAccounts: boolean;
  /** Jogos lidos das fontes que ainda esperam uma decisão (ligados, sugestões e sem par). */
  pending: number;
  imported: number;
  /** Sem par que ainda não foram procurados no IGDB. */
  searching: number;
}

/** Soma o resumo de cada fonte (Steam, Playnite…) para o assistente e o aviso da Biblioteca. */
export function useImportOverview(): ImportOverview {
  const { integrations } = useDependencies();
  const accounts = useIntegrationAccounts();
  const active = (accounts.data ?? []).filter(
    (account) => account.source !== 'CSV' && account.status !== 'DISCONNECTED',
  );
  const summaries = useQueries({
    queries: active.map((account) => ({
      queryKey: integrationKeys.summary(account.id),
      queryFn: () => integrations.summary(account.id),
    })),
  });
  return {
    // Só a primeira carga das contas: depois, o assistente não pode desmontar a tela da fonte.
    loading: accounts.isPending,
    hasAccounts: (accounts.data ?? []).some((account) => account.status !== 'DISCONNECTED'),
    pending: summaries.reduce(
      (sum, query) =>
        sum + (query.data ? query.data.linked + query.data.suggested + query.data.unmatched : 0),
      0,
    ),
    imported: summaries.reduce((sum, query) => sum + (query.data?.imported ?? 0), 0),
    searching: summaries.reduce((sum, query) => sum + (query.data?.igdbPending ?? 0), 0),
  };
}
