import { useSyncExternalStore } from 'react';

import { Button } from '../../shared/ui/Button';
import { useDependencies } from '../core/dependencies-context';

/** "Nova versão disponível — recarregar": a troca só acontece quando o usuário escolhe. */
export function UpdateBanner() {
  const { appUpdate } = useDependencies();
  const ready = useSyncExternalStore(
    appUpdate.subscribe,
    appUpdate.getSnapshot,
    appUpdate.getSnapshot,
  );
  if (!ready) {
    return null;
  }
  return (
    <div
      role="status"
      className="flex flex-wrap items-center justify-center gap-3 border-b border-accent/40 bg-accent/10 px-4 py-2 text-sm"
    >
      <span>Nova versão disponível.</span>
      <Button
        size="sm"
        variant="secondary"
        onClick={() => {
          appUpdate.apply();
        }}
      >
        Recarregar
      </Button>
    </div>
  );
}
