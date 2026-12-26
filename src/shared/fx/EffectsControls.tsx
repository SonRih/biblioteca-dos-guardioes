import type { ReactNode } from 'react';

import { cn } from '../cn';
import { setEffectsPrefs, useEffectsPrefs } from './prefs';

function Toggle({
  label,
  on,
  icon,
  onToggle,
}: {
  label: string;
  on: boolean;
  icon: ReactNode;
  onToggle: () => void;
}) {
  return (
    <button
      type="button"
      aria-pressed={on}
      onClick={onToggle}
      className={cn(
        'inline-flex h-11 items-center gap-2 rounded-full border px-4 text-sm font-medium backdrop-blur-sm transition-colors',
        on
          ? 'border-gold bg-gold/90 text-[#1a1204]'
          : 'border-white/40 bg-black/45 text-white hover:border-white/80',
      )}
    >
      <svg
        viewBox="0 0 24 24"
        aria-hidden="true"
        className="size-5 fill-none stroke-current stroke-2 [stroke-linecap:round] [stroke-linejoin:round]"
      >
        {icon}
      </svg>
      {label}
    </button>
  );
}

/** Liga e desliga, na própria tela, o som e os efeitos animados (ADR-095). */
export function EffectsControls({ onSound }: { onSound?: (on: boolean) => void }) {
  const { motion, sound } = useEffectsPrefs();
  return (
    <div className="flex gap-2">
      <Toggle
        label="Som"
        on={sound}
        onToggle={() => {
          setEffectsPrefs({ sound: !sound });
          onSound?.(!sound);
        }}
        icon={
          <>
            <path d="M4 9.5v5h3.5L12 18.5v-13L7.5 9.5z" />
            {sound ? (
              <path d="M15.5 9a4.2 4.2 0 0 1 0 6M18.2 6.5a7.8 7.8 0 0 1 0 11" />
            ) : (
              <path d="m16 9.5 5 5m0-5-5 5" />
            )}
          </>
        }
      />
      <Toggle
        label="Efeitos"
        on={motion}
        onToggle={() => {
          setEffectsPrefs({ motion: !motion });
        }}
        icon={
          <path d="M11 4c.7 4.6 2.4 6.3 7 7-4.6.7-6.3 2.4-7 7-.7-4.6-2.4-6.3-7-7 4.6-.7 6.3-2.4 7-7zM18.5 15.5v5M16 18h5" />
        }
      />
    </div>
  );
}
