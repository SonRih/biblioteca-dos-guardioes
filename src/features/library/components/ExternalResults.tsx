import type { ExternalCandidate, ExternalResult } from '../../../domain/catalog/types';
import { releaseYear } from '../../../domain/catalog/types';
import { Button } from '../../../shared/ui/Button';
import { CoverImage } from '../../../shared/ui/CoverImage';
import { candidateLabel, IGDB_ATTRIBUTION, KIND_LABELS } from '../labels';

/** "Dados de jogos: IGDB.com" (atribuição exigida pelos termos, ADR-041 §8). */
export function IgdbAttribution({
  prefix = 'Dados de jogos:',
  href = IGDB_ATTRIBUTION.url,
}: {
  prefix?: string;
  /** Página do jogo no IGDB, quando houver. */
  href?: string;
}) {
  return (
    <p className="text-xs text-muted">
      {prefix}{' '}
      <a
        href={href}
        target="_blank"
        rel="noopener noreferrer"
        className="underline-offset-2 hover:text-text hover:underline"
      >
        {IGDB_ATTRIBUTION.label}
      </a>
    </p>
  );
}

function platformsText(platforms: string[]): string {
  const shown = platforms.slice(0, 4).join(', ');
  return platforms.length > 4 ? `${shown} +${String(platforms.length - 4)}` : shown;
}

function CandidateRow({
  candidate,
  onChoose,
  compact = false,
  actionLabel,
}: {
  candidate: ExternalCandidate;
  onChoose: (candidate: ExternalCandidate) => void;
  compact?: boolean;
  actionLabel: string;
}) {
  const year = releaseYear(candidate.firstRelease);
  const kind = KIND_LABELS[candidate.kind];
  // Para remake, remaster e versão, dizer de qual jogo (o original não está agrupado junto).
  const of =
    candidate.parent && ['REMAKE', 'REMASTER', 'PORT'].includes(candidate.kind)
      ? ` de ${candidate.parent.title}`
      : '';
  return (
    <div className="flex items-center gap-4 py-3">
      <CoverImage
        title={candidate.title}
        url={candidate.coverUrl}
        className={compact ? 'w-10 shrink-0' : 'w-14 shrink-0'}
      />
      <div className="min-w-0 flex-1">
        <p className="font-medium">
          {candidate.title}
          {year && <span className="ml-2 text-sm font-normal text-muted">{year}</span>}
        </p>
        <div className="mt-1 flex flex-wrap items-center gap-2 text-xs text-muted">
          {kind && (
            <span className="rounded-full border border-border-strong px-2 py-0.5">
              {kind}
              {of}
            </span>
          )}
          {candidate.platforms.length > 0 && <span>{platformsText(candidate.platforms)}</span>}
        </div>
      </div>
      {candidate.userGameId ? (
        <span className="text-sm text-success">Na sua biblioteca</span>
      ) : candidate.catalogGameId ? (
        <span className="text-sm text-muted">Já no catálogo</span>
      ) : (
        <Button
          variant="secondary"
          size="sm"
          aria-label={`${actionLabel} ${candidateLabel(candidate)} do IGDB`}
          onClick={() => {
            onChoose(candidate);
          }}
        >
          {actionLabel}
        </Button>
      )}
    </div>
  );
}

/** Grupo "Do IGDB": edições, DLCs e versões ficam recolhidos sob o jogo. */
export function ExternalResults({
  results,
  onChoose,
  actionLabel = 'Adicionar',
}: {
  results: ExternalResult[];
  onChoose: (candidate: ExternalCandidate) => void;
  /** "Adicionar" na biblioteca; "Vincular" ao ligar um jogo manual. */
  actionLabel?: string;
}) {
  return (
    <ul aria-label="Do IGDB" className="flex flex-col divide-y divide-border">
      {results.map((result) => (
        <li key={result.externalId}>
          <CandidateRow candidate={result} onChoose={onChoose} actionLabel={actionLabel} />
          {result.children.length > 0 && (
            <details className="mb-3 ml-[4.5rem] text-sm">
              <summary className="cursor-pointer text-muted hover:text-text">
                Edições e extras ({result.children.length})
              </summary>
              <ul
                aria-label={`Edições e extras de ${result.title}`}
                className="flex flex-col divide-y divide-border"
              >
                {result.children.map((child) => (
                  <li key={child.externalId}>
                    <CandidateRow
                      candidate={child}
                      onChoose={onChoose}
                      compact
                      actionLabel={actionLabel}
                    />
                  </li>
                ))}
              </ul>
            </details>
          )}
        </li>
      ))}
    </ul>
  );
}
