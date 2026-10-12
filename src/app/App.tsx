import { useState } from 'react';
import { createBrowserRouter, RouterProvider } from 'react-router';

import type { AppDependencies } from '../features/core/dependencies-context';
import { AppProviders } from './AppProviders';
import { appRoutes } from './routes';

export function App({ dependencies }: { dependencies: AppDependencies }) {
  const [router] = useState(() => createBrowserRouter(appRoutes));

  return (
    <AppProviders dependencies={dependencies}>
      <RouterProvider router={router} />
    </AppProviders>
  );
}
