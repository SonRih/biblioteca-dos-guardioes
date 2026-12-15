import { ACTIVITY_TYPES, type ActivityType } from '../../domain/feed/types';
import { ACTIVITY_TYPE_INFO } from './describe';

/**
 * Escolha dos tipos de atividade (ADR-035): gerar atividade não é publicar; quem vê é
 * decidido pela visibilidade de cada item. Controlado: quem usa decide quando salvar.
 */
export function FeedTypesChoice({
  value,
  onChange,
}: {
  value: Record<ActivityType, boolean>;
  onChange: (next: Record<ActivityType, boolean>) => void;
}) {
  return (
    <fieldset className="flex flex-col gap-3">
      <legend className="sr-only">Tipos de atividade</legend>
      <ul className="flex flex-col gap-2">
        {ACTIVITY_TYPES.map((type) => (
          <li key={type}>
            <label className="flex items-start gap-3 rounded-lg border border-border p-3">
              <input
                type="checkbox"
                className="mt-1"
                checked={value[type]}
                onChange={(event) => {
                  onChange({ ...value, [type]: event.target.checked });
                }}
              />
              <span>
                <span className="block font-medium">{ACTIVITY_TYPE_INFO[type].label}</span>
                <span className="block text-sm text-muted">
                  {ACTIVITY_TYPE_INFO[type].description}
                </span>
              </span>
            </label>
          </li>
        ))}
      </ul>
    </fieldset>
  );
}
