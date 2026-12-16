import { useState } from 'react';
import { Link, useLocation } from 'react-router';

import { formatClock, type ActiveSession } from '../../domain/journey/active-session';
import { optionalDurationSchema } from '../../domain/journey/schemas';
import type { LibraryItem } from '../../domain/library/library';
import { isLibraryFailure } from '../../domain/library/types';
import { formatDuration } from '../../shared/format';
import { Button } from '../../shared/ui/Button';
import { CoverImage } from '../../shared/ui/CoverImage';
import { Dialog } from '../../shared/ui/Dialog';
import { Input } from '../../shared/ui/Input';
import { useMyLibrary } from '../library/use-library';
import { useSyncSnapshot } from '../sync/use-sync';
import {
  useActiveSession,
  useCancelSession,
  useElapsed,
  useStartSession,
  useStopSession,
  useSwitchSessionGame,
} from './use-timer';

/** Relógio vivo (aria-live desligado: um anúncio por segundo atrapalharia). */
function Clock({ session, className }: { session: ActiveSession; className?: string }) {
  const seconds = useElapsed(session);
  return (
    <time
      dateTime={`PT${String(seconds)}S`}
      className={className}
      aria-label={`Tempo de sessão: ${formatDuration(seconds) === '—' ? 'menos de 1 min' : formatDuration(seconds)}`}
    >
      {formatClock(seconds)}
    </time>
  );
}

/** Mais de 12 h: confirmar o tempo do cronômetro ou informar o real (só para menos). */
function LongSessionDialog({
  session,
  seconds,
  onClose,
}: {
  session: ActiveSession;
  seconds: number;
  onClose: () => void;
}) {
  const stop = useStopSession();
  const cancel = useCancelSession();
  // Arredonda para baixo: o ajuste nunca passa do tempo do cronômetro.
  const [hours, setHours] = useState(String(Math.floor(seconds / 3600)));
  const [minutes, setMinutes] = useState(String(Math.floor((seconds % 3600) / 60)));
  const [error, setError] = useState<string | null>(null);
  return (
    <Dialog
      open
      onClose={onClose}
      title="Esqueceu o cronômetro ligado?"
      description={`A sessão de ${session.title} está com ${formatDuration(seconds)}.`}
    >
      <form
        noValidate
        className="flex flex-col gap-4"
        onSubmit={(event) => {
          event.preventDefault();
          const parsed = optionalDurationSchema.safeParse({ hours, minutes });
          if (
            !parsed.success ||
            parsed.data === null ||
            parsed.data > seconds ||
            parsed.data < 60
          ) {
            setError('Informe entre 1 min e o tempo do cronômetro.');
            return;
          }
          stop.mutate(
            { session, options: { confirmLong: true, durationSeconds: parsed.data } },
            { onSuccess: onClose },
          );
        }}
      >
        <p className="text-sm text-muted">
          Confirme o tempo ou informe quanto você jogou de verdade. Nada é gravado até você decidir.
        </p>
        <div className="flex gap-2">
          <label className="flex w-24 flex-col gap-1 text-sm">
            <span className="text-muted">Horas</span>
            <Input
              inputMode="numeric"
              value={hours}
              onChange={(event) => {
                setHours(event.target.value);
                setError(null);
              }}
            />
          </label>
          <label className="flex w-24 flex-col gap-1 text-sm">
            <span className="text-muted">Minutos</span>
            <Input
              inputMode="numeric"
              value={minutes}
              onChange={(event) => {
                setMinutes(event.target.value);
                setError(null);
              }}
            />
          </label>
        </div>
        {error && <p className="text-sm text-danger">{error}</p>}
        <div className="flex flex-wrap justify-end gap-2">
          <Button
            variant="ghost"
            onClick={() => {
              cancel.mutate(undefined, { onSuccess: onClose });
            }}
          >
            Descartar sessão
          </Button>
          <Button type="submit" loading={stop.isPending}>
            Registrar
          </Button>
        </div>
      </form>
    </Dialog>
  );
}

/** "Encerrar sessão": o servidor calcula a duração (ADR-052). */
export function StopSessionButton({
  session,
  size,
}: {
  session: ActiveSession;
  size?: 'sm' | 'md';
}) {
  const stop = useStopSession();
  const { online } = useSyncSnapshot();
  const [confirm, setConfirm] = useState<number | null>(null);
  return (
    <>
      <Button
        size={size}
        loading={stop.isPending}
        disabled={!online}
        title={
          online
            ? undefined
            : 'Sem conexão — o cronômetro continua no servidor; encerre quando a conexão voltar.'
        }
        aria-label={`Encerrar sessão de ${session.title}`}
        onClick={() => {
          stop.mutate(
            { session },
            {
              onSuccess: (result) => {
                if (result.status === 'NEEDS_CONFIRMATION') {
                  setConfirm(result.durationSeconds);
                }
              },
            },
          );
        }}
      >
        Encerrar sessão
      </Button>
      {!online && (
        <span className="text-xs text-muted">
          Sem conexão — o cronômetro segue no servidor; encerre quando voltar.
        </span>
      )}
      {confirm !== null && (
        <LongSessionDialog
          session={session}
          seconds={confirm}
          onClose={() => {
            setConfirm(null);
          }}
        />
      )}
    </>
  );
}

