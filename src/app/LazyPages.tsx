import { lazy, Suspense } from 'react';

import { Spinner } from '../shared/ui/Spinner';

/** Enquanto o pedaço da página (code splitting) chega. */
export function PageLoading() {
  return (
    <div className="flex min-h-[40dvh] items-center justify-center text-muted">
      <Spinner label="Carregando" />
    </div>
  );
}

const LandingPage = lazy(() =>
  import('../features/landing/LandingPage').then((module) => ({ default: module.LandingPage })),
);

/** Landing sob demanda: quem já tem sessão nunca baixa este pedaço. */
export function LazyLandingPage() {
  return (
    <Suspense fallback={<PageLoading />}>
      <LandingPage />
    </Suspense>
  );
}
