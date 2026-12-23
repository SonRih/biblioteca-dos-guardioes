import { useState } from 'react';
import { Link } from 'react-router';

import type { StatsQuery } from '../../../domain/stats/filters';
import type { CompletionPlatforms, CompletionYears } from '../../../domain/stats/types';
import { GamesListDialog, type GamesListTarget } from '../GamesListDialog';
import { formatCount, formatTime, plural } from '../format';
import { QueryBlock } from '../parts';
import { useCompletionPlatforms, useCompletionYears } from '../use-stats';

type YearCard = CompletionYears['years'][number];

function CardLines({ card }: { card: Omit<YearCard, 'year'> }) {
  return (
    <dl className="grid grid-cols-2 gap-x-3 gap-y-1 text-sm">
      <div className="col-span-2">
        <dt className="sr-only">Jogos zerados</dt>
        <dd className="text-2xl font-semibold">
          {formatCount(card.completions)}{' '}
          <span className="text-sm font-normal text-muted">
            {card.completions === 1 ? 'zerado' : 'zerados'}
          </span>
        </dd>
      </div>
      <div className="col-span-2">
        <dt className="text-muted">Tempo para zerar</dt>
        <dd>
          {card.with_duration > 0 ? formatTime(card.duration_seconds) : '—'}
          {card.with_duration > 0 && card.with_duration < card.completions && (
            <span className="text-xs text-muted">
              {' '}
              ({plural(card.with_duration, 'com tempo', 'com tempo')})
            </span>
          )}
        </dd>
      </div>
      <div>
        <dt className="text-muted">Co-op</dt>
        <dd>{formatCount(card.coop)}</dd>
      </div>
      <div>
        <dt className="text-muted">100%</dt>
        <dd>{formatCount(card.full)}</dd>
      </div>
    </dl>
  );
}

/**
 * Anos lado a lado (14.3D, doc 18 regra 33): um cartão por ano com conclusões, do mais recente ao
 * mais antigo. Dia, mês ou só o ano entram no ano; as sem data ficam num cartão à parte. A faixa é a
 * vida toda (o período da página não se aplica); os outros filtros valem. O cartão abre a
 * retrospectiva daquele ano.
 */
export function YearsStrip({ query }: { query: StatsQuery }) {
  const years = useCompletionYears(query);
  const [target, setTarget] = useState<GamesListTarget | null>(null);
  return (
    <section aria-labelledby="anos-lado-a-lado" className="flex flex-col gap-2">
      <h3 id="anos-lado-a-lado" className="font-display text-lg">
        Anos lado a lado
      </h3>
      <p className="text-sm text-muted">
        A vida toda, ano a ano, com os filtros escolhidos. Tempo para zerar é o declarado nas
        conclusões, não tempo jogado.
      </p>
      <QueryBlock query={years} label="os anos" className="h-40">
        {(data) =>
          data.years.length === 0 && !data.undated ? (
            <p className="text-sm text-muted">Nenhuma conclusão ainda.</p>
          ) : (
            <ul aria-label="Anos com conclusões" className="flex snap-x gap-3 overflow-x-auto pb-2">
              {data.years.map((card) => (
                <li key={card.year} className="w-44 shrink-0 snap-start">
                  <Link
                    to={`/estatisticas/ano/${String(card.year)}`}
                    aria-label={`${String(card.year)}: ${plural(card.completions, 'zerado', 'zerados')} — abrir a retrospectiva`}
                    className="flex h-full flex-col gap-2 rounded-xl border border-border bg-surface p-3 hover:border-accent"
                  >
                    <span className="font-display text-xl">{card.year}</span>
                    <CardLines card={card} />
                  </Link>
                </li>
              ))}
              {data.undated && (
                <li className="w-44 shrink-0 snap-start">
                  <button
                    type="button"
                    aria-label={`Sem data: ${plural(data.undated.completions, 'zerado', 'zerados')} — ver os jogos`}
                    className="flex h-full w-full flex-col gap-2 rounded-xl border border-dashed border-border-strong bg-surface p-3 text-left hover:border-accent"
                    onClick={() => {
                      setTarget({ title: 'Zerados sem data', group: 'year', key: '' });
                    }}
                  >
                    <span className="font-display text-xl">Sem data</span>
                    <CardLines card={data.undated} />
                  </button>
                </li>
              )}
            </ul>
          )
        }
      </QueryBlock>
      <GamesListDialog
        target={target}
        query={{ ...query, period: null }}
        onClose={() => {
          setTarget(null);
        }}
      />
    </section>
  );
}

