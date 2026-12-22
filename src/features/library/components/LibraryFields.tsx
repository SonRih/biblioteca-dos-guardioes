import type { Visibility } from '../../../domain/account/types';
import type { PartialDateParts } from '../../../domain/journey/dates';
import {
  COMPLETION_KINDS,
  PLAY_MODES,
  type CompletionKind,
  type PlayMode,
} from '../../../domain/journey/types';
import { formatRatingOutOf, RATING_OPTIONS } from '../../../domain/library/rating';
import type { TrackingMode } from '../../../domain/library/types';
import { Field } from '../../../shared/ui/Field';
import { Input } from '../../../shared/ui/Input';
import { SegmentedControl } from '../../../shared/ui/SegmentedControl';
import { Select } from '../../../shared/ui/Select';
import { VisibilityPicker } from '../../account/components/VisibilityPicker';
import { PartialDateField } from '../../journey/components/PartialDateField';
import { COMPLETION_KIND_LABELS, PLAY_MODE_LABELS } from '../../journey/labels';
import { STATUS_LABELS, TRACKING_LABELS } from '../labels';
import { PlatformPicker } from './PlatformPicker';

/** Status que dá para escolher ao adicionar (pausar e abandonar vêm depois). */
export type InitialStatus = 'BACKLOG' | 'PLAYING' | 'COMPLETED';

/** O zeramento declarado ao adicionar como Concluído (14.6B): os mesmos dados da conclusão. */
export interface CompletionDraft {
  date: PartialDateParts;
  kind: CompletionKind;
  mode: PlayMode;
  hours: string;
  minutes: string;
  /** "" = sem nota. */
  rating: string;
  difficulty: string;
}

export interface LibraryFieldsValue {
  status: InitialStatus;
  trackingMode: TrackingMode;
  platformIds: string[];
  visibility: Visibility;
  /** Só vale com status COMPLETED. */
  completion: CompletionDraft;
}

export type CompletionDraftErrors = Partial<Record<'date' | 'duration', string>>;

interface LibraryFieldsProps {
  value: LibraryFieldsValue;
  onChange: (value: LibraryFieldsValue) => void;
  trackingHint: TrackingMode | null;
  /** Data local do usuário (YYYY-MM-DD). */
  today: string;
  completionErrors?: CompletionDraftErrors | undefined;
}

/** Sugestões de dificuldade (as mesmas do registro de conclusão). */
const DIFFICULTY_SUGGESTIONS = ['Fácil', 'Normal', 'Difícil', 'Muito difícil'] as const;
const MODE_OPTIONS = PLAY_MODES.map((mode) => ({ value: mode, label: PLAY_MODE_LABELS[mode] }));

