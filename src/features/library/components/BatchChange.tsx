import { useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';

import type { LibraryItem } from '../../../domain/library/library';
import { HOLD_REASONS, type HoldReason, type UserGameStatus } from '../../../domain/library/types';
import { uuidv7 } from '../../../shared/id';
import { Button } from '../../../shared/ui/Button';
import { Dialog } from '../../../shared/ui/Dialog';
import { Select } from '../../../shared/ui/Select';
import { useToast } from '../../../shared/ui/toast-context';
import { useCurrentUserId } from '../../account/account-queries';
import { useDependencies } from '../../core/dependencies-context';
import { HOLD_REASON_LABELS, STATUS_LABELS } from '../labels';
import { myLibraryKey } from '../use-library';

/** "Concluído" fica de fora: pede data e nota de cada jogo, e não se declara em lote. */
const BATCH_STATUSES = ['BACKLOG', 'PLAYING', 'ON_HOLD', 'DROPPED'] as const;

type Change =
  | { kind: 'status'; status: UserGameStatus; holdReason: HoldReason | null }
  | { kind: 'favorite'; favorite: boolean };

/** Quantos pedidos andam juntos: rápido sem afogar o servidor. */
const AT_ONCE = 4;

/** Mudar status ou favorito de vários jogos (26/12). Quem já está como pedido é pulado. */
export function BatchChange({ items, onDone }: { items: LibraryItem[]; onDone: () => void }) {
  const { library } = useDependencies();
  const userId = useCurrentUserId();
  const queryClient = useQueryClient();
  const toast = useToast();
  const [open, setOpen] = useState(false);
  const [status, setStatus] = useState<UserGameStatus>('BACKLOG');
  const [reason, setReason] = useState<HoldReason>('TAKING_BREAK');
  const [done, setDone] = useState<number | null>(null);
  const busy = done !== null;

  const apply = async (change: Change) => {
    const pending = items.filter((item) =>
      change.kind === 'favorite'
        ? item.favorite !== change.favorite
        : item.status !== change.status || item.holdReason !== change.holdReason,
    );
    const queue = [...pending];
    let changed = 0;
    let failed = 0;
    setDone(0);
    const worker = async () => {
      for (let item = queue.shift(); item; item = queue.shift()) {
        try {
          await (change.kind === 'favorite'
            ? library.setFavorite(item.userGameId, change.favorite)
            : library.setStatus(item.userGameId, uuidv7(), change.status, change.holdReason));
          changed += 1;
          setDone(changed);
        } catch {
          failed += 1;
        }
      }
    };
    await Promise.all(Array.from({ length: AT_ONCE }, worker));
    await queryClient.invalidateQueries({ queryKey: myLibraryKey(userId) });
    setDone(null);
    toast.show(
      failed > 0
        ? {
            tone: 'error',
            title: `${String(changed)} mudaram e ${String(failed)} não.`,
            description: 'Tente de novo: os que já mudaram são pulados.',
          }
        : {
            tone: 'success',
            title: changed === 1 ? '1 jogo mudou.' : `${String(changed)} jogos mudaram.`,
            ...(pending.length < items.length && { description: 'O resto já estava assim.' }),
          },
    );
    if (failed === 0) {
      setOpen(false);
      onDone();
    }
  };

  return (
    <>
      <Button
        size="sm"
        disabled={items.length === 0}
        onClick={() => {
          setOpen(true);
        }}
      >
        Mudar status
      </Button>
      <Dialog
        open={open}
        title={items.length === 1 ? 'Mudar 1 jogo' : `Mudar ${String(items.length)} jogos`}
        description="Para marcar como concluído, abra cada jogo: a conclusão guarda data e nota."
        onClose={() => {
          if (!busy) setOpen(false);
        }}
      >
        <div className="flex flex-col gap-5">
          <div role="radiogroup" aria-label="Novo status" className="grid grid-cols-2 gap-2">
            {BATCH_STATUSES.map((option) => (
              <label
                key={option}
                className="flex min-h-11 items-center gap-2 rounded-lg border border-border-strong px-3 has-checked:border-accent has-checked:bg-accent/15"
              >
                <input
                  type="radio"
                  name="batch-status"
                  className="size-4 accent-accent"
                  checked={status === option}
                  onChange={() => {
                    setStatus(option);
                  }}
                />
                {STATUS_LABELS[option]}
              </label>
            ))}
          </div>
          {status === 'ON_HOLD' && (
            <label className="flex flex-col gap-1 text-sm">
              <span className="text-muted">Motivo da pausa</span>
              <Select
                value={reason}
                onChange={(event) => {
                  setReason(event.target.value as HoldReason);
                }}
              >
                {HOLD_REASONS.map((option) => (
                  <option key={option} value={option}>
                    {HOLD_REASON_LABELS[option]}
                  </option>
                ))}
              </Select>
            </label>
          )}
          <Button
            loading={busy}
            onClick={() => {
              void apply({
                kind: 'status',
                status,
                holdReason: status === 'ON_HOLD' ? reason : null,
              });
            }}
          >
            Mudar para {STATUS_LABELS[status]}
          </Button>
          <div className="flex flex-wrap items-center gap-2 border-t border-border pt-4">
            <span className="mr-auto text-sm text-muted">Favoritos</span>
            <Button
              size="sm"
              variant="secondary"
              disabled={busy}
              onClick={() => {
                void apply({ kind: 'favorite', favorite: true });
              }}
            >
              Marcar
            </Button>
            <Button
              size="sm"
              variant="ghost"
              disabled={busy}
              onClick={() => {
                void apply({ kind: 'favorite', favorite: false });
              }}
            >
              Desmarcar
            </Button>
          </div>
          {done !== null && (
            <p role="status" className="text-sm text-muted">
              {String(done)} de {String(items.length)}
            </p>
          )}
        </div>
      </Dialog>
    </>
  );
}
