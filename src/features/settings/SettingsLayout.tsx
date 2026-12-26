import { Link, NavLink, Navigate, Outlet, useLocation } from 'react-router';

import { cn } from '../../shared/cn';
import { SETTINGS_BASE_PATH, SETTINGS_SECTIONS, settingsPath } from './sections';

const MEDIUM_QUERY = '(min-width: 768px)';

function isMedium(): boolean {
  return typeof window.matchMedia === 'function' && window.matchMedia(MEDIUM_QUERY).matches;
}

/** Lista de seções: é a tela inicial no celular e o menu lateral no desktop. */
function SectionNav({ list }: { list: boolean }) {
  return (
    <nav aria-label="Seções de configurações">
      <ul className={cn('flex flex-col gap-1', list && 'gap-2')}>
        {SETTINGS_SECTIONS.map((section) => (
          <li key={section.path}>
            <NavLink
              to={settingsPath(section.path)}
              className={({ isActive }) =>
                cn(
                  'flex flex-col rounded-lg px-3 py-2 transition-colors',
                  list
                    ? 'border border-border bg-surface px-4 py-3 hover:border-accent/60'
                    : isActive
                      ? 'bg-surface-raised text-text'
                      : 'text-muted hover:bg-surface-raised hover:text-text',
                )
              }
            >
              <span className={cn(list ? 'font-medium' : 'text-sm font-medium')}>
                {section.label}
              </span>
              {list && <span className="text-sm text-muted">{section.description}</span>}
            </NavLink>
          </li>
        ))}
      </ul>
    </nav>
  );
}

/** Raiz de `/configuracoes`: no desktop vai direto para Conta; no celular, a lista. */
export function SettingsIndex() {
  if (isMedium()) {
    return <Navigate to={settingsPath(SETTINGS_SECTIONS[0]?.path ?? 'conta')} replace />;
  }
  return (
    <section aria-labelledby="titulo-config" className="flex flex-col gap-4">
      <h1 id="titulo-config" className="font-display text-3xl sm:text-4xl">
        Configurações
      </h1>
      <SectionNav list />
    </section>
  );
}

/**
 * Configurações em seções (Fase 13A): menu lateral no desktop; no celular, uma lista que
 * abre cada seção, com "Configurações" para voltar à lista.
 */
export function SettingsLayout() {
  const location = useLocation();
  const atIndex = location.pathname.replace(/\/$/, '') === SETTINGS_BASE_PATH;
  if (atIndex) {
    // A lista da raiz (celular) já é o menu; o lateral só existe dentro de uma seção.
    return <Outlet />;
  }
  return (
    <div className="flex flex-col gap-6 md:flex-row md:items-start md:gap-10">
      <aside className="md:sticky md:top-6 md:w-56 md:shrink-0">
        <Link
          to={SETTINGS_BASE_PATH}
          className="inline-block text-sm text-muted hover:text-text md:hidden tap"
        >
          ← Configurações
        </Link>
        <div className="hidden md:block">
          <h2 className="mb-3 px-3 font-display text-xl">Configurações</h2>
          <SectionNav list={false} />
        </div>
      </aside>
      <div className="min-w-0 flex-1">
        <Outlet />
      </div>
    </div>
  );
}
