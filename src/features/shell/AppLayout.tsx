import { useEffect, useRef, useState } from 'react';
import { Link, NavLink, Outlet, useLocation } from 'react-router';

import { cn } from '../../shared/cn';
import { Button } from '../../shared/ui/Button';
import { useAccount } from '../account/account-queries';
import { Avatar } from '../account/components/Avatar';
import { useSocialCounters } from '../friends/use-social';
import { SteamAutoSync } from '../integrations/SteamAutoSync';
import { LevelBadge } from '../progress/components';
import { useLevelUpNotice, useXpProgress } from '../progress/use-progress';
import { ConnectionIndicator } from '../sync/ConnectionIndicator';
import { useGuardedSignOut } from '../sync/useGuardedSignOut';
import { useRefreshOnSyncData } from '../sync/use-sync';
import { UpdateBanner } from '../sync/UpdateBanner';
import { useOfflineSavedToast } from '../sync/useOfflineSavedToast';
import { SessionReminder, SessionWidget } from '../timer/components';
import { MAIN_AREAS, MORE_AREAS } from './navigation';
import { useWideMenu } from './use-wide-menu';
import { Logo } from '../../shared/ui/Logo';

/** Contador discreto (sem tempo real, ADR-056/057). */
function CountBadge({
  count,
  singular,
  plural,
}: {
  count: number;
  singular: string;
  plural: string;
}) {
  if (count === 0) {
    return null;
  }
  return (
    <span className="ml-1.5 inline-flex min-w-5 items-center justify-center rounded-full bg-accent px-1.5 text-xs font-semibold text-on-accent">
      {count > 99 ? '99+' : count}
      <span className="sr-only">{count === 1 ? singular : plural}</span>
    </span>
  );
}

function usePendingCount(): number {
  const counters = useSocialCounters();
  return (counters.data?.pendingRequests ?? 0) + (counters.data?.pendingInvites ?? 0);
}

/** Total de pendências (amigos e feed) ao lado do avatar. */
function AvatarCounter() {
  const counters = useSocialCounters();
  const total =
    (counters.data?.pendingRequests ?? 0) +
    (counters.data?.pendingInvites ?? 0) +
    (counters.data?.feedNews ?? 0);
  return <CountBadge count={total} singular=" pendência" plural=" pendências" />;
}

/** Pedidos de amizade e convites de participação pendentes ao lado de "Amigos". */
function PendingBadge() {
  return (
    <CountBadge
      count={usePendingCount()}
      singular=" pendência social"
      plural=" pendências sociais"
    />
  );
}

/** Reações e comentários novos nas suas atividades ao lado de "Feed". */
function FeedBadge() {
  const counters = useSocialCounters();
  return (
    <CountBadge
      count={counters.data?.feedNews ?? 0}
      singular=" novidade no feed"
      plural=" novidades no feed"
    />
  );
}

const NAV_LINK_CLASS = ({ isActive }: { isActive: boolean }) =>
  cn(
    'block whitespace-nowrap rounded-md px-3 py-1.5 text-sm transition-colors',
    isActive ? 'bg-accent/15 text-accent' : 'text-muted hover:bg-surface-raised hover:text-text',
  );

/**
 * Menu "Mais": o que não é do dia a dia continua a um clique (doc 17 §0). Mostra
 * a soma das pendências de amigos e das novidades do feed.
 */
