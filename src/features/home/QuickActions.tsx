import { useEffect, useRef, useState, type ReactNode } from 'react';
import { Link } from 'react-router';

import { findOwnedByTitle, type LibraryItem } from '../../domain/library/library';
import { Button } from '../../shared/ui/Button';
import { CoverImage } from '../../shared/ui/CoverImage';
import { Dialog } from '../../shared/ui/Dialog';
import { Input } from '../../shared/ui/Input';
import { ImportWizard } from '../integrations/ImportWizard';
import { useImportOverview } from '../integrations/use-import-overview';
import { useUserClock } from '../journey/use-journey';
import { AddGameFlow } from '../library/AddGamePage';
import { useMyLibrary, useSetFeatured } from '../library/use-library';
import { plural } from '../stats/format';
import { StartSessionButton } from '../timer/components';

type Panel = 'add' | 'import' | 'next' | null;

const daysWaiting = (item: LibraryItem, today: string) =>
  Math.max(
    0,
    Math.round(
      (Date.parse(`${today}T00:00:00Z`) -
        Date.parse(`${item.statusChangedAt.slice(0, 10)}T00:00:00Z`)) /
        86_400_000,
    ),
  );

const reducedMotion = () =>
  typeof window !== 'undefined' &&
  typeof window.matchMedia === 'function' &&
  window.matchMedia('(prefers-reduced-motion: reduce)').matches;

/** Escolher o próximo da fila: busca na fila e um sorteador (pedido do dono, 23/12). */
function NextGamePanel() {
  const { today } = useUserClock();
  const library = useMyLibrary();
  const setFeatured = useSetFeatured();
  const [term, setTerm] = useState('');
  const [picked, setPicked] = useState<LibraryItem | null>(null);
  const [rolling, setRolling] = useState<string | null>(null);
  const timer = useRef<number | null>(null);
  useEffect(
    () => () => {
      if (timer.current !== null) window.clearInterval(timer.current);
    },
    [],
  );

  const backlog = (library.data ?? [])
    .filter((item) => item.status === 'BACKLOG')
    .sort((a, b) => a.statusChangedAt.localeCompare(b.statusChangedAt));
  const shown = (term.trim().length >= 2 ? findOwnedByTitle(backlog, term) : backlog).slice(0, 12);

  const draw = () => {
    if (backlog.length === 0) return;
    const final = backlog[Math.floor(Math.random() * backlog.length)] ?? null;
    if (reducedMotion()) {
      setPicked(final);
      return;
    }
    // Roleta curta: os títulos passam e param no sorteado.
    let spins = 0;
    setPicked(null);
    timer.current = window.setInterval(() => {
      spins += 1;
      const flash = backlog[Math.floor(Math.random() * backlog.length)];
      setRolling(flash?.title ?? null);
      if (spins >= 14 && timer.current !== null) {
        window.clearInterval(timer.current);
        timer.current = null;
        setRolling(null);
        setPicked(final);
      }
    }, 70);
  };

  if (backlog.length === 0) {
    return (
      <p className="text-sm text-muted">
        Sua fila está vazia. Marque jogos como "Na fila" na Biblioteca para escolher entre eles
        aqui.
      </p>
    );
  }

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-col gap-3 rounded-xl border border-accent/40 bg-accent/10 p-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <p className="text-sm">
            Não sabe qual zerar? Sorteie entre os {plural(backlog.length, 'jogo', 'jogos')} da fila.
          </p>
          <Button size="sm" onClick={draw} disabled={rolling !== null}>
            Sortear
          </Button>
        </div>
        <p aria-live="polite" className="min-h-6 font-display text-lg">
          {rolling ?? (picked ? `Próximo: ${picked.title}` : '')}
        </p>
      </div>

      {picked && (
        <div className="flex items-center gap-4 rounded-xl border border-border bg-surface-raised p-3">
          <CoverImage title={picked.title} url={picked.coverUrl} className="w-28 shrink-0" />
          <div className="flex min-w-0 flex-1 flex-col gap-2">
            <Link
              to={`/biblioteca/jogo/${picked.userGameId}`}
              className="truncate font-display text-lg hover:text-accent"
            >
              {picked.title}
            </Link>
            <p className="text-xs text-muted">
              na fila há {plural(daysWaiting(picked, today), 'dia', 'dias')}
            </p>
            <div className="flex flex-wrap gap-2">
              <Button
                size="sm"
                variant="secondary"
                onClick={() => {
                  setFeatured.mutate({ item: picked, slot: 1 });
                }}
              >
                Definir como missão
              </Button>
              <StartSessionButton item={picked} size="sm" variant="primary" />
            </div>
          </div>
        </div>
      )}

      <label className="flex flex-col gap-1 text-sm">
        Procurar na fila
        <Input
          value={term}
          onChange={(event) => {
            setTerm(event.target.value);
          }}
          placeholder="Digite parte do nome"
        />
      </label>
      <ul
        aria-label="Jogos na fila"
        className="grid grid-cols-[repeat(auto-fill,minmax(14rem,1fr))] gap-2"
      >
        {shown.map((item) => (
          <li key={item.userGameId}>
            <button
              type="button"
              onClick={() => {
                setPicked(item);
              }}
              className="flex w-full items-center gap-3 rounded-lg px-2 py-1.5 text-left hover:bg-surface-raised"
            >
              <CoverImage title={item.title} url={item.coverUrl} className="w-12 shrink-0" />
              <span className="min-w-0 flex-1 truncate text-sm">{item.title}</span>
              <span className="shrink-0 text-xs text-muted">
                {plural(daysWaiting(item, today), 'dia', 'dias')}
              </span>
            </button>
          </li>
        ))}
        {shown.length === 0 && <li className="text-sm text-muted">Nada com esse nome na fila.</li>}
      </ul>
    </div>
  );
}

