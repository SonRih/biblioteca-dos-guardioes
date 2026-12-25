import { Link } from 'react-router';

import { cn } from '../../shared/cn';
import { changesLabel, useSyncSnapshot } from './use-sync';

/** Indicador discreto no cabeçalho: offline com pendências, sincronizando ou tudo sincronizado. */
export function ConnectionIndicator() {
  const snapshot = useSyncSnapshot();
  const unsent = snapshot.pending + snapshot.failed + snapshot.conflicts;

  let text: string;
  let tone: 'warn' | 'busy' | 'ok' | 'alert';
  if (!snapshot.online) {
    text =
      unsent > 0
        ? `Offline · ${changesLabel(unsent)} ${unsent === 1 ? 'pendente' : 'pendentes'}`
        : 'Offline';
    tone = 'warn';
  } else if (snapshot.conflicts > 0 || snapshot.failed > 0) {
    const problems = snapshot.conflicts + snapshot.failed;
    text = `${changesLabel(problems)} ${problems === 1 ? 'precisa' : 'precisam'} de você`;
    tone = 'alert';
  } else if (snapshot.syncing || snapshot.pending > 0) {
    text = 'Sincronizando…';
    tone = 'busy';
  } else {
    text = 'Tudo sincronizado';
    tone = 'ok';
  }

  return (
    <Link
      to="/configuracoes/sincronizacao"
      role="status"
      aria-live="polite"
      title={text}
      className={cn(
        'tap flex items-center gap-1.5 rounded-md px-1.5 py-1 text-xs hover:bg-surface-raised',
        tone === 'ok' && 'text-muted',
        tone === 'busy' && 'text-muted',
        (tone === 'warn' || tone === 'alert') && 'text-accent',
      )}
    >
      <span
        aria-hidden="true"
        className={cn(
          'size-2 rounded-full',
          tone === 'ok' && 'bg-emerald-500/70',
          tone === 'busy' && 'animate-pulse bg-muted',
          (tone === 'warn' || tone === 'alert') && 'bg-accent',
        )}
      />
      {/* No celular, só o que pede atenção aparece por extenso; o resto é um ponto (texto para leitores de tela). */}
      <span
        className={cn(
          'max-w-[11rem] truncate sm:max-w-none',
          // Fase 15: com o menu numa linha só, o "tudo certo" vira um ponto até telas bem largas.
          (tone === 'ok' || tone === 'busy') && 'sr-only 2xl:not-sr-only',
        )}
      >
        {text}
      </span>
    </Link>
  );
}