const HANDHELDS = new Set(['psp', 'ps-vita', 'ds', '3ds', 'switch', 'switch-2']);

/** Ícone genérico da família (arte própria, sem logo de marca): computador, console, portátil ou outro. */
export function PlatformIcon({
  family,
  slug,
}: {
  family: string | null | undefined;
  slug?: string | null;
}) {
  const common = {
    width: 28,
    height: 28,
    viewBox: '0 0 24 24',
    fill: 'none',
    stroke: 'currentColor',
    strokeWidth: 1.6,
    strokeLinecap: 'round' as const,
    strokeLinejoin: 'round' as const,
    'aria-hidden': true,
    className: 'shrink-0 text-accent',
  };
  if (family === 'pc') {
    return (
      <svg {...common}>
        <rect x="3" y="4" width="18" height="12" rx="1.5" />
        <path d="M9 20h6M12 16v4" />
      </svg>
    );
  }
  if (slug && HANDHELDS.has(slug)) {
    return (
      <svg {...common}>
        <rect x="6" y="2.5" width="12" height="19" rx="2" />
        <rect x="8.5" y="5" width="7" height="6" rx="0.5" />
        <path d="M9 15.5h2M10 14.5v2" />
        <circle cx="14.5" cy="15.5" r="0.8" />
      </svg>
    );
  }
  if (family === 'playstation' || family === 'xbox' || family === 'nintendo') {
    return (
      <svg {...common}>
        <path d="M7 8h10a4 4 0 0 1 3.9 4.9l-.8 3.6a2.3 2.3 0 0 1-4 .9L14.5 16h-5l-1.6 1.4a2.3 2.3 0 0 1-4-.9l-.8-3.6A4 4 0 0 1 7 8Z" />
        <path d="M8 11v3M6.5 12.5h3" />
        <circle cx="15.5" cy="11.5" r="0.8" />
        <circle cx="17" cy="13.5" r="0.8" />
      </svg>
    );
  }
  return (
    <svg {...common}>
      <path d="M12 3v9" />
      <circle cx="12" cy="4" r="1.6" />
      <rect x="5" y="12" width="14" height="8" rx="2" />
      <circle cx="9" cy="16" r="0.8" />
      <circle cx="15" cy="16" r="0.8" />
    </svg>
  );
}

/**
 * Consoles (14.3D, doc 18 regra 34): um cartão por console usado nas conclusões do período, com o
 * ícone genérico da família, quantos zerados e o tempo para zerar somado. Cada número abre a lista.
 */
export function ConsoleGrid({ query }: { query: StatsQuery }) {
  const platforms = useCompletionPlatforms(query, 'specific');
  const [target, setTarget] = useState<GamesListTarget | null>(null);
  return (
    <section aria-labelledby="consoles-zerados" className="flex flex-col gap-2">
      <h3 id="consoles-zerados" className="font-display text-lg">
        Consoles
      </h3>
      <QueryBlock query={platforms} label="os consoles" className="h-32">
        {(data: CompletionPlatforms) =>
          data.length === 0 ? (
            <p className="text-sm text-muted">Nenhuma conclusão no período.</p>
          ) : (
            <ul
              aria-label="Zerados por console"
              className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4 3xl:grid-cols-6"
            >
              {data.map((item) => {
                const name = item.name ?? 'Sem plataforma';
                return (
                  <li
                    key={item.platform_id ?? 'none'}
                    className="flex items-center gap-3 rounded-xl border border-border bg-surface p-3"
                  >
                    <PlatformIcon family={item.family} slug={item.slug} />
                    <div className="min-w-0 flex-1">
                      <p className="truncate font-medium">{name}</p>
                      <button
                        type="button"
                        className="text-sm text-accent hover:underline"
                        aria-label={`${name}: ${plural(item.count, 'zerado', 'zerados')} — ver os jogos`}
                        onClick={() => {
                          setTarget({
                            title: name,
                            group: 'platform',
                            key: item.platform_id ?? '',
                          });
                        }}
                      >
                        {plural(item.count, 'zerado', 'zerados')}
                      </button>
                      <p className="text-xs text-muted">
                        {item.with_duration > 0
                          ? `${formatTime(item.duration_seconds)} para zerar`
                          : 'sem tempo para zerar'}
                      </p>
                    </div>
                  </li>
                );
              })}
            </ul>
          )
        }
      </QueryBlock>
      <GamesListDialog
        target={target}
        query={query}
        onClose={() => {
          setTarget(null);
        }}
      />
    </section>
  );
}