const ICONS = {
  add: 'M12 5v14M5 12h14',
  import: 'M12 4v11m0 0-4-4m4 4 4-4M5 20h14',
  next: 'M4 7h3c6 0 4 10 10 10h3m0 0-3-3m3 3-3 3M4 17h3c2 0 3-1 4-3m2-4c1-2 2-3 4-3h3m0 0-3-3m3 3-3 3',
  wish: 'M12 20s-7.5-4.6-7.5-10A4.2 4.2 0 0 1 12 7.6 4.2 4.2 0 0 1 19.5 10c0 5.400-7.5 10-7.5 10Z',
  shelf: 'M4 20h16M6 20V6h4v14m0-11h4v11m0-12 3.5-1 2.5 13',
  trophy: 'M8 4h8v6a4 4 0 0 1-8 0V4Zm0 2H4.5c0 3 1.5 5 4 5M16 6h3.5c0 3-1.5 5-4 5M12 14v4m-4 2h8',
} as const;

const TILE =
  'group relative flex size-full min-h-16 flex-col justify-center gap-1.5 rounded-xl border border-border bg-surface-raised/60 px-3 py-2 text-left text-sm leading-tight transition-[border-color,background-color,scale] duration-150 hover:border-accent/50 hover:bg-accent/10 active:scale-[0.97]';

function TileContent({ icon, children }: { icon: keyof typeof ICONS; children: ReactNode }) {
  return (
    <>
      <svg
        viewBox="0 0 24 24"
        aria-hidden="true"
        className="size-5 shrink-0 text-accent"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        <path d={ICONS[icon]} />
      </svg>
      {children}
    </>
  );
}

function ActionButton({
  icon,
  children,
  onClick,
  extra,
}: {
  icon: keyof typeof ICONS;
  children: ReactNode;
  onClick: () => void;
  extra?: string;
}) {
  return (
    <button type="button" onClick={onClick} className={TILE}>
      <TileContent icon={icon}>{children}</TileContent>
      {extra && <span className="absolute right-3 top-2 font-semibold text-accent">{extra}</span>}
    </button>
  );
}