/** Quando, como e quanto: o zeramento já completo ao adicionar o jogo como Concluído. */
function CompletionDraftFields({
  value,
  onChange,
  today,
  errors,
}: {
  value: CompletionDraft;
  onChange: (value: CompletionDraft) => void;
  today: string;
  errors?: CompletionDraftErrors | undefined;
}) {
  const set = (changes: Partial<CompletionDraft>) => {
    onChange({ ...value, ...changes });
  };
  return (
    <fieldset className="flex flex-col gap-4 rounded-md border border-border p-4">
      <legend className="px-1 text-sm font-medium">Seu zeramento</legend>
      <PartialDateField
        label="Quando você zerou?"
        value={value.date}
        today={today}
        error={errors?.date}
        onChange={(date) => {
          set({ date });
        }}
      />
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Tipo">
          {(control) => (
            <Select
              {...control}
              value={value.kind}
              onChange={(event) => {
                set({ kind: event.target.value as CompletionKind });
              }}
            >
              {COMPLETION_KINDS.map((kind) => (
                <option key={kind} value={kind}>
                  {COMPLETION_KIND_LABELS[kind]}
                </option>
              ))}
            </Select>
          )}
        </Field>
        <Field label="Nota (opcional)">
          {(control) => (
            <Select
              {...control}
              value={value.rating}
              onChange={(event) => {
                set({ rating: event.target.value });
              }}
            >
              <option value="">Sem nota</option>
              {RATING_OPTIONS.map((rating) => (
                <option key={rating} value={rating}>
                  {formatRatingOutOf(rating)}
                </option>
              ))}
            </Select>
          )}
        </Field>
      </div>
      <SegmentedControl
        label="Como jogou?"
        options={MODE_OPTIONS}
        value={value.mode}
        onChange={(mode) => {
          set({ mode });
        }}
      />
      <div className="flex flex-col gap-1.5">
        <p className="text-sm font-medium">Quanto tempo levou? (opcional)</p>
        <div className="flex gap-3">
          <label className="flex flex-col gap-1 text-xs text-muted">
            Horas
            <Input
              inputMode="numeric"
              className="w-24"
              aria-invalid={errors?.duration ? true : undefined}
              value={value.hours}
              onChange={(event) => {
                set({ hours: event.target.value });
              }}
            />
          </label>
          <label className="flex flex-col gap-1 text-xs text-muted">
            Minutos
            <Input
              inputMode="numeric"
              className="w-24"
              aria-invalid={errors?.duration ? true : undefined}
              value={value.minutes}
              onChange={(event) => {
                set({ minutes: event.target.value });
              }}
            />
          </label>
        </div>
        {errors?.duration && <p className="text-sm text-danger">{errors.duration}</p>}
      </div>
      <Field label="Dificuldade (opcional)">
        {(control) => (
          <div className="flex flex-col gap-2">
            <Input
              {...control}
              maxLength={40}
              placeholder="Normal, Hard, Lendário…"
              value={value.difficulty}
              onChange={(event) => {
                set({ difficulty: event.target.value });
              }}
            />
            <div className="flex flex-wrap gap-2">
              {DIFFICULTY_SUGGESTIONS.map((suggestion) => (
                <button
                  key={suggestion}
                  type="button"
                  aria-pressed={value.difficulty === suggestion}
                  className="rounded-md border border-border px-3 py-1 text-sm hover:bg-surface-raised aria-pressed:border-accent aria-pressed:text-accent"
                  onClick={() => {
                    set({ difficulty: suggestion });
                  }}
                >
                  {suggestion}
                </button>
              ))}
            </div>
          </div>
        )}
      </Field>
    </fieldset>
  );
}

const STATUS_OPTIONS = (['BACKLOG', 'PLAYING', 'COMPLETED'] as const).map((status) => ({
  value: status,
  label: STATUS_LABELS[status],
}));

const TRACKING_OPTIONS = (['STORY', 'OPEN_ENDED'] as const).map((mode) => ({
  value: mode,
  label: TRACKING_LABELS[mode].label,
}));

/** Como o jogo entra na biblioteca: status declarado, plataformas, modo e visibilidade. */
export function LibraryFields({
  value,
  onChange,
  trackingHint,
  today,
  completionErrors,
}: LibraryFieldsProps) {
  const set = <K extends keyof LibraryFieldsValue>(key: K, next: LibraryFieldsValue[K]) => {
    onChange({ ...value, [key]: next });
  };

  return (
    <div className="flex flex-col gap-5">
      <SegmentedControl
        label="Status"
        description="Você declara; nada muda sozinho depois."
        options={STATUS_OPTIONS}
        value={value.status}
        onChange={(status) => {
          set('status', status);
        }}
      />
      {value.status === 'COMPLETED' && (
        <CompletionDraftFields
          value={value.completion}
          today={today}
          errors={completionErrors}
          onChange={(completion) => {
            set('completion', completion);
          }}
        />
      )}
      <SegmentedControl
        label="Como você acompanha"
        description={`${TRACKING_LABELS[value.trackingMode].hint}${
          trackingHint ? ` Sugestão: ${TRACKING_LABELS[trackingHint].label}.` : ''
        }`}
        options={TRACKING_OPTIONS}
        value={value.trackingMode}
        onChange={(mode) => {
          set('trackingMode', mode);
        }}
      />
      <PlatformPicker
        label="Onde você tem ou joga"
        selected={value.platformIds}
        onChange={(ids) => {
          set('platformIds', ids);
        }}
      />
      <VisibilityPicker
        legend="Quem vê este jogo"
        description="Vale sempre a opção mais restritiva entre o jogo e a sua biblioteca."
        value={value.visibility}
        onChange={(visibility) => {
          set('visibility', visibility);
        }}
      />
    </div>
  );
}