/** Já há uma sessão: encerrar a atual e começar esta, ou trocar o jogo da atual. */
function ConflictDialog({
  current,
  item,
  onClose,
}: {
  current: ActiveSession;
  item: LibraryItem;
  onClose: () => void;
}) {
  const stop = useStopSession();
  const start = useStartSession();
  const switchGame = useSwitchSessionGame();
  return (
    <Dialog
      open
      onClose={onClose}
      title="Já há uma sessão em andamento"
      description={`${current.title} está rodando. Uma sessão por vez.`}
    >
      <div className="flex flex-col gap-2">
        <Button
          loading={stop.isPending || start.isPending}
          onClick={() => {
            stop.mutate(
              { session: current },
              {
                onSuccess: (result) => {
                  if (result.status !== 'NEEDS_CONFIRMATION') {
                    start.mutate(item);
                  }
                  onClose();
                },
              },
            );
          }}
        >
          Encerrar {current.title} e começar {item.title}
        </Button>
        <Button
          variant="secondary"
          loading={switchGame.isPending}
          onClick={() => {
            switchGame.mutate(item, { onSuccess: onClose });
          }}
        >
          Trocar o jogo da sessão atual (mantém o tempo)
        </Button>
        <Button variant="ghost" onClick={onClose}>
          Continuar com {current.title}
        </Button>
      </div>
    </Dialog>
  );
}

/** "Iniciar sessão" (página do jogo e card da biblioteca); com a sessão dele rodando, vira "Encerrar". */
export function StartSessionButton({
  item,
  size,
  variant = 'secondary',
}: {
  item: LibraryItem;
  size?: 'sm' | 'md';
  /** `primary` quando é a ação principal do card (Início unificado). */
  variant?: 'primary' | 'secondary';
}) {
  const active = useActiveSession();
  const start = useStartSession();
  const [conflict, setConflict] = useState(false);
  const { online } = useSyncSnapshot();
  const current = active.data ?? null;

  if (current?.userGameId === item.userGameId) {
    return <StopSessionButton session={current} size={size} />;
  }
  return (
    <>
      <Button
        size={size}
        variant={variant}
        loading={start.isPending}
        disabled={!online}
        title={online ? undefined : 'Sem conexão — registre a sessão manualmente.'}
        aria-label={`Iniciar sessão de ${item.title}`}
        onClick={() => {
          start.mutate(item, {
            onError: (error) => {
              if (isLibraryFailure(error) && error.code === 'session_active') {
                void active.refetch().then(() => {
                  setConflict(true);
                });
              }
            },
          });
        }}
      >
        Iniciar sessão
      </Button>
      {!online && (
        <span className="text-xs text-muted">Sem conexão — registre a sessão manualmente.</span>
      )}
      {conflict && current && (
        <ConflictDialog
          current={current}
          item={item}
          onClose={() => {
            setConflict(false);
          }}
        />
      )}
    </>
  );
}

/**
 * "Sessão atual" no Início: capa, tempo correndo, sessão nº, tempo total no
 * jogo e "Encerrar sessão". Sem cronômetro, nada aparece.
 */
export function CurrentSessionCard() {
  const active = useActiveSession();
  const library = useMyLibrary();
  const session = active.data;
  if (!session) {
    return null;
  }
  const item = library.data?.find((game) => game.userGameId === session.userGameId);
  return (
    <section
      aria-labelledby="titulo-sessao-atual"
      className="flex flex-col gap-4 rounded-2xl border border-accent/50 bg-surface p-5 sm:flex-row sm:items-center"
    >
      <CoverImage title={session.title} url={session.coverUrl} className="w-24 shrink-0" />
      <div className="flex flex-1 flex-col gap-1">
        <h2 id="titulo-sessao-atual" className="text-sm uppercase tracking-widest text-accent">
          Sessão atual
        </h2>
        <p className="font-display text-2xl">
          <Link to={`/biblioteca/jogo/${session.userGameId}`} className="hover:text-accent">
            {session.title}
          </Link>
        </p>
        <Clock session={session} className="font-display text-4xl tabular-nums" />
        <p className="text-sm text-muted">
          Sessão nº {session.sessionNumber}
          {item && item.playtimeSeconds > 0 && ` · ${formatDuration(item.playtimeSeconds)} no jogo`}
        </p>
      </div>
      <StopSessionButton session={session} />
    </section>
  );
}

/** Widget flutuante nas outras telas: tempo e encerrar. No Início, o cartão já mostra. */
export function SessionWidget() {
  const active = useActiveSession();
  const location = useLocation();
  const session = active.data;
  if (!session || location.pathname === '/') {
    return null;
  }
  return (
    <aside
      aria-label="Sessão em andamento"
      className="fixed bottom-4 right-4 z-40 flex items-center gap-3 rounded-full border border-accent/50 bg-surface-raised py-2 pl-4 pr-2 shadow-lg shadow-black/40"
    >
      <span aria-hidden="true" className="size-2 rounded-full bg-accent" />
      <Link
        to={`/biblioteca/jogo/${session.userGameId}`}
        className="max-w-32 truncate text-sm hover:text-accent sm:max-w-48"
      >
        {session.title}
      </Link>
      <Clock session={session} className="text-sm tabular-nums" />
      <StopSessionButton session={session} size="sm" />
    </aside>
  );
}
