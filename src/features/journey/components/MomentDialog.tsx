import { useState } from 'react';

import { numberCompletions, ordinalLabel } from '../../../domain/journey/completions';
import {
  partialDateFromParts,
  partsFromPartialDate,
  todayParts,
  type PartialDateParts,
} from '../../../domain/journey/dates';
import {
  MOMENT_BODY_MAX,
  MOMENT_TITLE_MAX,
  momentTextSchema,
} from '../../../domain/journey/schemas';
import {
  MOMENT_TYPES,
  type Completion,
  type Moment,
  type MomentType,
} from '../../../domain/journey/types';
import type { TrackingMode } from '../../../domain/library/types';
import { formatPartialDate } from '../../../shared/format';
import { uuidv7 } from '../../../shared/id';
import { Button } from '../../../shared/ui/Button';
import { Dialog } from '../../../shared/ui/Dialog';
import { Field, TextField } from '../../../shared/ui/Field';
import { SegmentedControl } from '../../../shared/ui/SegmentedControl';
import { Select } from '../../../shared/ui/Select';
import { Textarea } from '../../../shared/ui/Textarea';
import { MOMENT_TYPE_LABELS } from '../labels';
import { useSaveMoment, useUserClock } from '../use-journey';
import { PartialDateField } from './PartialDateField';

const TYPE_OPTIONS = MOMENT_TYPES.map((value) => ({ value, label: MOMENT_TYPE_LABELS[value] }));

interface MomentDialogProps {
  game: { userGameId: string; title: string; trackingMode: TrackingMode };
  completions: Completion[];
  open: boolean;
  onClose: () => void;
  moment?: Moment;
}

interface FormState {
  type: MomentType;
  title: string;
  body: string;
  date: PartialDateParts;
  completionId: string;
}

/**
 * Momento ou marco (ADR-015): texto, data do fato com precisão e vínculo
 * opcional a uma conclusão. Em jogos contínuos, o marco é o tipo sugerido
 * ("cheguei ao Diamante").
 */
export function MomentDialog({ game, completions, open, onClose, moment }: MomentDialogProps) {
  const { today } = useUserClock();
  const save = useSaveMoment(game.userGameId);
  const [state, setState] = useState<FormState | null>(null);
  const [errors, setErrors] = useState<{ title?: string; body?: string; date?: string }>({});
  const current: FormState = state ?? {
    type: moment?.type ?? (game.trackingMode === 'OPEN_ENDED' ? 'MILESTONE' : 'MOMENT'),
    title: moment?.title ?? '',
    body: moment?.body ?? '',
    date: moment ? partsFromPartialDate(moment.occurredOn, today) : todayParts(today),
    completionId: moment?.completionId ?? '',
  };
  const numbered = numberCompletions(completions);

  const close = () => {
    setState(null);
    setErrors({});
    onClose();
  };
  const set = (changes: Partial<FormState>) => {
    setState({ ...current, ...changes });
    setErrors({});
  };

  return (
    <Dialog
      open={open}
      onClose={close}
      title={moment ? 'Editar momento' : 'Registrar momento'}
      description={game.title}
      className="max-w-lg"
    >
      <form
        noValidate
        className="flex flex-col gap-5"
        onSubmit={(event) => {
          event.preventDefault();
          const text = momentTextSchema.safeParse({ title: current.title, body: current.body });
          const date = partialDateFromParts(current.date, today);
          if (!text.success || !date.ok) {
            const next: typeof errors = {};
            for (const issue of text.success ? [] : text.error.issues) {
              const key = issue.path[0] === 'body' ? 'body' : 'title';
              next[key] ??= issue.message;
            }
            if (!date.ok) {
              next.date = date.error;
            }
            setErrors(next);
            return;
          }
          save.mutate({
            momentId: moment?.id ?? uuidv7(),
            isNew: !moment,
            input: {
              type: current.type,
              title: text.data.title,
              body: text.data.body,
              occurredOn: date.value,
              completionId: current.completionId || null,
              visibility: moment?.visibility ?? null,
            },
          });
          close();
        }}
      >
        <SegmentedControl
          label="Tipo"
          description={
            current.type === 'MILESTONE'
              ? 'Marcos ficam em destaque na jornada: rank, nível, temporada, 100 vitórias…'
              : undefined
          }
          options={TYPE_OPTIONS}
          value={current.type}
          onChange={(type) => {
            set({ type });
          }}
        />
        <TextField
          label="Título"
          maxLength={MOMENT_TITLE_MAX}
          placeholder={current.type === 'MILESTONE' ? 'Cheguei ao Diamante' : 'O que aconteceu?'}
          value={current.title}
          error={errors.title}
          onChange={(event) => {
            set({ title: event.target.value });
          }}
        />
        <Field label="Texto (opcional)" error={errors.body}>
          {(control) => (
            <Textarea
              {...control}
              className="min-h-24"
              maxLength={MOMENT_BODY_MAX}
              value={current.body}
              onChange={(event) => {
                set({ body: event.target.value });
              }}
            />
          )}
        </Field>
        <PartialDateField
          label="Quando?"
          value={current.date}
          today={today}
          error={errors.date}
          onChange={(date) => {
            set({ date });
          }}
        />
        {numbered.length > 0 && (
          <Field label="Faz parte de uma conclusão? (opcional)">
            {(control) => (
              <Select
                {...control}
                value={current.completionId}
                onChange={(event) => {
                  set({ completionId: event.target.value });
                }}
              >
                <option value="">Não</option>
                {numbered.map((item) => (
                  <option key={item.id} value={item.id}>
                    {ordinalLabel(item)} · {formatPartialDate(item.completedOn)}
                  </option>
                ))}
              </Select>
            )}
          </Field>
        )}
        <div className="flex justify-end gap-2">
          <Button variant="ghost" onClick={close}>
            Cancelar
          </Button>
          <Button type="submit">{moment ? 'Salvar momento' : 'Registrar'}</Button>
        </div>
      </form>
    </Dialog>
  );
}
