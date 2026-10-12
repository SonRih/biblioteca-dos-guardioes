import type { ReactNode } from 'react';
import type { RouteObject } from 'react-router';

import { RedirectIfAuthenticated, RequireAuth } from '../features/auth/components/RouteGuards';
import { AuthCallbackPage } from '../features/auth/pages/AuthCallbackPage';
import { AccountDeletedPage } from '../features/data/AccountDeletedPage';
import { ACCOUNT_DELETED_PATH } from '../features/data/DeleteAccountSection';
import { ForgotPasswordPage } from '../features/auth/pages/ForgotPasswordPage';
import { ResetPasswordPage } from '../features/auth/pages/ResetPasswordPage';
import { SignInPage } from '../features/auth/pages/SignInPage';
import { SignUpPage } from '../features/auth/pages/SignUpPage';
import { AppLayout } from '../features/shell/AppLayout';
import { APP_AREAS } from '../features/shell/navigation';
import { OnboardingPage } from '../features/onboarding/OnboardingPage';
import { ONBOARDING_PATH, RequireOnboarding } from '../features/onboarding/RequireOnboarding';
import { ProfilePage } from '../features/profile/ProfilePage';
import { SettingsPage } from '../features/settings/SettingsPage';
import { NotFoundPage, PlaceholderPage } from '../features/shell/PlaceholderPage';
import { PublicLayout } from '../features/shell/PublicLayout';

/** Áreas já construídas; as demais seguem como placeholder (ADR-033). */
const AREA_PAGES: Partial<Record<string, ReactNode>> = {
  '/perfil': <ProfilePage />,
  '/configuracoes': <SettingsPage />,
};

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
      { path: ACCOUNT_DELETED_PATH, element: <AccountDeletedPage /> },
    ],
  },
  {
    element: <RequireAuth />,
    children: [
      // Primeiro login (doc 03): fora do shell, sem navegação.
      {
        element: <PublicLayout />,
        children: [{ path: ONBOARDING_PATH, element: <OnboardingPage /> }],
      },
      {
        element: <RequireOnboarding />,
        children: [
          {
            element: <AppLayout />,
            children: APP_AREAS.map((area) => ({
              path: area.path,
              element: AREA_PAGES[area.path] ?? (
                <PlaceholderPage title={area.label} description={area.description} />
              ),
            })),
          },
        ],
      },
    ],
  },
  { path: '*', element: <NotFoundPage /> },
];
