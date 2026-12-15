import { useState } from 'react';

import { ordinalLabel } from '../../../domain/journey/completions';
import { buildTimeline, type TimelineEntry } from '../../../domain/journey/timeline';
import type { Moment, Session } from '../../../domain/journey/types';
import type { LibraryItem } from '../../../domain/library/library';
import { formatDuration, formatPartialDate } from '../../../shared/format';
import { Button } from '../../../shared/ui/Button';
import { EmptyState } from '../../../shared/ui/EmptyState';
import { Skeleton } from '../../../shared/ui/Skeleton';
import { useGameDetail } from '../../game/use-game';
import { HOLD_REASON_LABELS, STATUS_LABELS } from '../../library/labels';
import { usePlatforms } from '../../library/library-queries';
import {
  COMPLETION_KIND_LABELS,
  MOMENT_TYPE_LABELS,
  participantLabel,
  PLAY_MODE_LABELS,
  precisionHint,
} from '../labels';
import { useJourney, useTrashMoment, useTrashSession } from '../use-journey';
import { LogSessionDialog } from './LogSessionDialog';
import { MomentDialog } from './MomentDialog';

const MARKERS: Record<TimelineEntry['kind'], { icon: string; label: string }> = {
  session: { icon: '▶', label: 'Sessão' },
  status: { icon: '•', label: 'Status' },
  completion: { icon: '🏆', label: 'Conclusão' },
  moment: { icon: '✦', label: 'Momento' },
};

interface EntryActions {
  editSession: (session: Session) => void;
  trashSession: (session: Session) => void;
  editMoment: (moment: Moment) => void;
  trashMoment: (moment: Moment) => void;
}

function EntryBody({
  entry,
  platformName,
  actions,
}: {
  entry: TimelineEntry;
  platformName: (id: string | null) => string | null;
  actions: EntryActions;
}) {
  switch (entry.kind) {
    case 'session': {
      const { session } = entry;
      const platform = platformName(session.platformId);
      return (
        <>
          <p>
            Jogou {formatDuration(session.durationSeconds)}
            {platform && <span className="text-muted"> · {platform}</span>}
          </p>
          {session.note && <p className="text-sm text-muted">{session.note}</p>}
          <div className="mt-1 flex gap-2">
            <Button
              size="sm"
              variant="ghost"
              aria-label={`Editar sessão de ${formatPartialDate(entry.date)}`}
              onClick={() => {
                actions.editSession(session);
              }}
            >
              Editar
            </Button>
            <Button
              size="sm"
              variant="ghost"
              aria-label={`Apagar sessão de ${formatPartialDate(entry.date)}`}
              onClick={() => {
                actions.trashSession(session);
              }}
            >
              Apagar
            </Button>
          </div>
        </>
      );
    }
    case 'status': {
      const { event } = entry;
      return (
        <>
          <p>
            {event.fromStatus
              ? `${STATUS_LABELS[event.fromStatus]} → ${STATUS_LABELS[event.toStatus]}`
              : `Entrou na biblioteca como ${STATUS_LABELS[event.toStatus]}`}
            {event.holdReason && (
              <span className="text-muted"> · {HOLD_REASON_LABELS[event.holdReason]}</span>
            )}
          </p>
          {event.note && <p className="text-sm text-muted">{event.note}</p>}
        </>
      );
    }
    case 'completion': {
      const { completion } = entry;
      return (
        <>
          <p className="font-medium">{ordinalLabel(completion)}</p>
          <p className="text-sm text-muted">
            {[
              COMPLETION_KIND_LABELS[completion.kind],
              PLAY_MODE_LABELS[completion.mode],
              completion.durationSeconds ? formatDuration(completion.durationSeconds) : null,
              completion.participants.length > 0
                ? `com ${completion.participants.map(participantLabel).join(', ')}`
                : null,
            ]
              .filter(Boolean)
              .join(' · ')}
          </p>
        </>
      );
    }
    case 'moment': {
      const { moment } = entry;
      const name = `${MOMENT_TYPE_LABELS[moment.type].toLowerCase()} ${moment.title ?? formatPartialDate(entry.date)}`;
      return (
        <>
          <p
            className={
              moment.type === 'MILESTONE'
                ? 'inline-flex items-center gap-2 rounded-md border border-accent/50 bg-accent/10 px-2 py-0.5 font-medium text-accent'
                : undefined
            }
          >
            {MOMENT_TYPE_LABELS[moment.type]}
            {moment.title && `: ${moment.title}`}
          </p>
          {moment.body && <p className="whitespace-pre-line text-sm text-muted">{moment.body}</p>}
          <div className="mt-1 flex gap-2">
            <Button
              size="sm"
              variant="ghost"
              aria-label={`Editar ${name}`}
              onClick={() => {
                actions.editMoment(moment);
              }}
            >
              Editar
            </Button>
            <Button
              size="sm"
              variant="ghost"
              aria-label={`Apagar ${name}`}
              onClick={() => {
                actions.trashMoment(moment);
              }}
            >
              Apagar
            </Button>
          </div>
        </>
      );
    }
  }
}

