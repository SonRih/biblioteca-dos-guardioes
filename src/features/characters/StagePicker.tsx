import { STAGES } from '../../domain/characters/catalog';
import type { CharacterLook } from '../../domain/characters/look';
import { STAGE_GOALS, stageOpen } from '../../domain/wardrobe/wardrobe';
import { cn } from '../../shared/cn';

const OPTIONS = [{ value: null, label: 'Estágio 1' }, ...STAGES];

/** Os três estágios de uma lendária (ADR-106): dá para ver todos; vestir, só os já alcançados. */
export function StagePicker({
  value,
  finished,
  onChange,
}: {
  value: CharacterLook['stage'];
  /** Jogos zerados depois de ganhar a skin. */
  finished: number;
  onChange: (value: CharacterLook['stage']) => void;
}) {
  const next = STAGES.find((stage) => !stageOpen(stage.value, finished))?.value;
  const missing = next ? STAGE_GOALS[next] - finished : 0;
  return (
    <div className="flex flex-col gap-2">
      <div
        role="group"
        aria-label="Estágio"
        className="flex rounded-lg border border-white/20 p-0.5"
      >
        {OPTIONS.map((option) => (
          <button
            key={option.label}
            type="button"
            aria-pressed={value === option.value}
            onClick={() => {
              onChange(option.value);
            }}
            className={cn(
              'h-10 min-w-0 flex-1 rounded-md px-1.5 text-sm',
              value === option.value ? 'bg-white/15 text-text' : 'hover:text-text',
              value !== option.value &&
                (stageOpen(option.value, finished) ? 'text-text/80' : 'text-muted'),
            )}
          >
            {option.label}
          </button>
        ))}
      </div>
      {next && (
        <p className="text-sm text-muted">
          {`Zere mais ${missing === 1 ? 'um jogo' : `${String(missing)} jogos`} para abrir o estágio ${next === 'dois' ? '2' : '3'}.`}
        </p>
      )}
    </div>
  );
}
