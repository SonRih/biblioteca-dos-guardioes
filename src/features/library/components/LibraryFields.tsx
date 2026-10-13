import type { Visibility } from '../../../domain/account/types';
import type { TrackingMode } from '../../../domain/library/types';
import { TextField } from '../../../shared/ui/Field';
import { SegmentedControl } from '../../../shared/ui/SegmentedControl';
import { VisibilityPicker } from '../../account/components/VisibilityPicker';
import { usePlatforms } from '../library-queries';
import { STATUS_LABELS, TRACKING_LABELS } from '../labels';
import { ChipGroup } from './ChipGroup';

/** Status que dá para escolher ao adicionar (pausar e abandonar vêm depois). */
export type InitialStatus = 'BACKLOG' | 'PLAYING' | 'COMPLETED';

export interface LibraryFieldsValue {
  status: InitialStatus;
  trackingMode: TrackingMode;
  platformIds: string[];
  visibility: Visibility;
  /** Ano da conclusão (só COMPLETED); vazio = "não lembro". */
  completionYear: string;
}

interface LibraryFieldsProps {
  value: LibraryFieldsValue;
  onChange: (value: LibraryFieldsValue) => void;
  trackingHint: TrackingMode | null;
  completionYearError?: string | undefined;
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
  completionYearError,
}: LibraryFieldsProps) {
  const platforms = usePlatforms();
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
        <TextField
          label="Ano em que concluiu (opcional)"
          name="completionYear"
          inputMode="numeric"
          maxLength={4}
          hint='Deixe em branco se não lembrar: a conclusão fica como "sem data".'
          value={value.completionYear}
          error={completionYearError}
          onChange={(event) => {
            set('completionYear', event.target.value);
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
      {platforms.data && (
        <ChipGroup
          label="Onde você tem ou joga"
          options={platforms.data}
          selected={value.platformIds}
          onChange={(ids) => {
            set('platformIds', ids);
          }}
        />
      )}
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
