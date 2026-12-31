import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { Link, NavLink, Outlet, useLocation } from 'react-router';

import { cn } from '../../shared/cn';
import { Button } from '../../shared/ui/Button';
import { LabBadge } from '../lab/LabBadge';
import { useAccount } from '../account/account-queries';
import { Avatar } from '../account/components/Avatar';
import { useSocialCounters } from '../friends/use-social';
import { FestiveDecor, FestiveHat } from '../festive/FestiveDecor';
import { SteamAutoSync } from '../integrations/SteamAutoSync';
import { LevelBadge } from '../progress/components';
import { useLevelUpNotice, useXpProgress } from '../progress/use-progress';
import { useMissionNotice } from '../wardrobe/use-mission-notice';
import { ConnectionIndicator } from '../sync/ConnectionIndicator';
import { useGuardedSignOut } from '../sync/useGuardedSignOut';
import { useRefreshOnSyncData } from '../sync/use-sync';
import { UpdateBanner } from '../sync/UpdateBanner';
import { useOfflineSavedToast } from '../sync/useOfflineSavedToast';
import { SessionReminder, SessionWidget } from '../timer/components';
import { hasUnseenChanges } from '../changelog/seen';
import { APP_AREAS, MAIN_AREAS, type AppArea } from './navigation';
import { Logo } from '../../shared/ui/Logo';
import { useIsDesktop } from '../../shared/use-desktop';

/** Ícones do menu principal (traço de 2 px, mesmo estilo; Fase 15). */
const AREA_ICONS: Record<string, string> = {
  '/': 'M3 11 12 4l9 7v9H3z',
  '/biblioteca': 'M5 4v16M10 4v16M15 5l4 15',
  '/zerados': 'M7 4h10v5a5 5 0 0 1-10 0zM12 14v4M8 20h8',
  '/estatisticas': 'M5 20V11M12 20V5M19 20v-6',
  '/companheiros':
    'M9 11a3 3 0 1 0 0-6 3 3 0 0 0 0 6ZM3 20c0-3 3-5 6-5s6 2 6 5M16 6a3 3 0 0 1 0 6M18 15c2 .5 3 2 3 5',
  '/guarda-roupa':
    'M12 8a2 2 0 1 1 2-2c0 2-2 1.5-2 4M12 10l9 6.5c.8.6.4 1.5-.5 1.5h-17c-.9 0-1.3-.9-.5-1.5Z',
  '/cartas': 'M4 7l9-3 4 13-9 3zM15 4l5 2-3 11',
  '/wishlist': 'M12 20s-7-4.5-7-10a4 4 0 0 1 7-2.5A4 4 0 0 1 19 10c0 5.5-7 10-7 10Z',
  '/colecoes': 'M4 6h16M4 12h16M4 18h10',
  '/franquias': 'M4 5h4v14H4zM10 5h4v14h-4zM16 6l3.5 1-3 12-3.5-1z',
  '/amigos': 'M8 11a3 3 0 1 0 0-6 3 3 0 0 0 0 6ZM2 20c0-3 3-5 6-5s6 2 6 5M17 8v6M14 11h6',
  '/feed': 'M5 5h14v10H9l-4 4z',
  '/perfil': 'M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8ZM4 21c0-4 4-6 8-6s8 2 8 6',
  '/novidades': 'M12 3v3M12 18v3M3 12h3M18 12h3M6 6l2 2M16 16l2 2M6 18l2-2M16 8l2-2',
  '/configuracoes':
    'M12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6ZM19 12a7 7 0 0 0-.1-1l2-1.5-2-3.4-2.3.9a7 7 0 0 0-1.7-1L14.5 3h-5l-.4 2.5a7 7 0 0 0-1.7 1L5 5.6l-2 3.4 2 1.5a7 7 0 0 0 0 2L3 14l2 3.4 2.4-.9a7 7 0 0 0 1.7 1l.4 2.5h5l.4-2.5a7 7 0 0 0 1.7-1l2.3.9 2-3.4-2-1.5a7 7 0 0 0 .1-1Z',
};

