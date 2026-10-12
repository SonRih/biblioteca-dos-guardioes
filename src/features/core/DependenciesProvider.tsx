import type { ReactNode } from 'react';

import { DependenciesContext, type AppDependencies } from './dependencies-context';

export function DependenciesProvider({
  dependencies,
  children,
}: {
  dependencies: AppDependencies;
  children: ReactNode;
}) {
  return (
    <DependenciesContext.Provider value={dependencies}>{children}</DependenciesContext.Provider>
  );
}