function MoreMenu() {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  const location = useLocation();
  const counters = useSocialCounters();
  const total =
    (counters.data?.pendingRequests ?? 0) +
    (counters.data?.pendingInvites ?? 0) +
    (counters.data?.feedNews ?? 0);

  useEffect(() => {
    if (!open) {
      return;
    }
    const onPointer = (event: PointerEvent) => {
      if (ref.current && !ref.current.contains(event.target as Node)) {
        setOpen(false);
      }
    };
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setOpen(false);
      }
    };
    document.addEventListener('pointerdown', onPointer);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('pointerdown', onPointer);
      document.removeEventListener('keydown', onKey);
    };
  }, [open]);

  const moreActive = MORE_AREAS.some((area) => location.pathname.startsWith(area.path));

  return (
    <div ref={ref} className="relative">
      <button
        type="button"
        aria-expanded={open}
        aria-controls="menu-mais"
        onClick={() => {
          setOpen((value) => !value);
        }}
        className={cn(
          'whitespace-nowrap rounded-md px-3 py-1.5 text-sm transition-colors',
          moreActive
            ? 'bg-accent/15 text-accent'
            : 'text-muted hover:bg-surface-raised hover:text-text',
        )}
      >
        Mais
        <CountBadge count={total} singular=" pendência" plural=" pendências" />
      </button>
      {open && (
        <ul
          id="menu-mais"
          onClick={() => {
            setOpen(false);
          }}
          className="absolute right-0 z-40 mt-1 flex min-w-48 flex-col gap-0.5 rounded-lg border border-border bg-surface-raised p-1 shadow-lg"
        >
          {MORE_AREAS.map((area) => (
            <li key={area.path}>
              <NavLink to={area.path} className={NAV_LINK_CLASS}>
                {area.label}
                {area.path === '/amigos' && <PendingBadge />}
                {area.path === '/feed' && <FeedBadge />}
              </NavLink>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

/** Shell da área autenticada: marca, navegação das áreas e saída. */
export function AppLayout() {
  const account = useAccount();
  const progress = useXpProgress();
  const signOut = useGuardedSignOut();
  useLevelUpNotice();
  useRefreshOnSyncData();
  useOfflineSavedToast();

  const profile = account.data?.profile;
  const wide = useWideMenu();

  return (
    <div className="min-h-dvh">
      <a
        href="#conteudo"
        className="sr-only focus:not-sr-only focus:absolute focus:left-4 focus:top-4 focus:z-50 focus:rounded focus:bg-surface-raised focus:px-3 focus:py-2"
      >
        Ir para o conteúdo
      </a>
      <UpdateBanner />
      {signOut.dialog}
      <header className="border-b border-border bg-surface/80">
        <div className="mx-auto flex max-w-6xl 2xl:max-w-7xl flex-wrap items-center gap-x-4 gap-y-2 px-4 py-3">
          <Link to="/" aria-label="Início">
            <Logo />
          </Link>
          <div className="ml-auto flex items-center gap-1 sm:gap-3">
            <ConnectionIndicator />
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
                <AvatarCounter />
              </Link>
            )}
            <Button
              variant="ghost"
              size="sm"
              loading={signOut.pending}
              onClick={() => {
                signOut.start();
              }}
            >
              Sair
            </Button>
          </div>
        </div>
        <nav aria-label="Áreas" className="mx-auto max-w-6xl 2xl:max-w-7xl px-2">
          <ul className="flex flex-wrap gap-1 pb-2">
            {MAIN_AREAS.map((area) => (
              <li key={area.path}>
                <NavLink to={area.path} end={area.path === '/'} className={NAV_LINK_CLASS}>
                  {area.label}
                </NavLink>
              </li>
            ))}
            {wide ? (
              MORE_AREAS.map((area, index) => (
                <li
                  key={area.path}
                  className={cn(index === 0 && 'ml-2 border-l border-border pl-3')}
                >
                  <NavLink to={area.path} className={NAV_LINK_CLASS}>
                    {area.label}
                    {area.path === '/amigos' && <PendingBadge />}
                    {area.path === '/feed' && <FeedBadge />}
                  </NavLink>
                </li>
              ))
            ) : (
              <li className="ml-auto">
                <MoreMenu />
              </li>
            )}
          </ul>
        </nav>
      </header>
      <main id="conteudo" className="mx-auto max-w-6xl 2xl:max-w-7xl px-4 py-8">
        <Outlet />
      </main>
      <SteamAutoSync />
      <SessionReminder />
      <SessionWidget />
    </div>
  );
}
