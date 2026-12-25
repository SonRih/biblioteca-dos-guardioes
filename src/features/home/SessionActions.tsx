import { useState } from 'react';

import type { LibraryItem } from '../../domain/library/library';
import { LogSessionDialog } from '../journey/components/LogSessionDialog';
import { StartSessionButton } from '../timer/components';
import { useActiveSession } from '../timer/use-timer';

/**
 * Ações de sessão de um card do Início (Fase 9A): uma ação principal
 * ("Iniciar sessão", ou "Encerrar sessão" se for o jogo do cronômetro) e o
 * lançamento à mão como ação secundária discreta.
 */
export function SessionActions({
  item,
  size,
  placement,
}: {
  item: LibraryItem;
  size?: 'sm';
  /** Onde o card está: com a sessão deste jogo ativa, o Início mostra os controles num lugar só. */
  placement: 'mission' | 'strip';
}) {
  const [open, setOpen] = useState(false);
  const active = useActiveSession();
  if (active.data?.userGameId === item.userGameId) {
    // Pausar/Encerrar vivem no cartão "Sessão atual" (e no widget): aqui só a indicação (11.1A).
    return placement === 'mission' ? (
      <p className="text-sm text-accent">Sessão em andamento acima</p>
    ) : (
      <span className="w-fit rounded-full border border-accent/50 px-2 py-0.5 text-xs text-accent">
        Em sessão
      </span>
    );
  }
  return (
    <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
      <StartSessionButton item={item} size={size} variant="primary" />
      <button
        type="button"
        className="tap text-xs text-muted underline-offset-4 hover:text-text hover:underline"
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
