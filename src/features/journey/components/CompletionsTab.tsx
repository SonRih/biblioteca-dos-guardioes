import { useId, useState } from 'react';

import { formatRatingOutOf } from '../../../domain/library/rating';
import {
  deletionNeedsNewStatus,
  numberCompletions,
  ordinalLabel,
  type NumberedCompletion,
} from '../../../domain/journey/completions';
import type { LibraryItem } from '../../../domain/library/library';
import { HOLD_REASONS, type HoldReason, type UserGameStatus } from '../../../domain/library/types';
import { formatDuration, formatPartialDate } from '../../../shared/format';
import { Button } from '../../../shared/ui/Button';
import { Dialog } from '../../../shared/ui/Dialog';
import { EmptyState } from '../../../shared/ui/EmptyState';
import { SegmentedControl } from '../../../shared/ui/SegmentedControl';
import { Skeleton } from '../../../shared/ui/Skeleton';
import { HOLD_REASON_LABELS, STATUS_LABELS } from '../../library/labels';
import { usePlatforms } from '../../library/library-queries';
import {
  COMPLETION_KIND_LABELS,
  participantLabel,
  PLAY_MODE_LABELS,
  precisionHint,
} from '../labels';
import { useJourney, useTrashCompletion } from '../use-journey';
import { CompletionDialog } from './CompletionDialog';

type NewStatus = Exclude<UserGameStatus, 'COMPLETED'>;
const NEW_STATUS_OPTIONS = (['PLAYING', 'BACKLOG', 'ON_HOLD', 'DROPPED'] as const).map((value) => ({
  value,
  label: STATUS_LABELS[value],
}));
const HOLD_OPTIONS = HOLD_REASONS.map((value) => ({ value, label: HOLD_REASON_LABELS[value] }));

/**
 * Apagar a última conclusão de um jogo Concluído exige escolher o novo status
 * na mesma operação (doc 06 §1.2): nada fica Concluído sem conclusão.
 */
function LastCompletionDialog({
  completion,
  item,
  onClose,
}: {
  completion: NumberedCompletion | null;
  item: LibraryItem;
  onClose: () => void;
}) {
  const trash = useTrashCompletion(item.userGameId);
  const [status, setStatus] = useState<NewStatus>('PLAYING');
  const [reason, setReason] = useState<HoldReason>('TAKING_BREAK');
  return (
    <Dialog
      open={completion !== null}
      onClose={onClose}
      title="Apagar a única conclusão?"
      description={`${item.title} deixa de estar Concluído. Qual é o status agora?`}
    >
      <div className="flex flex-col gap-5">
        <SegmentedControl
          label="Novo status"
          options={NEW_STATUS_OPTIONS}
          value={status}
          onChange={setStatus}
        />
        {status === 'ON_HOLD' && (
          <SegmentedControl
            label="Motivo da pausa"
            options={HOLD_OPTIONS}
            value={reason}
            onChange={setReason}
          />
        )}
        <p className="text-sm text-muted">A conclusão vai para a lixeira e pode ser desfeita.</p>
        <div className="flex justify-end gap-2">
          <Button variant="ghost" onClick={onClose}>
            Cancelar
          </Button>
          <Button
            variant="danger"
            onClick={() => {
              if (completion) {
                trash.mutate({
                  completionId: completion.id,
                  newStatus: { status, holdReason: status === 'ON_HOLD' ? reason : null },
                });
              }
              onClose();
            }}
          >
            Apagar e mudar status
          </Button>
        </div>
      </div>
    </Dialog>
  );
}

