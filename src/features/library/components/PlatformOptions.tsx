import {
  familyUnknownLabel,
  groupPlatforms,
  otherPlatform,
} from '../../../domain/library/platforms';
import type { Platform } from '../../../domain/library/types';

/**
 * `<option>`s agrupadas (PC, PlayStation, Xbox, Nintendo, as do usuário) para os `<select>` de
 * plataforma única (Fase 13B). A família sozinha aparece como "PlayStation (não sei qual)".
 */
export function PlatformOptions({
  platforms,
  scope = 'choose',
}: {
  platforms: readonly Platform[];
  /** `filter`: a família vale por todos os consoles dela ("PlayStation (todas)"). */
  scope?: 'choose' | 'filter';
}) {
  const other = otherPlatform(platforms);
  return (
    <>
      {groupPlatforms(platforms).map((group) => (
        <optgroup key={group.key} label={group.label}>
          {group.family && (
            <option value={group.family.id}>
              {scope === 'filter'
                ? `${group.family.name} (todas)`
                : familyUnknownLabel(group.family)}
            </option>
          )}
          {group.options.map((platform) => (
            <option key={platform.id} value={platform.id}>
              {platform.name}
            </option>
          ))}
        </optgroup>
      ))}
      {other && <option value={other.id}>{other.name}</option>}
    </>
  );
}
