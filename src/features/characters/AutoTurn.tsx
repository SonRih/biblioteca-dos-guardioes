import { lazy, Suspense, useEffect, useRef, useState, type ReactNode } from 'react';

import type { CharacterLook } from '../../domain/characters/look';
import { useLiveEffects } from '../../shared/fx/prefs';

const Missing = () => <span />;
/** Mesmo arquivo do guarda-roupa (ADR-104): só chega quando o herói aparece na tela. */
const Turntable = lazy(() => import('./Turntable').catch(() => ({ default: Missing })));

const savingData = () =>
  (navigator as { connection?: { saveData?: boolean } }).connection?.saveData === true;

/**
 * O personagem em 3D girando devagar (ADR-114). Com movimento reduzido, efeitos desligados ou economia
 * de dados, fica o desenho (`children`), que também aparece enquanto o 3D chega ou se ele falhar.
 */
export function AutoTurn({ look, children }: { look: CharacterLook; children: ReactNode }) {
  const live = useLiveEffects();
  const place = useRef<HTMLDivElement>(null);
  const [near, setNear] = useState(false);
  const wanted = live && !savingData();
  useEffect(() => {
    const element = place.current;
    if (!wanted || near || !element || typeof IntersectionObserver === 'undefined') {
      return undefined;
    }
    const watcher = new IntersectionObserver(([entry]) => {
      if (entry?.isIntersecting) setNear(true);
    });
    watcher.observe(element);
    return () => {
      watcher.disconnect();
    };
  }, [wanted, near]);
  return (
    <div ref={place} className="relative size-full">
      {wanted && near ? (
        <Suspense fallback={children}>
          <Turntable look={look} auto className="size-full" />
        </Suspense>
      ) : (
        children
      )}
    </div>
  );
}
