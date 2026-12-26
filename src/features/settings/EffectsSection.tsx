import { playItem, stopMusic } from '../../shared/fx/sound';
import { setEffectsPrefs, useEffectsPrefs } from '../../shared/fx/prefs';
import { SettingsSection } from './SettingsSection';

/** Efeitos animados e som das aberturas (ADR-095). Preferência deste aparelho. */
export function EffectsSection() {
  const { motion, sound, decor } = useEffectsPrefs();
  return (
    <SettingsSection
      title="Efeitos e som"
      description="Alguns itens têm luzes que piscam e partículas, como a neve. O som toca ao abrir presentes e baús."
    >
      <div className="flex flex-col gap-3">
        <label className="flex min-h-11 items-center gap-3">
          <input
            type="checkbox"
            checked={motion}
            onChange={(event) => {
              setEffectsPrefs({ motion: event.target.checked });
            }}
            className="size-5 accent-accent"
          />
          Efeitos animados
        </label>
        <label className="flex min-h-11 items-center gap-3">
          <input
            type="checkbox"
            checked={sound}
            onChange={(event) => {
              setEffectsPrefs({ sound: event.target.checked });
              if (event.target.checked) playItem(0);
              else stopMusic();
            }}
            className="size-5 accent-accent"
          />
          Som nas aberturas
        </label>
        <label className="flex min-h-11 items-center gap-3">
          <input
            type="checkbox"
            checked={decor}
            onChange={(event) => {
              setEffectsPrefs({ decor: event.target.checked });
            }}
            className="size-5 accent-accent"
          />
          Enfeites de festa nas telas
        </label>
      </div>
      <p className="mt-2 text-xs text-muted">Vale só neste navegador.</p>
    </SettingsSection>
  );
}
