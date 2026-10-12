import { useMutation } from '@tanstack/react-query';
import { Link, NavLink, Outlet } from 'react-router';

import { cn } from '../../shared/cn';
import { Button } from '../../shared/ui/Button';
import { useToast } from '../../shared/ui/toast-context';
import { authErrorMessage } from '../auth/messages';
import { useSessionState } from '../auth/session-context';
import { useDependencies } from '../core/dependencies-context';
import { APP_AREAS } from './navigation';
import { Brand } from './PublicLayout';

/** Shell da área autenticada: marca, navegação das áreas e saída. */
export function AppLayout() {
  const { auth } = useDependencies();
  const session = useSessionState();
  const toast = useToast();
  const signOut = useMutation({
    mutationFn: () => auth.signOut(),
    onError: (error) => {
      toast.show({
        tone: 'error',
        title: 'Não foi possível sair.',
        description: authErrorMessage(error),
      });
    },
  });

  const email = session.status === 'authenticated' ? session.session.email : null;

  return (
    <div className="min-h-dvh">
      <a
        href="#conteudo"
        className="sr-only focus:not-sr-only focus:absolute focus:left-4 focus:top-4 focus:z-50 focus:rounded focus:bg-surface-raised focus:px-3 focus:py-2"
      >
        Ir para o conteúdo
      </a>
      <header className="border-b border-border bg-surface/80">
        <div className="mx-auto flex max-w-6xl items-center gap-4 px-4 py-3">
          <Link to="/" aria-label="Início">
            <Brand />
          </Link>
          <div className="ml-auto flex items-center gap-3">
            {email && <span className="hidden text-sm text-muted sm:inline">{email}</span>}
            <Button
              variant="ghost"
              size="sm"
              loading={signOut.isPending}
              onClick={() => {
                signOut.mutate();
              }}
            >
              Sair
            </Button>
          </div>
        </div>
        <nav aria-label="Áreas" className="mx-auto max-w-6xl overflow-x-auto px-2">
          <ul className="flex gap-1 pb-2">
            {APP_AREAS.map((area) => (
              <li key={area.path}>
                <NavLink
                  to={area.path}
                  end={area.path === '/'}
                  className={({ isActive }) =>
                    cn(
                      'block whitespace-nowrap rounded-md px-3 py-1.5 text-sm transition-colors',
                      isActive
                        ? 'bg-accent/15 text-accent'
                        : 'text-muted hover:bg-surface-raised hover:text-text',
                    )
                  }
                >
                  {area.label}
                </NavLink>
              </li>
            ))}
          </ul>
        </nav>
      </header>
      <main id="conteudo" className="mx-auto max-w-6xl px-4 py-8">
        <Outlet />
      </main>
    </div>
  );
}
