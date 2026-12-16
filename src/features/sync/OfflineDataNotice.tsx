import { useEffect, useState } from 'react';

import { useDependencies } from '../core/dependencies-context';
import { formatCachedAt } from './format';
import { changesLabel, useSyncSnapshot } from './use-sync';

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
    let attempts = 0;
    let timer: ReturnType<typeof setTimeout> | null = null;
    // O banco local abre um instante depois de a página subir (a sessão chega por último): tenta de novo.
    const load = () => {
      void sync.cachedAt(`stamp:${port}`).then((value) => {
        if (!alive) return;
        if (value) {
          setStamp(value);
        } else if (attempts < 8) {
          attempts += 1;
          timer = setTimeout(load, 500);
        }
      });
    };
    load();
    return () => {
      alive = false;
      if (timer) clearTimeout(timer);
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
