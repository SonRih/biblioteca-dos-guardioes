import type { ComponentType } from 'react';
import type { RouteObject } from 'react-router';

import { RedirectIfAuthenticated, RequireAuth } from '../features/auth/components/RouteGuards';
import { AuthCallbackPage } from '../features/auth/pages/AuthCallbackPage';
import { ForgotPasswordPage } from '../features/auth/pages/ForgotPasswordPage';
import { ResetPasswordPage } from '../features/auth/pages/ResetPasswordPage';
import { SignInPage } from '../features/auth/pages/SignInPage';
import { SignUpPage } from '../features/auth/pages/SignUpPage';
import { ACCOUNT_DELETED_PATH } from '../features/data/DeleteAccountSection';
import { NotFoundPage, RouteErrorPage } from '../features/landing/ErrorPages';
import { ONBOARDING_PATH, RequireOnboarding } from '../features/onboarding/RequireOnboarding';
import { SettingsIndex, SettingsLayout } from '../features/settings/SettingsLayout';
import { LegacyHallRedirect } from '../features/shell/LegacyHallRedirect';
import { AppLayout } from '../features/shell/AppLayout';
import { APP_AREAS } from '../features/shell/navigation';
import { PlaceholderPage } from '../features/shell/PlaceholderPage';
import { PublicLayout } from '../features/shell/PublicLayout';
import { LazyLandingPage, PageLoading } from './LazyPages';

/**
 * Code splitting por rota: cada página vem num pedaço próprio, carregado na
 * primeira visita. Shell, guards e páginas de entrada ficam no pacote inicial
 * (são o caminho de quem chega).
 */
function page<M>(load: () => Promise<M>, pick: (module: M) => ComponentType): RouteObject['lazy'] {
  return async () => ({ Component: pick(await load()) });
}

/** Áreas já construídas; as demais seguem como placeholder (ADR-033). */
const AREA_PAGES: Partial<Record<string, RouteObject['lazy']>> = {
  '/franquias': page(
    () => import('../features/franchises/FranchisesPage'),
    (module) => module.FranchisesPage,
  ),
  '/cartas': page(
    () => import('../features/cards/CardsPage'),
    (module) => module.CardsPage,
  ),
  '/guarda-roupa': page(
    () => import('../features/wardrobe/WardrobePage'),
    (module) => module.WardrobePage,
  ),
  '/novidades': page(
    () => import('../features/changelog/ChangelogPage'),
    (module) => module.ChangelogPage,
  ),
  '/': page(
    () => import('../features/home/HomePage'),
    (module) => module.HomePage,
  ),
  '/biblioteca': page(
    () => import('../features/library/LibraryPage'),
    (module) => module.LibraryPage,
  ),
  '/perfil': page(
    () => import('../features/profile/ProfilePage'),
    (module) => module.ProfilePage,
  ),
  '/estatisticas': page(
    () => import('../features/stats/StatsPage'),
    (module) => module.StatsPage,
  ),
  '/colecoes': page(
    () => import('../features/collections/CollectionsPage'),
    (module) => module.CollectionsPage,
  ),
  '/wishlist': page(
    () => import('../features/wishlist/WishlistPage'),
    (module) => module.WishlistPage,
  ),
  '/companheiros': page(
    () => import('../features/companions/CompanionsPage'),
    (module) => module.CompanionsPage,
  ),
  '/zerados': page(
    () => import('../features/hall/HallOfFamePage'),
    (module) => module.HallOfFamePage,
  ),
  '/feed': page(
    () => import('../features/feed/FeedPage'),
    (module) => module.FeedPage,
  ),
  '/amigos': page(
    () => import('../features/friends/FriendsPage'),
    (module) => module.FriendsPage,
  ),
};