function AreaIcon({ path, className = 'size-4' }: { path: string; className?: string }) {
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
      className={cn('shrink-0', className)}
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

/** Reações e comentários novos nas suas atividades ao lado de "Comunidade". */
function FeedBadge() {
  const counters = useSocialCounters();
  return (
    <CountBadge
      count={counters.data?.feedNews ?? 0}
      singular=" novidade na comunidade"
      plural=" novidades na comunidade"
    />
  );
}

/** Contadores e o ponto de novidade de cada área, no menu de cima ou no "Mais". */
function AreaExtras({ path }: { path: string }) {
  if (path === '/amigos') return <PendingBadge />;
  if (path === '/feed') return <FeedBadge />;
  if (path === '/novidades' && hasUnseenChanges()) {
    return (
      <span className="ml-1 size-2 shrink-0 rounded-full bg-accent">
        <span className="sr-only"> (há atualizações que você ainda não viu)</span>
      </span>
    );
  }
  return null;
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
function MoreMenu({ areas }: { areas: AppArea[] }) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  const location = useLocation();
  const counters = useSocialCounters();
  const hidden = new Set(areas.map((area) => area.path));
  // Só conta o que está escondido aqui dentro; o que está no menu de cima mostra o próprio número.
  const total =
    (hidden.has('/amigos')
      ? (counters.data?.pendingRequests ?? 0) + (counters.data?.pendingInvites ?? 0)
      : 0) + (hidden.has('/feed') ? (counters.data?.feedNews ?? 0) : 0);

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

  const moreActive = areas.some((area) => location.pathname.startsWith(area.path));
  // Relido a cada navegação (o menu re-renderiza): some depois de abrir Novidades.
  const unseen = hidden.has('/novidades') && hasUnseenChanges();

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
        {total === 0 && unseen && (
          <span className="size-2 rounded-full bg-accent">
            <span className="sr-only"> (há novidades)</span>
          </span>
        )}
      </button>
      {open && (
        <ul
          id="menu-mais"
          onClick={() => {
            setOpen(false);
          }}
          className="absolute left-0 z-40 mt-2 flex pop-in origin-top-left min-w-52 flex-col gap-0.5 rounded-xl border border-border bg-surface-raised p-1.5 shadow-xl"
        >
          {areas.map((area) => (
            <li key={area.path}>
              <NavLink to={area.path} className={MORE_LINK_CLASS}>
                {area.label}
                <AreaExtras path={area.path} />
              </NavLink>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

const ALL_AREAS = APP_AREAS;

/**
 * Menu que se adapta (pedido do dono, 23/12): com espaço, todas as áreas ficam no topo; quando a
 * janela estreita, as últimas passam para "Mais". Mede uma cópia invisível dos itens; sem medida
 * (ex.: testes sem layout), fica o padrão de cinco itens + "Mais".
 */
function AreasNav() {
  const navRef = useRef<HTMLElement>(null);
  const measureRef = useRef<HTMLUListElement>(null);
  const [visible, setVisible] = useState(MAIN_AREAS.length);

  useLayoutEffect(() => {
    const nav = navRef.current;
    const measure = measureRef.current;
    if (!nav || !measure || typeof ResizeObserver === 'undefined') return undefined;
    const fit = () => {
      const available = nav.clientWidth;
      const items = Array.from(measure.children) as HTMLElement[];
      const widths = items.map((item) => item.offsetWidth);
      const more = widths.pop() ?? 0;
      if (available === 0 || widths.every((width) => width === 0)) return;
      const gap = 2;
      const total = widths.reduce((sum, width) => sum + width + gap, 0);
      if (total <= available) {
        setVisible(widths.length);
        return;
      }
      let used = more + gap;
      let count = 0;
      for (const width of widths) {
        if (used + width + gap > available) break;
        used += width + gap;
        count += 1;
      }
      setVisible(Math.max(1, count));
    };
    fit();
    const observer = new ResizeObserver(fit);
    observer.observe(nav);
    return () => {
      observer.disconnect();
    };
  }, []);

  const shown = ALL_AREAS.slice(0, visible);
  const rest = ALL_AREAS.slice(visible);
  return (
    <nav ref={navRef} aria-label="Áreas" className="relative min-w-0 flex-1">
      <ul className="flex items-center gap-0.5">
        {shown.map((area) => (
          <li key={area.path}>
            <NavLink to={area.path} end={area.path === '/'} className={NAV_LINK_CLASS}>
              <AreaIcon path={area.path} />
              {area.label}
              <AreaExtras path={area.path} />
            </NavLink>
          </li>
        ))}
        {rest.length > 0 && (
          <li>
            <MoreMenu areas={rest} />
          </li>
        )}
      </ul>
      {/* Cópia invisível só para medir a largura de cada item. */}
      <div aria-hidden="true" className="pointer-events-none absolute size-0 overflow-hidden">
        <ul ref={measureRef} className="invisible flex w-max items-center gap-0.5">
          {ALL_AREAS.map((area) => (
            <li key={area.path}>
              <span className={NAV_LINK_CLASS({ isActive: false })}>
                <AreaIcon path={area.path} />
                {area.label}
              </span>
            </li>
          ))}
          <li>
            <span className="flex items-center gap-1.5 whitespace-nowrap rounded-lg px-3 py-2 text-sm">
              Mais ▾{/* Folga para o contador ou o ponto de novidade. */}
              <span className="w-6" />
            </span>
          </li>
        </ul>
      </div>
    </nav>
  );
}

const DOCK_AREAS = APP_AREAS.slice(0, 4);
const DOCK_MORE = APP_AREAS.slice(4);

/**
 * Navegação do celular e do tablet (24/12): barra fixa embaixo, ao alcance do polegar, com quatro
 * áreas e "Mais", que abre as outras num painel. Substitui o menu do topo, não se soma a ele.
 */
function MobileDock({ onSignOut }: { onSignOut: () => void }) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLElement>(null);
  const { pathname } = useLocation();
  const counters = useSocialCounters();
  const total =
    (counters.data?.pendingRequests ?? 0) +
    (counters.data?.pendingInvites ?? 0) +
    (counters.data?.feedNews ?? 0);
  const inMore = DOCK_MORE.some((area) => pathname.startsWith(area.path));
  const unseen = hasUnseenChanges();

  useEffect(() => {
    if (!open) return undefined;
    const onPointer = (event: PointerEvent) => {
      if (!ref.current?.contains(event.target as Node)) setOpen(false);
    };
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setOpen(false);
    };
    document.addEventListener('pointerdown', onPointer);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('pointerdown', onPointer);
      document.removeEventListener('keydown', onKey);
    };
  }, [open]);

  const item = (active: boolean) =>
    cn(
      'relative flex h-14 w-full flex-col items-center justify-center gap-1 text-[0.6875rem] leading-none transition-colors',
      active ? 'font-semibold text-accent' : 'text-muted',
    );
  const mark = (
    <span aria-hidden="true" className="absolute inset-x-5 top-0 h-0.5 rounded-b-full bg-accent" />
  );

  return (
    <nav
      ref={ref}
      aria-label="Áreas"
      data-dock=""
      className="fixed inset-x-0 bottom-0 z-30 border-t border-border bg-background/95 pb-[env(safe-area-inset-bottom)] backdrop-blur"
    >
      {open && (
        <div
          id="menu-mais"
          className="pop-in absolute inset-x-3 bottom-full mb-3 max-h-[70dvh] origin-bottom overflow-y-auto rounded-2xl border border-border-strong bg-surface-raised p-3 shadow-2xl shadow-black/60 sm:left-auto sm:w-96"
        >
          <Link
            to="/registrar"
            onClick={() => {
              setOpen(false);
            }}
            className="mb-2 flex h-12 items-center justify-center rounded-xl bg-accent font-semibold text-on-accent"
          >
            Registrar sessão, momento ou zerado
          </Link>
          <ul
            className="grid grid-cols-3 gap-1.5"
            onClick={() => {
              setOpen(false);
            }}
          >
            {DOCK_MORE.map((area) => (
              <li key={area.path}>
                <NavLink
                  to={area.path}
                  className={({ isActive }) =>
                    cn(
                      'relative flex h-20 flex-col items-center justify-center gap-2 rounded-xl px-1 text-center text-xs leading-tight',
                      isActive ? 'bg-accent/15 text-accent' : 'bg-surface text-text',
                    )
                  }
                >
                  <AreaIcon path={area.path} className="size-5" />
                  {area.label}
                  <span className="absolute right-1.5 top-1.5 flex">
                    <AreaExtras path={area.path} />
                  </span>
                </NavLink>
              </li>
            ))}
          </ul>
          <button
            type="button"
            onClick={() => {
              setOpen(false);
              onSignOut();
            }}
            className="mt-2 h-11 w-full rounded-xl text-sm text-muted hover:text-text"
          >
            Sair
          </button>
        </div>
      )}
      <ul className="mx-auto grid max-w-xl grid-cols-5">
        {DOCK_AREAS.map((area) => (
          <li key={area.path}>
            <NavLink
              to={area.path}
              end={area.path === '/'}
              onClick={() => {
                setOpen(false);
              }}
              className={({ isActive }) => item(isActive)}
            >
              {({ isActive }) => (
                <>
                  {isActive && mark}
                  <AreaIcon path={area.path} className="size-5" />
                  {area.label}
                </>
              )}
            </NavLink>
          </li>
        ))}
        <li>
          <button
            type="button"
            aria-expanded={open}
            aria-controls="menu-mais"
            onClick={() => {
              setOpen((value) => !value);
            }}
            className={item(inMore || open)}
          >
            {inMore && mark}
            <svg viewBox="0 0 24 24" aria-hidden="true" className="size-5" fill="currentColor">
              <circle cx="5" cy="12" r="2" />
              <circle cx="12" cy="12" r="2" />
              <circle cx="19" cy="12" r="2" />
            </svg>
            Mais
            <span className="absolute right-3 top-1.5 flex">
              <CountBadge count={total} singular=" pendência" plural=" pendências" />
              {total === 0 && unseen && (
                <span className="size-2 rounded-full bg-accent">
                  <span className="sr-only"> (há novidades)</span>
                </span>
              )}
            </span>
          </button>
        </li>
      </ul>
    </nav>
  );
}

/**
 * Largura do conteúdo (pedido do dono, 23/12): a mesma proporção em qualquer tela. No celular e
 * no tablet, 16–24 px de respiro; a partir de 1024 px, 8% de margem de cada lado (o conteúdo ocupa
 * 84% da largura) — no notebook, no Full HD, no QHD e no ultrawide. Cabeçalho e página usam o
 * mesmo contêiner, então tudo fica alinhado.
 */
const APP_CONTAINER = 'mx-auto w-full px-4 sm:px-6 lg:w-[84%] lg:px-0';

const SITE = 'Biblioteca dos Guardiões';

/** Páginas fora do menu, com nome próprio na aba. */
const EXTRA_TITLES: [string, string][] = [
  ['/biblioteca/adicionar', 'Adicionar jogo'],
  ['/wishlist/adicionar', 'Adicionar à wishlist'],
  ['/medalhas', 'Medalhas'],
  ['/progresso', 'Histórico de XP'],
  ['/laboratorio', 'Laboratório'],
  ['/registrar', 'Registrar'],
  ['/cartao', 'Meu cartão'],
  ['/revisar', 'Revisar o que entrou'],
  ['/ajuda/importar', 'Como importar'],
  ['/estatisticas/ano', 'Resumo do ano'],
];

/**
 * Título da aba por página (23/12): "Salão dos Heróis — Biblioteca dos Guardiões". Roda antes dos
 * efeitos das páginas, então uma página com título próprio (jogo, perfil público) ainda o troca.
 */
function usePageTitle() {
  const { pathname } = useLocation();
  useLayoutEffect(() => {
    const extra = EXTRA_TITLES.find(([prefix]) => pathname.startsWith(prefix));
    const area = [...APP_AREAS]
      .filter((item) => (item.path === '/' ? pathname === '/' : pathname.startsWith(item.path)))
      .sort((a, b) => b.path.length - a.path.length)[0];
    const name = extra?.[1] ?? area?.label;
    document.title = name ? `${name} — ${SITE}` : SITE;
  }, [pathname]);
}

/** Shell da área autenticada: marca, navegação das áreas e saída. */
export function AppLayout() {
  usePageTitle();
  const account = useAccount();
  const progress = useXpProgress();
  const signOut = useGuardedSignOut();
  const desktop = useIsDesktop();
  useLevelUpNotice();
  useMissionNotice();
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
      <LabBadge />
      {signOut.dialog}
      {/* Fase 15: uma linha só no computador (marca, cinco áreas com ícone, "Mais", conta);
          no celular e no tablet as áreas ficam na barra de baixo (24/12). */}
      <header className="sticky top-0 z-30 border-b border-border bg-background/90 backdrop-blur">
        <div className={cn(APP_CONTAINER, 'flex items-center gap-x-5 py-2.5 lg:py-3')}>
          <Link to="/" aria-label="Biblioteca dos Guardiões: Início" className="relative shrink-0">
            {/* No celular só o emblema: marca e conta cabem numa linha (23/12). */}
            <Logo compact />
            <FestiveHat />
          </Link>
          {desktop && <AreasNav />}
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
            {desktop && (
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
            )}
          </div>
        </div>
      </header>
      <FestiveDecor />
      <main
        id="conteudo"
        className={cn(APP_CONTAINER, 'relative pt-6 pb-[calc(2rem+var(--dock))] lg:pt-8')}
      >
        <Outlet />
      </main>
      {!desktop && (
        <MobileDock
          onSignOut={() => {
            signOut.start();
          }}
        />
      )}
      <SteamAutoSync />
      <SessionReminder />
      <SessionWidget />
    </div>
  );
}
