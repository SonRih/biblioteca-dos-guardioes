import { useQuery } from '@tanstack/react-query';

import { useCurrentUserId } from '../account/account-queries';
import { useDependencies } from '../core/dependencies-context';

export function useFranchises() {
  const { stats } = useDependencies();
  const userId = useCurrentUserId();
  return useQuery({
    queryKey: ['franchises', userId],
    queryFn: () => stats.franchises(),
    staleTime: 5 * 60_000,
  });
}