function ActionLink({
  icon,
  to,
  children,
}: {
  icon: keyof typeof ICONS;
  to: string;
  children: ReactNode;
}) {
  return (
    <Link to={to} className={TILE}>
      <TileContent icon={icon}>{children}</TileContent>
    </Link>
  );
}

/** "Adicionar jogo" no topo do Início (celular): a mesma janela das ações rápidas. */
export function AddGameButton({ className }: { className?: string }) {
  const [open, setOpen] = useState(false);
  const close = () => {
    setOpen(false);
  };
  return (
    <>
      <Button
        className={className}
        onClick={() => {
          setOpen(true);
        }}
      >
        Adicionar jogo
      </Button>
      <Dialog open={open} onClose={close} title="Adicionar jogo" className="max-w-5xl">
        <AddGameFlow onDone={close} />
      </Dialog>
    </>
  );
}

/**
 * Ações rápidas do Início (pedido do dono, 23/12): adicionar, importar e escolher o próximo da
 * fila abrem numa janela aqui mesmo, sem sair do Início; wishlist, coleções e zerados são atalhos.
 */
export function QuickActions() {
  const overview = useImportOverview();
  const [panel, setPanel] = useState<Panel>(null);
  const close = () => {
    setPanel(null);
  };
  return (
    // Mesma altura do mapa de atividade ao lado (o grid estica os dois cartões).
    <section
      aria-labelledby="titulo-acoes"
      className="flex h-full flex-col gap-3 rounded-2xl border border-border bg-gradient-to-b from-surface-raised/70 to-surface p-5"
    >
      <h2 id="titulo-acoes" className="font-display text-base sm:text-lg">
        Ações rápidas
      </h2>
      <ul className="grid flex-1 auto-rows-fr grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-2">
        <li>
          <ActionButton
            icon="add"
            onClick={() => {
              setPanel('add');
            }}
          >
            Adicionar jogo
          </ActionButton>
        </li>
        <li>
          <ActionButton
            icon="import"
            onClick={() => {
              setPanel('import');
            }}
            extra={overview.pending > 0 ? String(overview.pending) : undefined}
          >
            {overview.pending > 0 ? 'Continuar a importação' : 'Importar jogos'}
          </ActionButton>
        </li>
        <li>
          <ActionButton
            icon="next"
            onClick={() => {
              setPanel('next');
            }}
          >
            Escolher o próximo da fila
          </ActionButton>
        </li>
        <li>
          <ActionLink icon="wish" to="/wishlist/adicionar">
            Adicionar à wishlist
          </ActionLink>
        </li>
        <li>
          <ActionLink icon="shelf" to="/colecoes">
            Ver coleções
          </ActionLink>
        </li>
        <li>
          <ActionLink icon="trophy" to="/zerados">
            Ver todos os zerados
          </ActionLink>
        </li>
      </ul>

      <Dialog open={panel === 'add'} onClose={close} title="Adicionar jogo" className="max-w-5xl">
        <AddGameFlow onDone={close} />
      </Dialog>
      <Dialog
        open={panel === 'import'}
        onClose={close}
        title="Importar jogos"
        className="max-w-6xl"
      >
        <div className="flex flex-col gap-4">
          <ImportWizard />
          <Link
            to="/configuracoes/importar"
            onClick={close}
            className="self-start text-sm text-accent hover:underline"
          >
            Abrir a página completa de importação
          </Link>
        </div>
      </Dialog>
      <Dialog
        open={panel === 'next'}
        onClose={close}
        title="Escolher o próximo da fila"
        description="Procure na fila ou deixe a sorte decidir."
        className="max-w-4xl"
      >
        <NextGamePanel />
      </Dialog>
    </section>
  );
}
