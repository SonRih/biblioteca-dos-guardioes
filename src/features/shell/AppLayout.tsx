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
import { hasUnseenChanges } from '../changelog/seen';
import { MAIN_AREAS, MORE_AREAS } from './navigation';
import { Logo } from '../../shared/ui/Logo';

/** Ícones do menu principal (traço de 2 px, mesmo estilo; Fase 15). */
const AREA_ICONS: Record<string, string> = {
  '/': 'M3 11 12 4l9 7v9H3z',
  '/biblioteca': 'M5 4v16M10 4v16M15 5l4 15',
  '/zerados': 'M7 4h10v5a5 5 0 0 1-10 0zM12 14v4M8 20h8',
  '/estatisticas': 'M5 20V11M12 20V5M19 20v-6',
  '/companheiros':
    'M9 11a3 3 0 1 0 0-6 3 3 0 0 0 0 6ZM3 20c0-3 3-5 6-5s6 2 6 5M16 6a3 3 0 0 1 0 6M18 15c2 .5 3 2 3 5',
};

function AreaIcon({ path }: { path: string }) {
  const d = AREA_ICONS[path];
  if (!d) {
    return null;
  }
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      className="size-4 shrink-0"
    >
      <path d={d} />
    </svg>
  );
}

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
    'flex items-center gap-2 whitespace-nowrap rounded-lg px-2.5 py-2 text-sm transition-colors xl:px-3',
    isActive
      ? 'bg-accent font-semibold text-on-accent'
      : 'text-muted hover:bg-surface-raised hover:text-text',
  );

/** Item do menu "Mais": sem o destaque cheio, para não competir com o menu principal. */
const MORE_LINK_CLASS = ({ isActive }: { isActive: boolean }) =>
  cn(
    'flex items-center whitespace-nowrap rounded-md px-3 py-2 text-sm transition-colors',
    isActive ? 'bg-accent/15 text-accent' : 'text-muted hover:bg-surface hover:text-text',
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
  // Relido a cada navegação (o menu re-renderiza): some depois de abrir Novidades.
  const unseen = hasUnseenChanges();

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
          'flex items-center gap-1.5 whitespace-nowrap rounded-lg px-3 py-2 text-sm transition-colors',
          moreActive
            ? 'bg-accent/15 text-accent'
            : 'text-muted hover:bg-surface-raised hover:text-text',
        )}
      >
        Mais
        <svg viewBox="0 0 12 12" aria-hidden="true" className="size-3">
          <path d="M3 4.5 6 7.5 9 4.5" fill="none" stroke="currentColor" strokeWidth="1.6" />
        </svg>
        <CountBadge count={total} singular=" pendência" plural=" pendências" />
      </button>
      {open && (
        <ul
          id="menu-mais"
          onClick={() => {
            setOpen(false);
          }}
          className="absolute left-0 z-40 mt-2 flex min-w-52 flex-col gap-0.5 rounded-xl border border-border bg-surface-raised p-1.5 shadow-xl"
        >
          {MORE_AREAS.map((area) => (
            <li key={area.path}>
              <NavLink to={area.path} className={MORE_LINK_CLASS}>
                {area.label}
                {area.path === '/amigos' && <PendingBadge />}
                {area.path === '/feed' && <FeedBadge />}
                {area.path === '/novidades' && unseen && (
                  <span className="ml-auto size-2 rounded-full bg-accent">
                    <span className="sr-only"> (há atualizações que você ainda não viu)</span>
                  </span>
                )}
              </NavLink>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

/**
 * Largura do conteúdo (pedido do dono, 23/12): a mesma proporção em qualquer tela. No celular e
 * no tablet, 16–24 px de respiro; a partir de 1024 px, 4% de margem de cada lado (o conteúdo ocupa
 * 92% da largura) — no notebook, no Full HD, no QHD e no ultrawide. Cabeçalho e página usam o
 * mesmo contêiner, então tudo fica alinhado.
 */
const APP_CONTAINER = 'mx-auto w-full px-4 sm:px-6 lg:w-[92%] lg:px-0';

/** Shell da área autenticada: marca, navegação das áreas e saída. */
export function AppLayout() {
  const account = useAccount();
  const progress = useXpProgress();
  const signOut = useGuardedSignOut();
  useLevelUpNotice();
  useRefreshOnSyncData();
  useOfflineSavedToast();

  const profile = account.data?.profile;

  return (
    <div className="min-h-dvh overflow-x-clip">
      <a
        href="#conteudo"
        className="sr-only focus:not-sr-only focus:absolute focus:left-4 focus:top-4 focus:z-50 focus:rounded focus:bg-surface-raised focus:px-3 focus:py-2"
      >
        Ir para o conteúdo
      </a>
      <UpdateBanner />
      {signOut.dialog}
      {/* Fase 15: uma linha só no computador (marca, cinco áreas com ícone, "Mais", conta);
          no celular as áreas descem para uma segunda linha que rola na horizontal. */}
      <header className="sticky top-0 z-30 border-b border-border bg-background/90 backdrop-blur">
        <div
          className={cn(
            APP_CONTAINER,
            'flex flex-wrap items-center gap-x-5 gap-y-2 py-3 lg:flex-nowrap',
          )}
        >
          <Link to="/" aria-label="Início" className="shrink-0">
            <Logo />
          </Link>
          <nav
            aria-label="Áreas"
            className="order-last -mx-1 w-full overflow-x-auto lg:order-none lg:mx-0 lg:w-auto lg:flex-1 lg:overflow-visible"
          >
            <ul className="flex items-center gap-0.5">
              {MAIN_AREAS.map((area) => (
                <li key={area.path}>
                  <NavLink to={area.path} end={area.path === '/'} className={NAV_LINK_CLASS}>
                    <AreaIcon path={area.path} />
                    {area.label}
                  </NavLink>
                </li>
              ))}
              <li>
                <MoreMenu />
              </li>
            </ul>
          </nav>
          <div className="ml-auto flex shrink-0 items-center gap-1 sm:gap-2">
            <ConnectionIndicator />
            {progress.data && <LevelBadge progress={progress.data} />}
            {profile && (
              <Link
                to="/perfil"
                className="flex items-center gap-2 rounded-lg px-1 text-sm text-muted hover:text-text"
              >
                <Avatar
                  displayName={profile.displayName}
                  path={profile.avatarPath}
                  border={profile.border}
                />
                <span className="hidden 2xl:inline">{profile.displayName}</span>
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
      </header>
      <main id="conteudo" className={cn(APP_CONTAINER, 'py-8')}>
        <Outlet />
      </main>
      <SteamAutoSync />
      <SessionReminder />
      <SessionWidget />
    </div>
  );
}
