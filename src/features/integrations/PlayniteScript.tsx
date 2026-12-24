import { useState } from 'react';

import { Button } from '../../shared/ui/Button';
import { PLAYNITE_SCRIPT } from './playnite-script';

/** O script com "Copiar": selecionar várias linhas à mão era o passo que mais dava errado. */
export function PlayniteScript() {
  const [state, setState] = useState<'idle' | 'copied' | 'failed'>('idle');
  return (
    <div className="mt-3 flex flex-col gap-2">
      <div className="flex flex-wrap items-center gap-3">
        <Button
          size="sm"
          variant="secondary"
          onClick={() => {
            navigator.clipboard.writeText(PLAYNITE_SCRIPT).then(
              () => {
                setState('copied');
              },
              () => {
                setState('failed');
              },
            );
          }}
        >
          Copiar script
        </Button>
        <span role="status" className="text-sm text-muted">
          {state === 'copied' && 'Copiado. Agora cole no Playnite.'}
          {state === 'failed' && 'O navegador não deixou copiar. Selecione o texto abaixo.'}
        </span>
      </div>
      <pre
        tabIndex={0}
        aria-label="Script do Playnite"
        className="max-h-48 overflow-auto rounded-md bg-background p-3 text-xs"
      >
        {PLAYNITE_SCRIPT}
      </pre>
    </div>
  );
}