/** Configurações em seções (Fase 13A): cada seção tem a própria rota. */
const SETTINGS_PAGES: { path: string; lazy: RouteObject['lazy'] }[] = [
  {
    path: 'conta',
    lazy: page(
      () => import('../features/settings/SettingsPages'),
      (module) => module.SettingsAccountPage,
    ),
  },
  {
    path: 'perfil',
    lazy: page(
      () => import('../features/settings/SettingsPages'),
      (module) => module.SettingsProfilePage,
    ),
  },
  {
    path: 'privacidade',
    lazy: page(
      () => import('../features/settings/SettingsPages'),
      (module) => module.SettingsPrivacyPage,
    ),
  },
  {
    path: 'preferencias',
    lazy: page(
      () => import('../features/settings/SettingsPages'),
      (module) => module.SettingsPreferencesPage,
    ),
  },
  {
    path: 'feed',
    lazy: page(
      () => import('../features/settings/SettingsPages'),
      (module) => module.SettingsFeedPage,
    ),
  },
  {
    path: 'importar',
    lazy: page(
      () => import('../features/settings/SettingsPages'),
      (module) => module.SettingsImportPage,
    ),
  },
  {
    path: 'sincronizacao',
    lazy: page(
      () => import('../features/settings/SettingsPages'),
      (module) => module.SettingsSyncPage,
    ),
  },
  {
    path: 'dados',
    lazy: page(
      () => import('../features/settings/SettingsPages'),
      (module) => module.SettingsDataPage,
    ),
  },
];

/**
 * Rotas (ADR-023, data router). Públicas: landing (`/` para visitantes),
 * páginas legais, entrar, cadastrar, recuperar e redefinir senha, retorno do
 * Auth. O resto exige sessão (guard só de UX). Erros de rota caem na página de
 * erro genérica, sem detalhes técnicos.
 */
