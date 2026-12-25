import type { ReactNode } from 'react';

import type { LibraryItem } from '../../../domain/library/library';
import { completionTimes } from '../../../domain/journey/completion-time';
import { formatGameRating } from '../../../domain/library/rating';
import { formatDuration } from '../../../shared/format';
import { useJourney } from '../../journey/use-journey';
import { useGameDetail } from '../use-game';

interface Fact {
  label: string;
  value: string;
  hint?: ReactNode;
}

const shortDuration = (seconds: number) => formatDuration(seconds).replace(' min', '');

/**
 * Os números do jogo numa faixa só, alinhados, na base do cabeçalho. Tempo jogado e tempo para
 * zerar são coisas diferentes e nunca se somam (ADR-016, ADR-045, 14.2C).
 */
export function GameFacts({ item }: { item: LibraryItem }) {
  const journey = useJourney(item.userGameId);
  const detail = useGameDetail(item.userGameId);
  const forCompletion = completionTimes(journey.data?.completions ?? []);
  const source = (name: 'SESSIONS' | 'STEAM') =>
    detail.data?.playtime.find((entry) => entry.source === name)?.totalSeconds ?? 0;
  const sessions = journey.data?.sessions.length ?? 0;
  const facts: Fact[] = [
    {
      label: 'Tempo jogado',
      value: item.playtimeSeconds > 0 ? formatDuration(item.playtimeSeconds) : '—',
      hint:
        forCompletion.length > 0
          ? `Tempo real ${source('SESSIONS') > 0 ? formatDuration(source('SESSIONS')) : '0 h'} · Steam ${source('STEAM') > 0 ? formatDuration(source('STEAM')) : '—'}`
          : item.playtimeSeconds > 0
            ? sessions === 1
              ? 'em 1 sessão registrada'
              : sessions > 1
                ? `${String(sessions)} sessões registradas`
                : undefined
            : 'Sem tempo registrado',
    },
    {
      label: 'Sua nota',
      value: item.rating === null ? '—' : formatGameRating(item.rating, item.masterpiece),
      hint: item.rating === null ? 'Sem nota' : item.masterpiece ? 'obra-prima' : 'de 10',
    },
    {
      label: 'Conclusões',
      value: String(item.completionCount),
      hint:
        item.completionCount === 0
          ? 'Ainda não zerado'
          : item.completionCount === 1
            ? 'zerado 1 vez'
            : `zerado ${String(item.completionCount)} vezes`,
    },
    ...(forCompletion[0]
      ? [
          {
            label: 'Para zerar',
            value: shortDuration(forCompletion[0].seconds),
            hint:
              forCompletion.length === 1
                ? 'na 1ª vez'
                : forCompletion
                    .map((entry) => `${shortDuration(entry.seconds)} (${String(entry.ordinal)}ª)`)
                    .join(' · '),
          },
        ]
      : []),
    ...(item.progressPercent === null
      ? []
      : [
          {
            label: 'Progresso',
            value: `${String(item.progressPercent)}%`,
            hint: (
              <span
                aria-hidden="true"
                className="mt-1.5 block h-1.5 overflow-hidden rounded-full bg-white/15"
              >
                <span
                  className="block h-full rounded-full bg-gradient-to-r from-accent to-gold"
                  style={{ width: `${String(item.progressPercent)}%` }}
                />
              </span>
            ),
          },
        ]),
  ];
  return (
    <dl
      aria-label="Números do jogo"
      className="relative grid grid-cols-2 gap-x-6 gap-y-4 border-t border-white/12 bg-black/45 px-5 py-4 backdrop-blur-md sm:flex sm:px-8"
    >
      {facts.map((fact) => (
        <div key={fact.label} className="min-w-0 sm:flex-1">
          <dt className="text-sm text-text/75">{fact.label}</dt>
          <dd className="font-display text-2xl leading-tight sm:text-3xl">{fact.value}</dd>
          {fact.hint !== undefined && <dd className="text-sm text-text/75">{fact.hint}</dd>}
        </div>
      ))}
    </dl>
  );
}
