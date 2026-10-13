import type { ReactNode } from 'react';
import { Navigate, Outlet, useLocation, useSearchParams } from 'react-router';

import { safeRedirectPath } from '../../../shared/navigation';
import { Spinner } from '../../../shared/ui/Spinner';
import { useSessionState } from '../session-context';

export const SIGN_IN_PATH = '/entrar';

function FullPageLoading() {
  return (
    <div className="flex min-h-dvh items-center justify-center text-muted">
      <Spinner label="Carregando sua sessão" />
    </div>
  );
}

/**
 * Área autenticada. Só UX: quem decide o acesso aos dados é a RLS (ADR-023,
 * ADR-008). Sem sessão, leva ao login guardando o destino.
 */
export function RequireAuth({ anonymousRoot }: { anonymousRoot?: ReactNode }) {
  const state = useSessionState();
  const location = useLocation();

  if (state.status === 'loading') {
    return <FullPageLoading />;
  }
  if (state.status === 'anonymous') {
    // A raiz pública (landing) é para visitantes: não redireciona ao login.
    if (anonymousRoot && location.pathname === '/') {
      return anonymousRoot;
    }
    const redirect = `${location.pathname}${location.search}`;
    const search = redirect === '/' ? '' : `?redirect=${encodeURIComponent(redirect)}`;
    return <Navigate to={`${SIGN_IN_PATH}${search}`} replace />;
  }
  return <Outlet />;
}

/** Páginas de entrada/cadastro: quem já está logado segue para o destino. */
export function RedirectIfAuthenticated() {
  const state = useSessionState();
  const [searchParams] = useSearchParams();

  if (state.status === 'loading') {
    return <FullPageLoading />;
  }
  if (state.status === 'authenticated') {
    return <Navigate to={safeRedirectPath(searchParams.get('redirect'))} replace />;
  }
  return <Outlet />;
}
