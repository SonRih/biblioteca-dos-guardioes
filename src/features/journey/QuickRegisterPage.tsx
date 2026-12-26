import { useState } from 'react';
import { Link } from 'react-router';

import { findOwnedByTitle, type LibraryItem } from '../../domain/library/library';
import { Button } from '../../shared/ui/Button';
import { CoverImage } from '../../shared/ui/CoverImage';
import { EmptyState } from '../../shared/ui/EmptyState';
import { Input } from '../../shared/ui/Input';
import { PageHeader } from '../../shared/ui/PageHeader';
import { Skeleton } from '../../shared/ui/Skeleton';
import { statusText } from '../library/labels';
import { useMyLibrary } from '../library/use-library';
import { StartSessionButton } from '../timer/components';
import { CompletionDialog } from './components/CompletionDialog';
import { LogSessionDialog } from './components/LogSessionDialog';
import { MomentDialog } from './components/MomentDialog';

type Action = 'session' | 'moment' | 'completion';

/** Em andamento primeiro; depois, o que mexeu por último. */
function suggestions(items: LibraryItem[]): LibraryItem[] {
  return [...items]
    .sort(
      (a, b) =>
        Number(b.status === 'PLAYING') - Number(a.status === 'PLAYING') ||
        b.lastActivityAt.localeCompare(a.lastActivityAt),
    )
    .slice(0, 8);
}

/**
 * Registro rápido (26/12), feito para o celular: escolher o jogo e registrar sessão, momento, foto ou
 * conclusão, sem passar pela página dele. Também é atalho do app instalado.
 */
export function QuickRegisterPage() {
  const library = useMyLibrary();
  const [term, setTerm] = useState('');
  const [gameId, setGameId] = useState<string | null>(null);
  const [action, setAction] = useState<Action | null>(null);
  const items = library.data ?? [];
  const game = items.find((item) => item.userGameId === gameId);
  const shown =
    term.trim().length >= 2 ? findOwnedByTitle(items, term).slice(0, 12) : suggestions(items);
  const close = () => {
    setAction(null);
  };

  return (
    <div className="mx-auto flex w-full max-w-3xl flex-col gap-6">
      <PageHeader title="Registrar" description="Escolha o jogo e diga o que aconteceu." />
      {game && (
        <section
          aria-label={`Registrar em ${game.title}`}
          className="flex flex-col gap-4 rounded-2xl border border-accent/50 bg-accent/10 p-4"
        >
          <div className="flex items-center gap-4">
            <CoverImage title={game.title} url={game.coverUrl} className="w-16 shrink-0" />
            <div className="min-w-0 flex-1">
              <h2 className="font-display text-xl leading-tight">{game.title}</h2>
              <p className="text-sm text-muted">{statusText(game)}</p>
            </div>
          </div>
          <div className="grid grid-cols-2 gap-2 *:h-12">
            <StartSessionButton item={game} variant="primary" />
            <Button
              variant="secondary"
              onClick={() => {
                setAction('session');
              }}
            >
              Já joguei
            </Button>
            <Button
              variant="secondary"
              onClick={() => {
                setAction('moment');
              }}
            >
              Momento
            </Button>
            <Link
              to={`/biblioteca/jogo/${game.userGameId}?aba=capturas`}
              className="inline-flex items-center justify-center rounded-md border border-border-strong bg-surface-raised px-4 font-medium hover:border-accent/60"
            >
              Foto ou captura
            </Link>
            <Button
              variant="secondary"
              className="col-span-2"
              onClick={() => {
                setAction('completion');
              }}
            >
              Zerei!
            </Button>
          </div>
          <LogSessionDialog game={game} open={action === 'session'} onClose={close} />
          <MomentDialog game={game} completions={[]} open={action === 'moment'} onClose={close} />
          <CompletionDialog item={game} open={action === 'completion'} onClose={close} />
        </section>
      )}
      {library.isPending ? (
        <Skeleton className="h-64 w-full" />
      ) : items.length === 0 ? (
        <EmptyState
          title="Nenhum jogo na estante ainda"
          description="Adicione o jogo que você está jogando para registrar por aqui."
          action={
            <Link to="/biblioteca/adicionar" className="text-accent hover:underline">
              Adicionar jogo
            </Link>
          }
        />
      ) : (
        <section aria-label="Escolher o jogo" className="flex flex-col gap-3">
          <Input
            type="search"
            aria-label="Procurar na biblioteca"
            placeholder="Procurar outro jogo"
            autoComplete="off"
            value={term}
            onChange={(event) => {
              setTerm(event.target.value);
            }}
          />
          <ul className="grid grid-cols-[minmax(0,1fr)] gap-2 sm:grid-cols-2">
            {shown.map((item) => (
              <li key={item.userGameId}>
                <button
                  type="button"
                  aria-pressed={item.userGameId === gameId}
                  onClick={() => {
                    setGameId(item.userGameId);
                    window.scrollTo({ top: 0 });
                  }}
                  className="flex w-full items-center gap-3 rounded-xl border border-border bg-surface p-2 text-left hover:border-accent/60 aria-pressed:border-accent"
                >
                  <CoverImage title={item.title} url={item.coverUrl} className="w-11 shrink-0" />
                  <span className="min-w-0 flex-1">
                    <span className="block truncate font-medium">{item.title}</span>
                    <span className="block truncate text-sm text-muted">{statusText(item)}</span>
                  </span>
                </button>
              </li>
            ))}
          </ul>
          {shown.length === 0 && <p className="text-muted">Nenhum jogo seu com esse nome.</p>}
        </section>
      )}
    </div>
  );
}
