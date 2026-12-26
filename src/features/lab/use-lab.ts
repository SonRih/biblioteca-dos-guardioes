import { useQuery } from '@tanstack/react-query';

import { useCurrentUserId } from '../account/account-queries';
import { useDependencies } from '../core/dependencies-context';

export const labKey = (userId: string) => ['lab', userId] as const;

/**
 * Estado do laboratório; `null` para quem não é conta de testes. Também é a chave do que ainda não é
 * para todo mundo: tela em avaliação aparece só quando isto não é nulo (ADR-098).
 */
export function useLab() {
  const { lab } = useDependencies();
  const userId = useCurrentUserId();
  return useQuery({
    queryKey: labKey(userId),
    queryFn: () => lab.getState(),
    // O papel não muda durante o uso, e quase ninguém o tem: uma leitura por visita basta.
    staleTime: Infinity,
    retry: false,
  });
}
