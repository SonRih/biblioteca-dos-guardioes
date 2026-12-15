import { useMutation } from '@tanstack/react-query';
import { Link, NavLink, Outlet } from 'react-router';

import { cn } from '../../shared/cn';
import { Button } from '../../shared/ui/Button';
import { useToast } from '../../shared/ui/toast-context';
import { useAccount } from '../account/account-queries';
import { Avatar } from '../account/components/Avatar';
import { authErrorMessage } from '../auth/messages';
import { useDependencies } from '../core/dependencies-context';
import { useSocialCounters } from '../friends/use-social';
import { LevelBadge } from '../progress/components';
import { useLevelUpNotice, useXpProgress } from '../progress/use-progress';
import { SessionWidget } from '../timer/components';
import { APP_AREAS } from './navigation';
import { Logo } from '../../shared/ui/Logo';

/** Pedidos de amizade e convites de participação pendentes ao lado de "Amigos" (sem tempo real, ADR-056). */
function PendingBadge() {
  const counters = useSocialCounters();
  const pending = (counters.data?.pendingRequests ?? 0) + (counters.data?.pendingInvites ?? 0);
  if (pending === 0) {
    return null;
  }
  return (
    <span className="ml-1.5 inline-flex min-w-5 items-center justify-center rounded-full bg-accent px-1.5 text-xs font-semibold text-on-accent">
      {pending > 99 ? '99+' : pending}
      <span className="sr-only">{pending === 1 ? ' pendência social' : ' pendências sociais'}</span>
    </span>
  );
}

/** Reações e comentários novos nas suas atividades ao lado de "Feed" (sem tempo real, ADR-057). */
function FeedBadge() {
  const counters = useSocialCounters();
  const news = counters.data?.feedNews ?? 0;
  if (news === 0) {
    return null;
  }
  return (
    <span className="ml-1.5 inline-flex min-w-5 items-center justify-center rounded-full bg-accent px-1.5 text-xs font-semibold text-on-accent">
      {news > 99 ? '99+' : news}
      <span className="sr-only">{news === 1 ? ' novidade no feed' : ' novidades no feed'}</span>
    </span>
  );
}

/** Shell da área autenticada: marca, navegação das áreas e saída. */
export function AppLayout() {
  const { auth } = useDependencies();
  const account = useAccount();
  const progress = useXpProgress();
  const toast = useToast();
  useLevelUpNotice();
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

  const profile = account.data?.profile;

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
            <Logo />
          </Link>
          <div className="ml-auto flex items-center gap-1 sm:gap-3">
            {progress.data && <LevelBadge progress={progress.data} />}
            {profile && (
              <Link
                to="/perfil"
                className="flex items-center gap-2 rounded-md px-1 text-sm text-muted hover:text-text"
              >
                <Avatar
                  displayName={profile.displayName}
                  path={profile.avatarPath}
                  border={profile.border}
                />
                <span className="hidden sm:inline">{profile.displayName}</span>
              </Link>
            )}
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
                  {area.path === '/amigos' && <PendingBadge />}
                  {area.path === '/feed' && <FeedBadge />}
                </NavLink>
              </li>
            ))}
          </ul>
        </nav>
      </header>
      <main id="conteudo" className="mx-auto max-w-6xl px-4 py-8">
        <Outlet />
      </main>
      <SessionWidget />
    </div>
  );
}