const routes: RouteObject[] = [
  {
    path: '/termos',
    lazy: page(
      () => import('../features/landing/LegalPages'),
      (module) => module.TermsPage,
    ),
  },
  {
    path: '/privacidade',
    lazy: page(
      () => import('../features/landing/LegalPages'),
      (module) => module.PrivacyPage,
    ),
  },
  // Perfil público: o que a RLS devolver para quem olha (ADR-018).
  {
    path: '/u/:username',
    lazy: page(
      () => import('../features/public-profile/PublicProfilePage'),
      (module) => module.PublicProfilePage,
    ),
  },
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
      {
        path: ACCOUNT_DELETED_PATH,
        lazy: page(
          () => import('../features/data/AccountDeletedPage'),
          (module) => module.AccountDeletedPage,
        ),
      },
    ],
  },
  {
    // Em `/`, o visitante vê a landing; quem está logado, o Início.
    element: <RequireAuth anonymousRoot={<LazyLandingPage />} />,
    children: [
      // Primeiro login (doc 03): fora do shell, sem navegação.
      {
        element: <PublicLayout />,
        children: [
          {
            path: ONBOARDING_PATH,
            lazy: page(
              () => import('../features/onboarding/OnboardingPage'),
              (module) => module.OnboardingPage,
            ),
          },
        ],
      },
      {
        element: <RequireOnboarding />,
        children: [
          // Presente em tela cheia (ADR-095).
          {
            path: '/presente/:edicao?',
            lazy: page(
              () => import('../features/gifts/GiftPage'),
              (module) => module.GiftPage,
            ),
          },
          // Envelopes das cartas novas em tela cheia (ADR-102).
          {
            path: '/cartas/abrir',
            lazy: page(
              () => import('../features/cards/CardOpeningPage'),
              (module) => module.CardOpeningPage,
            ),
          },
          // Criador de Guardiões em tela cheia (ADR-096).
          {
            path: '/personagem',
            lazy: page(
              () => import('../features/companions/CreatorPages'),
              (module) => module.MyCreatorPage,
            ),
          },
          {
            path: '/companheiros/:companionId/personagem',
            lazy: page(
              () => import('../features/companions/CreatorPages'),
              (module) => module.HeroCreatorPage,
            ),
          },
          // Retrospectiva em tela cheia: sem menu nem cabeçalho (ADR-087, emenda).
          {
            path: '/retrospectiva/:ano?',
            lazy: page(
              () => import('../features/retrospective/RetrospectivePage'),
              (module) => module.RetrospectivePage,
            ),
          },
          {
            element: <AppLayout />,
            children: [
              {
                path: '/configuracoes',
                element: <SettingsLayout />,
                children: [
                  { index: true, element: <SettingsIndex /> },
                  ...SETTINGS_PAGES.map(({ path, lazy }): RouteObject => ({ path, lazy })),
                ],
              },
              {
                path: '/ajuda/importar',
                lazy: page(
                  () => import('../features/integrations/ImportGuidePage'),
                  (module) => module.ImportGuidePage,
                ),
              },
              ...APP_AREAS.filter((area) => area.path !== '/configuracoes').map(
                (area): RouteObject => {
                  const lazyPage = AREA_PAGES[area.path];
                  return lazyPage
                    ? { path: area.path, lazy: lazyPage }
                    : {
                        path: area.path,
                        element: (
                          <PlaceholderPage title={area.label} description={area.description} />
                        ),
                      };
                },
              ),
              {
                path: '/biblioteca/adicionar',
                lazy: page(
                  () => import('../features/library/AddGamePage'),
                  (module) => module.AddGamePage,
                ),
              },
              {
                path: '/wishlist/adicionar',
                lazy: page(
                  () => import('../features/wishlist/WishlistAddPage'),
                  (module) => module.WishlistAddPage,
                ),
              },
              {
                path: '/colecoes/:collectionId',
                lazy: page(
                  () => import('../features/collections/CollectionDetailPage'),
                  (module) => module.CollectionDetailPage,
                ),
              },
              {
                path: '/hall-da-fama',
                element: <LegacyHallRedirect />,
              },
              {
                path: '/hall-da-fama/:userGameId',
                element: <LegacyHallRedirect />,
              },
              {
                path: '/zerados/:userGameId',
                lazy: page(
                  () => import('../features/hall/HallGamePage'),
                  (module) => module.HallGamePage,
                ),
              },
              {
                path: '/medalhas',
                lazy: page(
                  () => import('../features/progress/MedalsPage'),
                  (module) => module.MedalsPage,
                ),
              },
              {
                path: '/revisar',
                lazy: page(
                  () => import('../features/review/ReviewPage'),
                  (module) => module.ReviewPage,
                ),
              },
              {
                path: '/cartao',
                lazy: page(
                  () => import('../features/cards/MyCardPage'),
                  (module) => module.MyCardPage,
                ),
              },
              {
                path: '/registrar',
                lazy: page(
                  () => import('../features/journey/QuickRegisterPage'),
                  (module) => module.QuickRegisterPage,
                ),
              },
              {
                path: '/laboratorio',
                lazy: page(
                  () => import('../features/lab/LabPage'),
                  (module) => module.LabPage,
                ),
              },
              {
                path: '/progresso',
                lazy: page(
                  () => import('../features/progress/ProgressPage'),
                  (module) => module.ProgressPage,
                ),
              },
              {
                path: '/companheiros/:companionId',
                lazy: page(
                  () => import('../features/companions/CompanionPage'),
                  (module) => module.CompanionPage,
                ),
              },
              {
                path: '/estatisticas/quanto-paguei',
                lazy: page(
                  () => import('../features/prices/PaidPricesPage'),
                  (module) => module.PaidPricesPage,
                ),
              },
              {
                path: '/estatisticas/ano/:ano',
                lazy: page(
                  () => import('../features/stats/YearRecapPage'),
                  (module) => module.YearRecapPage,
                ),
              },
              {
                path: '/biblioteca/jogo/:userGameId',
                lazy: page(
                  () => import('../features/game/GamePage'),
                  (module) => module.GamePage,
                ),
              },
            ],
          },
        ],
      },
    ],
  },
  { path: '*', element: <NotFoundPage /> },
];

export const appRoutes: RouteObject[] = [
  { errorElement: <RouteErrorPage />, hydrateFallbackElement: <PageLoading />, children: routes },
];