function CompletionCard({
  completion,
  platformName,
  onEdit,
  onDelete,
}: {
  completion: NumberedCompletion;
  platformName: string | null;
  onEdit: () => void;
  onDelete: () => void;
}) {
  const headingId = useId();
  const hint = precisionHint(completion.completedOn.precision);
  const label = ordinalLabel(completion);
  return (
    <li>
      <article
        aria-labelledby={headingId}
        className="flex flex-col gap-3 rounded-xl border border-border bg-surface p-4"
      >
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h3 id={headingId} className="font-display text-lg">
            {label}
          </h3>
          <p className="text-sm text-muted">
            {formatPartialDate(completion.completedOn)}
            {hint && (
              <span className="ml-2 rounded-full border border-border-strong px-2 py-0.5 text-xs">
                {hint}
              </span>
            )}
          </p>
        </div>
        <dl className="grid grid-cols-2 gap-x-6 gap-y-2 text-sm sm:grid-cols-4">
          <div>
            <dt className="text-muted">Tipo</dt>
            <dd>{COMPLETION_KIND_LABELS[completion.kind]}</dd>
          </div>
          <div>
            <dt className="text-muted">Modo</dt>
            <dd>{PLAY_MODE_LABELS[completion.mode]}</dd>
          </div>
          {platformName && (
            <div>
              <dt className="text-muted">Plataforma</dt>
              <dd>{platformName}</dd>
            </div>
          )}
          {completion.durationSeconds !== null && (
            <div>
              <dt className="text-muted">Duração</dt>
              <dd>{formatDuration(completion.durationSeconds)}</dd>
            </div>
          )}
          {completion.rating !== null && (
            <div>
              <dt className="text-muted">Nota</dt>
              <dd>{formatRatingOutOf(completion.rating)}</dd>
            </div>
          )}
          {completion.difficulty && (
            <div>
              <dt className="text-muted">Dificuldade</dt>
              <dd>{completion.difficulty}</dd>
            </div>
          )}
        </dl>
        {completion.participants.length > 0 && (
          <p className="text-sm">
            <span className="text-muted">Com </span>
            {completion.participants.map(participantLabel).join(', ')}
          </p>
        )}
        {completion.notes && <p className="whitespace-pre-line text-sm">{completion.notes}</p>}
        <div className="flex gap-2">
          <Button size="sm" variant="secondary" onClick={onEdit} aria-label={`Editar ${label}`}>
            Editar
          </Button>
          <Button size="sm" variant="ghost" onClick={onDelete} aria-label={`Apagar ${label}`}>
            Apagar
          </Button>
        </div>
      </article>
    </li>
  );
}

/** Aba Conclusões (ADR-013): cada vez que zerou, com ordinal derivado e replays. */
export function CompletionsTab({ item }: { item: LibraryItem }) {
  const journey = useJourney(item.userGameId);
  const platforms = usePlatforms();
  const trash = useTrashCompletion(item.userGameId);
  const [editing, setEditing] = useState<NumberedCompletion | 'new' | null>(null);
  const [lastToDelete, setLastToDelete] = useState<NumberedCompletion | null>(null);

  if (journey.isPending) {
    return <Skeleton className="h-48 w-full" />;
  }
  if (journey.isError) {
    return (
      <EmptyState
        title="Não foi possível carregar as conclusões"
        description="Verifique a conexão e tente de novo."
        action={
          <Button variant="secondary" onClick={() => void journey.refetch()}>
            Tentar de novo
          </Button>
        }
      />
    );
  }

  const numbered = numberCompletions(journey.data.completions);
  const platformName = (id: string | null) =>
    platforms.data?.find((platform) => platform.id === id)?.name ?? null;

  return (
    <div className="flex flex-col gap-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-muted">
          {numbered.length === 0
            ? 'Nenhuma conclusão registrada.'
            : numbered.length === 1
              ? 'Concluído 1 vez.'
              : `Concluído ${String(numbered.length)} vezes.`}
        </p>
        <Button
          onClick={() => {
            setEditing('new');
          }}
        >
          Registrar conclusão
        </Button>
      </div>
      {numbered.length === 0 ? (
        <EmptyState
          title="Ainda sem conclusões"
          description="Zerou? Registre com a data que lembrar, mesmo que seja só o ano, ou sem data."
        />
      ) : (
        <ol className="flex flex-col gap-3">
          {[...numbered].reverse().map((completion) => (
            <CompletionCard
              key={completion.id}
              completion={completion}
              platformName={platformName(completion.platformId)}
              onEdit={() => {
                setEditing(completion);
              }}
              onDelete={() => {
                if (deletionNeedsNewStatus(item.status, numbered.length)) {
                  setLastToDelete(completion);
                } else {
                  trash.mutate({ completionId: completion.id });
                }
              }}
            />
          ))}
        </ol>
      )}
      <CompletionDialog
        key={editing === null ? 'fechado' : editing === 'new' ? 'nova' : editing.id}
        item={item}
        open={editing !== null}
        completion={editing === null || editing === 'new' ? undefined : editing}
        onClose={() => {
          setEditing(null);
        }}
      />
      <LastCompletionDialog
        completion={lastToDelete}
        item={item}
        onClose={() => {
          setLastToDelete(null);
        }}
      />
    </div>
  );
}
