import { useEffect, useState } from 'react';

import { useDependencies } from '../core/dependencies-context';
import { changesLabel, useSyncSnapshot } from './use-sync';

/** "15/12, 21h" (no fuso do aparelho). */
function formatCachedAt(iso: string): string {
  const date = new Date(iso);
  const pad = (value: number) => String(value).padStart(2, '0');
  return `${pad(date.getDate())}/${pad(date.getMonth() + 1)}, ${String(date.getHours())}h`;
}

/**
 * Aviso das telas que só leem (XP, medalhas, estatísticas — ADR-058): sem conexão, mostram
 * o último resultado com a data; com mudanças ainda não enviadas, avisam que elas só contam
 * depois de enviadas (o servidor é quem calcula).
 */
export function OfflineDataNotice({ port }: { port: 'stats' | 'progress' }) {
  const { sync } = useDependencies();
  const snapshot = useSyncSnapshot();
  const [stamp, setStamp] = useState<string | null>(null);
  const { online } = snapshot;

  useEffect(() => {
    if (online) return;
    let alive = true;
    void sync.cachedAt(`stamp:${port}`).then((value) => {
      if (alive) setStamp(value);
    });
    return () => {
      alive = false;
    };
  }, [sync, port, online]);

  const unsent = snapshot.pending + snapshot.failed + snapshot.conflicts;
  if (online && unsent === 0) return null;
  return (
    <div
      role="status"
      className="rounded-lg border border-border bg-surface px-4 py-3 text-sm text-muted"
    >
      {!online && (
        <p>
          Sem conexão — {stamp ? `dados de ${formatCachedAt(stamp)}` : 'último resultado guardado'}.
        </p>
      )}
      {unsent > 0 && (
        <p>
          Pendente: {changesLabel(unsent)} ainda{' '}
          {unsent === 1 ? 'não foi enviada' : 'não foram enviadas'}. O XP, as medalhas e as
          estatísticas só contam depois do envio.
        </p>
      )}
    </div>
  );
}
