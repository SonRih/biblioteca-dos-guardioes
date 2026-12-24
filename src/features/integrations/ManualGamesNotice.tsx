import { useQuery } from '@tanstack/react-query';
import { useState } from 'react';

import { cn } from '../../shared/cn';
import { Button } from '../../shared/ui/Button';
import { useDependencies } from '../core/dependencies-context';
import { ManualGamesPanel } from './IgdbLink';
import { integrationKeys } from './integration-queries';

/**
 * Aviso na Biblioteca (14.1B): "N jogos cadastrados à mão podem ter capa e dados oficiais".
 * Reaproveita o fluxo da 12.1 (`ManualGamesPanel`): o IGDB só sugere e cada vínculo é confirmado.
 */
export function ManualGamesNotice() {
  const { integrations } = useDependencies();
  const [open, setOpen] = useState(false);
  const manual = useQuery({
    queryKey: [...integrationKeys.all, 'manual-games'],
    queryFn: () => integrations.manualGames(200, 0),
  });
  const count = manual.data?.length ?? 0;
  if (count === 0) {
    return null;
  }
  return (
    <div className={cn('flex flex-col gap-3', open && 'basis-full')}>
      <p
        role="note"
        className="flex flex-wrap items-center gap-2 rounded-lg border border-border bg-surface px-3 py-2 text-sm"
      >
        <span>
          <strong>{String(count)}</strong>{' '}
          {count === 1 ? 'jogo cadastrado à mão pode' : 'jogos cadastrados à mão podem'} ter capa e
          dados oficiais.
        </span>
        {!open && (
          <Button
            size="sm"
            variant="secondary"
            onClick={() => {
              setOpen(true);
            }}
          >
            Procurar no IGDB
          </Button>
        )}
      </p>
      {open && <ManualGamesPanel autoStart />}
    </div>
  );
}