/**
 * Aba Jornada: sessões, mudanças de status, conclusões e momentos numa linha
 * do tempo pela data do fato, com datas parciais indicadas e um grupo "Sem
 * data" no fim (doc 18 §4.2).
 */
export function JourneyTab({ item }: { item: LibraryItem }) {
  const journey = useJourney(item.userGameId);
  const detail = useGameDetail(item.userGameId);
  const platforms = usePlatforms();
  const trashSession = useTrashSession(item.userGameId);
  const trashMoment = useTrashMoment(item.userGameId);
  const [sessionDialog, setSessionDialog] = useState<Session | 'new' | null>(null);
  const [momentDialog, setMomentDialog] = useState<Moment | 'new' | null>(null);
  const actions: EntryActions = {
    editSession: setSessionDialog,
    trashSession: (session) => {
      trashSession.mutate(session.id);
    },
    editMoment: setMomentDialog,
    trashMoment: (moment) => {
      trashMoment.mutate(moment.id);
    },
  };

  if (journey.isPending || detail.isPending) {
    return <Skeleton className="h-64 w-full" />;
  }
  if (journey.isError || detail.isError) {
    return (
      <EmptyState
        title="Não foi possível carregar a jornada"
        description="Verifique a conexão e tente de novo."
        action={
          <Button
            variant="secondary"
            onClick={() => {
              void journey.refetch();
              void detail.refetch();
            }}
          >
            Tentar de novo
          </Button>
        }
      />
    );
  }

  const groups = buildTimeline(journey.data, detail.data.history);
  const platformName = (id: string | null) =>
    platforms.data?.find((platform) => platform.id === id)?.name ?? null;

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-muted">
          O que aconteceu e quando. Datas aproximadas valem: o que importa é a história.
        </p>
        <div className="flex flex-wrap gap-2">
          <Button
            onClick={() => {
              setSessionDialog('new');
            }}
          >
            Registrar sessão
          </Button>
          <Button
            variant="secondary"
            onClick={() => {
              setMomentDialog('new');
            }}
          >
            {item.trackingMode === 'OPEN_ENDED'
              ? 'Registrar marco ou momento'
              : 'Registrar momento'}
          </Button>
        </div>
      </div>
      {groups.map((group) => (
        <section
          key={group.key}
          aria-labelledby={`jornada-${group.key}`}
          className="flex flex-col gap-3"
        >
          <h2 id={`jornada-${group.key}`} className="font-display text-xl">
            {group.label}
          </h2>
          <ol className="flex flex-col gap-4 border-l border-border pl-5">
            {group.entries.map((entry) => {
              const marker = MARKERS[entry.kind];
              const hint = precisionHint(entry.date.precision);
              return (
                <li key={`${entry.kind}-${entry.id}`} className="relative">
                  <span
                    aria-hidden="true"
                    className="absolute -left-[30px] top-0 flex size-5 items-center justify-center rounded-full bg-surface text-xs text-accent"
                  >
                    {marker.icon}
                  </span>
                  <p className="text-sm text-muted">
                    <span className="sr-only">{marker.label}, </span>
                    {formatPartialDate(entry.date)}
                    {hint && (
                      <span className="ml-2 rounded-full border border-border-strong px-2 py-0.5 text-xs">
                        {hint}
                      </span>
                    )}
                  </p>
                  <EntryBody entry={entry} platformName={platformName} actions={actions} />
                </li>
              );
            })}
          </ol>
        </section>
      ))}
      <LogSessionDialog
        key={
          sessionDialog === null ? 'fechado' : sessionDialog === 'new' ? 'nova' : sessionDialog.id
        }
        game={item}
        open={sessionDialog !== null}
        session={sessionDialog === null || sessionDialog === 'new' ? undefined : sessionDialog}
        onClose={() => {
          setSessionDialog(null);
        }}
      />
      <MomentDialog
        key={momentDialog === null ? 'fechado' : momentDialog === 'new' ? 'novo' : momentDialog.id}
        game={item}
        completions={journey.data.completions}
        open={momentDialog !== null}
        moment={momentDialog === null || momentDialog === 'new' ? undefined : momentDialog}
        onClose={() => {
          setMomentDialog(null);
        }}
      />
    </div>
  );
}
