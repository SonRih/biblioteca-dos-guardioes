import { render } from '@testing-library/react';
import { createMemoryRouter, RouterProvider } from 'react-router';

import type { AppDependencies } from '../features/core/dependencies-context';
import { AppProviders } from './AppProviders';
import { appRoutes } from './routes';

/** Renderiza a aplicação inteira numa rota, com dependências falsas. */
export function renderApp(path: string, dependencies: AppDependencies) {
  const router = createMemoryRouter(appRoutes, { initialEntries: [path] });
  const result = render(
    <AppProviders dependencies={dependencies}>
      <RouterProvider router={router} />
    </AppProviders>,
  );
  return { ...result, router };
}
