import type { RouteObject } from 'react-router';

import { RedirectIfAuthenticated, RequireAuth } from '../features/auth/components/RouteGuards';
import { AuthCallbackPage } from '../features/auth/pages/AuthCallbackPage';
import { ForgotPasswordPage } from '../features/auth/pages/ForgotPasswordPage';
import { ResetPasswordPage } from '../features/auth/pages/ResetPasswordPage';
import { SignInPage } from '../features/auth/pages/SignInPage';
import { SignUpPage } from '../features/auth/pages/SignUpPage';
import { AppLayout } from '../features/shell/AppLayout';
import { APP_AREAS } from '../features/shell/navigation';
import { NotFoundPage, PlaceholderPage } from '../features/shell/PlaceholderPage';
import { PublicLayout } from '../features/shell/PublicLayout';

/**
 * Rotas (ADR-023, data router). Públicas: entrar, cadastrar, recuperar e
 * redefinir senha, retorno do Auth. O resto exige sessão (guard só de UX).
 */
export const appRoutes: RouteObject[] = [
  {
    element: <PublicLayout />,
    children: [
      {
        element: <RedirectIfAuthenticated />,
        children: [
          { path: '/entrar', element: <SignInPage /> },
          { path: '/cadastrar', element: <SignUpPage /> },
          { path: '/recuperar-senha', element: <ForgotPasswordPage /> },
        ],
      },
      // Precisam funcionar com a sessão vinda do link do e-mail.
      { path: '/redefinir-senha', element: <ResetPasswordPage /> },
      { path: '/auth/callback', element: <AuthCallbackPage /> },
    ],
  },
  {
    element: <RequireAuth />,
    children: [
      {
        element: <AppLayout />,
        children: APP_AREAS.map((area) => ({
          path: area.path,
          element: <PlaceholderPage title={area.label} description={area.description} />,
        })),
      },
    ],
  },
  { path: '*', element: <NotFoundPage /> },
];
