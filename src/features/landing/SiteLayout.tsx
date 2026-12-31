import type { ReactNode } from 'react';
import { Link, Outlet } from 'react-router';

import { Logo } from '../../shared/ui/Logo';
import { useSessionState } from '../auth/session-context';

export function SiteHeader() {
  const session = useSessionState();
  return (
    <header className="sticky top-0 z-30 border-b border-border/60 bg-background/90 backdrop-blur">
      <div className="mx-auto flex max-w-[100rem] items-center justify-between gap-2 px-4 py-3 max-[360px]:px-3 sm:px-[4%]">
        <Link to="/" aria-label="Biblioteca dos Guardiões, página inicial">
          <Logo />
        </Link>
        <nav aria-label="Conta" className="flex shrink-0 items-center gap-1 text-sm sm:gap-2">
          {session.status === 'authenticated' ? (
            <Link
              to="/"
              className="whitespace-nowrap rounded-md bg-accent px-3 py-2 font-medium text-on-accent hover:bg-accent-hover"
            >
              Abrir <span className="max-sm:hidden">minha biblioteca</span>
            </Link>
          ) : (
            <>
              <Link
                to="/entrar"
                className="whitespace-nowrap rounded-md px-3 py-2 text-muted hover:bg-surface-raised hover:text-text max-[360px]:px-2 min-[361px]:max-sm:border min-[361px]:max-sm:border-border-strong max-sm:text-text"
              >
                Entrar
              </Link>
              <Link
                to="/cadastrar"
                className="whitespace-nowrap rounded-lg bg-accent px-4 py-2 font-semibold text-on-accent hover:bg-accent-hover max-sm:hidden"
              >
                Criar conta
              </Link>
            </>
          )}
        </nav>
      </div>
    </header>
  );
}

export function SiteFooter() {
  return (
    <footer className="border-t border-border/60">
      <div className="mx-auto flex max-w-[100rem] flex-col gap-3 px-4 py-8 sm:px-[4%] text-sm text-muted sm:flex-row sm:items-center sm:justify-between">
        <p>Biblioteca dos Guardiões — feita por quem joga, para quem joga.</p>
        <nav aria-label="Informações legais" className="flex gap-4">
          <Link to="/termos" className="hover:text-text tap">
            Termos de uso
          </Link>
          <Link to="/privacidade" className="hover:text-text">
            Privacidade
          </Link>
        </nav>
      </div>
    </footer>
  );
}

/** Páginas públicas do site: landing, páginas legais, 404 e erro. */
export function SiteLayout({ children }: { children?: ReactNode }) {
  return (
    <div className="flex min-h-dvh flex-col">
      <a
        href="#conteudo"
        className="sr-only focus:not-sr-only focus:absolute focus:left-4 focus:top-4 focus:z-50 focus:rounded focus:bg-surface-raised focus:px-3 focus:py-2"
      >
        Ir para o conteúdo
      </a>
      <SiteHeader />
      <main id="conteudo" className="flex-1">
        {children ?? <Outlet />}
      </main>
      <SiteFooter />
    </div>
  );
}
