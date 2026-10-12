import { Link, Outlet } from 'react-router';

export function Brand() {
  return (
    <span className="font-display text-xl tracking-tight">
      Biblioteca dos <span className="text-accent">Guardiões</span>
    </span>
  );
}

/** Páginas sem sessão: entrar, cadastrar, recuperar senha. */
export function PublicLayout() {
  return (
    <div className="flex min-h-dvh flex-col bg-[radial-gradient(ellipse_at_top,rgba(240,166,58,0.08),transparent_60%)]">
      <header className="px-6 py-5">
        <Link to="/" aria-label="Biblioteca dos Guardiões, início">
          <Brand />
        </Link>
      </header>
      <main className="flex flex-1 items-start justify-center px-4 pb-16 pt-6 sm:pt-12">
        <Outlet />
      </main>
    </div>
  );
}
