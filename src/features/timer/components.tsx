import { useRef, useState } from 'react';
import { Link, useLocation } from 'react-router';

import {
  formatClock,
  resolveStoppedAt,
  runningSegmentSeconds,
  type ActiveSession,
} from '../../domain/journey/active-session';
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
import { useReminderHours } from './reminder-setting';
import { useReportSessionCardVisibility, useSessionCardVisible } from './session-card-visibility';
import {
  useActiveSession,
  useCancelSession,
  usePauseResume,
  usePlayed,
  useStartSession,
  useStopSession,
  useSwitchSessionGame,
} from './use-timer';

function PausedBadge() {
  return (
    <span className="rounded-full border border-border-strong px-2 py-0.5 text-xs uppercase tracking-wide text-muted">
      Pausada
    </span>
  );
}

/** Relógio vivo (aria-live desligado: um anúncio por segundo atrapalharia). Pausada, fica parado. */
function Clock({ session, className }: { session: ActiveSession; className?: string }) {
  const seconds = usePlayed(session);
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

/** "Parei de jogar às HH:MM": o servidor valida (entre o último retomar e agora) e conta só até ali. */
export function StopAtDialog({
  session,
  onClose,
}: {
  session: ActiveSession;
  onClose: () => void;
}) {
  const stop = useStopSession();
  const [time, setTime] = useState('');
  const [error, setError] = useState<string | null>(null);
  const resumed = new Date(session.resumedAt).toLocaleTimeString('pt-BR', {
    hour: '2-digit',
    minute: '2-digit',
  });
  return (
    <Dialog
      open
      onClose={onClose}
      title="Parei de jogar às…"
      description={`Esqueceu ${session.title} aberto? Só o tempo jogado até a hora que você informar conta.`}
    >
      <form
        noValidate
        className="flex flex-col gap-4"
        onSubmit={(event) => {
          event.preventDefault();
          const result = resolveStoppedAt(time, session, Date.now());
          if (!result.ok) {
            setError(
              result.reason === 'format'
                ? 'Informe a hora no formato HH:MM.'
                : result.reason === 'too_short'
                  ? 'Com essa hora a sessão teria menos de 1 min jogado.'
                  : `A hora precisa ficar entre ${resumed} (último retomar) e agora.`,
            );
            return;
          }
          stop.mutate({ session, options: { stoppedAt: result.iso } }, { onSuccess: onClose });
        }}
      >
        <label className="flex w-40 flex-col gap-1 text-sm">
          <span className="text-muted">Parei de jogar às</span>
          <Input
            type="time"
            value={time}
            aria-invalid={error ? true : undefined}
            onChange={(event) => {
              setTime(event.target.value);
              setError(null);
            }}
          />
        </label>
        <p className="text-sm text-muted">Vale entre {resumed} (último retomar) e agora.</p>
        {error && (
          <p role="alert" className="text-sm text-danger">
            {error}
          </p>
        )}
        <div className="flex justify-end gap-2">
          <Button variant="ghost" onClick={onClose}>
            Cancelar
          </Button>
          <Button type="submit" loading={stop.isPending}>
            Encerrar e registrar
          </Button>
        </div>
      </form>
    </Dialog>
  );
}

/** Pausar/Retomar: o tempo parado não conta (ADR-060). */
export function PauseResumeButton({
  session,
  size,
}: {
  session: ActiveSession;
  size?: 'sm' | 'md';
}) {
  const pauseResume = usePauseResume();
  const { online } = useSyncSnapshot();
  const paused = session.state === 'PAUSED';
  return (
    <Button
      size={size}
      variant="secondary"
      loading={pauseResume.isPending}
      disabled={!online}
      title={online ? undefined : 'Sem conexão — o cronômetro segue no servidor.'}
      aria-label={`${paused ? 'Retomar' : 'Pausar'} sessão de ${session.title}`}
      onClick={() => {
        pauseResume.mutate(paused ? 'resume' : 'pause');
      }}
    >
      {paused ? 'Retomar' : 'Pausar'}
    </Button>
  );
}

/** Pausar/Retomar + Encerrar (+ "Parei às…" quando a sessão está correndo e há espaço). */
export function SessionControls({
  session,
  size,
  compact = false,
}: {
  session: ActiveSession;
  size?: 'sm' | 'md';
  compact?: boolean;
}) {
  const [stopAt, setStopAt] = useState(false);
  const { online } = useSyncSnapshot();
  return (
    <div className="flex flex-wrap items-center gap-2">
      <PauseResumeButton session={session} size={size} />
      <StopSessionButton session={session} size={size} />
      {!compact && session.state === 'RUNNING' && (
        <Button
          variant="ghost"
          size={size}
          disabled={!online}
          onClick={() => {
            setStopAt(true);
          }}
        >
          Parei às…
        </Button>
      )}
      {stopAt && (
        <StopAtDialog
          session={session}
          onClose={() => {
            setStopAt(false);
          }}
        />
      )}
    </div>
  );
}

/**
 * "Ainda jogando X?" ao abrir o app, se a sessão está correndo há mais do limite
 * (3 h por padrão, configurável). Pausar, encerrar ou ajustar o fim; nada é decidido
 * sozinho. O teto de 12 h com confirmação continua no encerramento.
 */
export function SessionReminder() {
  const active = useActiveSession();
  const [hours] = useReminderHours();
  const [openedAt] = useState(() => Date.now());
  const [dismissed, setDismissed] = useState<string | null>(null);
  const [adjust, setAdjust] = useState(false);
  const pauseResume = usePauseResume();
  const session = active.data;
  if (session?.state !== 'RUNNING') {
    return null;
  }
  const key = `${session.id}:${session.resumedAt}`;
  if (dismissed === key || runningSegmentSeconds(session, openedAt) < hours * 3600) {
    return null;
  }
  if (adjust) {
    return (
      <StopAtDialog
        session={session}
        onClose={() => {
          setAdjust(false);
          setDismissed(key);
        }}
      />
    );
  }
  const close = () => {
    setDismissed(key);
  };
  return (
    <Dialog
      open
      onClose={close}
      title={`Ainda jogando ${session.title}?`}
      description={`A sessão está correndo há mais de ${String(hours)} h seguidas.`}
    >
      <div className="flex flex-col gap-3">
        <p className="text-sm text-muted">
          Pausar para o tempo parar de contar, encerrar agora ou informar a hora em que você parou.
          Nada é registrado sem a sua escolha.
        </p>
        <div className="flex flex-wrap items-center gap-2">
          <Button
            variant="secondary"
            loading={pauseResume.isPending}
            onClick={() => {
              pauseResume.mutate('pause', { onSuccess: close });
            }}
          >
            Pausar
          </Button>
          <StopSessionButton session={session} />
          <Button
            variant="secondary"
            onClick={() => {
              setAdjust(true);
            }}
          >
            Ajustar fim
          </Button>
          <Button variant="ghost" onClick={close}>
            Agora não
          </Button>
        </div>
      </div>
    </Dialog>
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
    return <SessionControls session={current} size={size} compact={size === 'sm'} />;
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
  const ref = useRef<HTMLElement>(null);
  useReportSessionCardVisibility(ref, Boolean(session));
  if (!session) {
    return null;
  }
  const item = library.data?.find((game) => game.userGameId === session.userGameId);
  return (
    <section
      ref={ref}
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
        <div className="flex items-center gap-3">
          <Clock session={session} className="font-display text-4xl tabular-nums" />
          {session.state === 'PAUSED' && <PausedBadge />}
        </div>
        <p className="text-sm text-muted">
          Sessão nº {session.sessionNumber}
          {item && item.playtimeSeconds > 0 && ` · ${formatDuration(item.playtimeSeconds)} no jogo`}
        </p>
      </div>
      <SessionControls session={session} />
    </section>
  );
}

/**
 * Widget flutuante em todas as telas com sessão ativa (rodando ou pausada). No Início,
 * fica oculto só enquanto o cartão "Sessão atual" está na tela (Fase 11.1A).
 */
export function SessionWidget() {
  const active = useActiveSession();
  const location = useLocation();
  const cardVisible = useSessionCardVisible();
  const session = active.data;
  if (!session || (location.pathname === '/' && cardVisible)) {
    return null;
  }
  return (
    <aside
      aria-label="Sessão em andamento"
      className="fixed bottom-[calc(1rem+var(--dock))] right-4 z-40 flex items-center gap-3 rounded-full border border-accent/50 bg-surface-raised py-2 pl-4 pr-2 shadow-lg shadow-black/40"
    >
      <span
        aria-hidden="true"
        className={
          session.state === 'PAUSED'
            ? 'size-2 rounded-full bg-muted'
            : 'size-2 rounded-full bg-accent'
        }
      />
      <Link
        to={`/biblioteca/jogo/${session.userGameId}`}
        className="max-w-32 truncate text-sm hover:text-accent sm:max-w-48"
      >
        {session.title}
      </Link>
      <Clock session={session} className="text-sm tabular-nums" />
      {session.state === 'PAUSED' && <PausedBadge />}
      <PauseResumeButton session={session} size="sm" />
      <StopSessionButton session={session} size="sm" />
    </aside>
  );
}
