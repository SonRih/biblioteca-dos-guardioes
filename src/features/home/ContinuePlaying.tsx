import { Link } from 'react-router';

import { backlogSuggestions, homeStrip, mainMission } from '../../domain/library/library';
import { formatDuration, formatLocalDate } from '../../shared/format';
import { CoverImage } from '../../shared/ui/CoverImage';
import { Skeleton } from '../../shared/ui/Skeleton';
import { useMyLibrary } from '../library/use-library';
import { SessionActions } from './SessionActions';

/**
 * "Continuar jogando" (Fase 8.5B, unificado na 9A), no estilo crônica do
 * Início: os demais em andamento, sem o jogo principal. Vazio e sem jogo
 * principal, sugere escolher o próximo do backlog.
 */
export function ContinuePlaying() {
  const library = useMyLibrary();
  if (library.isPending) {
    return <Skeleton className="h-56 w-full" />;
  }
  if (library.isError) {
    return null;
  }
  const playing = homeStrip(library.data);
  if (playing.length === 0 && mainMission(library.data)) {
    return null;
  }
  const suggestions = backlogSuggestions(library.data);

  return (
    <section aria-labelledby="titulo-continuar" className="flex flex-col gap-4">
      <h2 id="titulo-continuar" className="font-display text-xl">
        Continuar jogando
      </h2>
      {playing.length > 0 ? (
        <ul className="grid grid-cols-2 gap-4 sm:grid-cols-3 xl:grid-cols-4 2xl:grid-cols-5 3xl:grid-cols-6">
          {playing.map((item) => (
            <li key={item.userGameId} className="flex min-w-0 flex-col gap-2">
              <Link to={`/biblioteca/jogo/${item.userGameId}`} tabIndex={-1} aria-hidden="true">
                <CoverImage title={item.title} url={item.coverUrl} />
              </Link>
              {/* Progresso só quando o dono declarou (0–100); nunca inferido (doc 06). */}
              {item.progressPercent !== null && (
                <div
                  role="progressbar"
                  aria-label={`Progresso de ${item.title}`}
                  aria-valuenow={item.progressPercent}
                  aria-valuemin={0}
                  aria-valuemax={100}
                  className="h-1 overflow-hidden rounded-full bg-border"
                >
                  <div
                    className="h-full rounded-full bg-accent"
                    style={{ width: `${String(item.progressPercent)}%` }}
                  />
                </div>
              )}
              <p className="truncate font-medium" title={item.title}>
                <Link to={`/biblioteca/jogo/${item.userGameId}`} className="hover:text-accent">
                  {item.title}
                </Link>
              </p>
              <p className="text-xs text-muted">
                {item.lastSessionOn
                  ? `Última sessão: ${formatLocalDate(item.lastSessionOn)}`
                  : 'Ainda sem sessão'}
                {item.playtimeSeconds > 0 && ` · ${formatDuration(item.playtimeSeconds)}`}
              </p>
              <SessionActions item={item} size="sm" placement="strip" />
            </li>
          ))}
        </ul>
      ) : (
        <div className="flex flex-col gap-3 rounded-xl border border-dashed border-border px-5 py-6">
          <p className="font-display text-lg">Nenhum jogo em andamento agora.</p>
          {suggestions.length > 0 ? (
            <>
              <p className="text-sm text-muted">
                Que tal escolher o próximo? Estes esperam no seu backlog há mais tempo.
              </p>
              <ul className="flex gap-3">
                {suggestions.map((item) => (
                  <li key={item.userGameId} className="w-24">
                    <Link
                      to={`/biblioteca/jogo/${item.userGameId}`}
                      aria-label={`Abrir ${item.title}`}
                      className="flex flex-col gap-1 text-xs hover:text-accent"
                    >
                      <CoverImage title={item.title} url={item.coverUrl} />
                      <span className="truncate">{item.title}</span>
                    </Link>
                  </li>
                ))}
              </ul>
              <Link to="/biblioteca?status=BACKLOG" className="text-sm text-accent hover:underline">
                Ver todo o backlog
              </Link>
            </>
          ) : (
            <Link to="/biblioteca/adicionar" className="text-sm text-accent hover:underline">
              Adicionar um jogo
            </Link>
          )}
        </div>
      )}
    </section>
  );
}
