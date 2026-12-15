import { useState } from 'react';

import type { LibraryItem } from '../../domain/library/library';
import { LogSessionDialog } from '../journey/components/LogSessionDialog';
import { StartSessionButton } from '../timer/components';

/**
 * Ações de sessão de um card do Início (Fase 9A): uma ação principal
 * ("Iniciar sessão", ou "Encerrar sessão" se for o jogo do cronômetro) e o
 * lançamento à mão como ação secundária discreta.
 */
export function SessionActions({ item, size }: { item: LibraryItem; size?: 'sm' }) {
  const [open, setOpen] = useState(false);
  return (
    <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
      <StartSessionButton item={item} size={size} variant="primary" />
      <button
        type="button"
        className="text-xs text-muted underline-offset-4 hover:text-text hover:underline"
        aria-label={`Registrar sessão de ${item.title}`}
        onClick={() => {
          setOpen(true);
        }}
      >
        Registrar sessão
      </button>
      <LogSessionDialog
        game={item}
        open={open}
        onClose={() => {
          setOpen(false);
        }}
      />
    </div>
  );
}
