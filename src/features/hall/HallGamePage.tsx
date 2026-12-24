import { useEffect } from 'react';
import { formatRatingOutOf } from '../../domain/library/rating';
import { Link, useParams } from 'react-router';

import { ordinalLabel } from '../../domain/journey/completions';
import { buildHallTimeline, type HallTimelineEntry } from '../../domain/journey/hall-of-fame';
import { formatDuration, formatPartialDate } from '../../shared/format';
import { Button } from '../../shared/ui/Button';
import { CoverImage } from '../../shared/ui/CoverImage';
import { EmptyState } from '../../shared/ui/EmptyState';
import { Skeleton } from '../../shared/ui/Skeleton';
import { usePlatforms } from '../library/library-queries';
import {
  COMPLETION_KIND_LABELS,
  MOMENT_TYPE_LABELS,
  participantLabel,
  PLAY_MODE_LABELS,
} from '../journey/labels';
import { useHallOfFame, useJourney } from '../journey/use-journey';

function TimelineItem({
  entry,
  title,
  platformName,
}: {
  entry: HallTimelineEntry;
  title: string;
  platformName: string | null;
}) {
  const { completion, captures, moments } = entry;
  const headingId = `conclusao-${completion.id}`;
  return (
    <li className="relative flex flex-col gap-3 border-l-2 border-accent/60 pb-8 pl-6 last:pb-0">
      <span
        aria-hidden="true"
        className="absolute -left-[7px] top-1.5 size-3 rounded-full bg-accent"
      />
      <article aria-labelledby={headingId} className="flex flex-col gap-3">
        <header className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
          <h2 id={headingId} className="font-display text-xl">
            {ordinalLabel(completion)}
          </h2>
          <span className="text-muted">{formatPartialDate(completion.completedOn)}</span>
        </header>
        <dl className="grid grid-cols-2 gap-x-6 gap-y-2 text-sm sm:grid-cols-4">
          <div>
            <dt className="text-muted">Tipo</dt>
            <dd>{COMPLETION_KIND_LABELS[completion.kind]}</dd>
          </div>
          <div>
            <dt className="text-muted">Modo</dt>
            <dd>{PLAY_MODE_LABELS[completion.mode]}</dd>
          </div>
          {completion.durationSeconds !== null && (
            <div>
              <dt className="text-muted">Duração</dt>
              <dd>{formatDuration(completion.durationSeconds)}</dd>
            </div>
          )}
          {completion.rating !== null && (
            <div>
              <dt className="text-muted">Nota</dt>
              <dd>{formatRatingOutOf(completion.rating)}</dd>
            </div>
          )}
          {platformName && (
            <div>
              <dt className="text-muted">Plataforma</dt>
              <dd>{platformName}</dd>
            </div>
          )}
          {completion.participants.length > 0 && (
            <div className="col-span-2">
              <dt className="text-muted">Com quem</dt>
              <dd>{completion.participants.map(participantLabel).join(', ')}</dd>
            </div>
          )}
        </dl>
        {completion.notes && <p className="whitespace-pre-line text-sm">{completion.notes}</p>}
        {moments.length > 0 && (
          <section aria-label="Momentos desta conclusão" className="flex flex-col gap-2">
            <h3 className="text-sm font-medium text-muted">Momentos</h3>
            <ul className="flex flex-col gap-2">
              {moments.map((moment) => (
                <li key={moment.id} className="rounded-lg border border-border px-3 py-2 text-sm">
                  <span className="text-xs text-accent">{MOMENT_TYPE_LABELS[moment.type]}</span>
                  {moment.title && <p className="font-medium">{moment.title}</p>}
                  {moment.body && <p className="whitespace-pre-line text-muted">{moment.body}</p>}
                </li>
              ))}
            </ul>
          </section>
        )}
        {captures.length > 0 && (
          <section aria-label="Capturas desta conclusão" className="flex flex-col gap-2">
            <h3 className="text-sm font-medium text-muted">Capturas</h3>
            <ul className="grid grid-cols-2 gap-2 sm:grid-cols-3">
              {captures.map((capture) => (
                <li key={capture.id}>
                  <figure className="flex flex-col gap-1">
                    {(capture.thumbUrl ?? capture.url) && (
                      <img
                        src={capture.thumbUrl ?? capture.url ?? ''}
                        alt={capture.caption ?? `Captura de ${title}`}
                        loading="lazy"
                        decoding="async"
                        className="aspect-video w-full rounded-lg object-cover"
                      />
                    )}
                    {capture.caption && (
                      <figcaption className="truncate text-xs text-muted">
                        {capture.caption}
                      </figcaption>
                    )}
                  </figure>
                </li>
              ))}
            </ul>
          </section>
        )}
      </article>
    </li>
  );
}

/**
 * Detalhe de um jogo nos Zerados (Fase 7C): a linha do tempo das
 * conclusões (1ª e replays), com quem, duração, nota, tipo e as capturas e
 * momentos ligados a cada uma. Só leitura; editar fica na página do jogo.
 */
export function HallGamePage() {
  const { userGameId = '' } = useParams();
  const hall = useHallOfFame();
  const journey = useJourney(userGameId);
  const platforms = usePlatforms();
  const card = hall.data?.find((item) => item.userGameId === userGameId);

  useEffect(() => {
    if (card) {
      document.title = `${card.title} — Zerados`;
    }
  }, [card]);

  if (hall.isPending || (card && journey.isPending)) {
    return (
      <div aria-busy="true" aria-label="Carregando a conquista" className="flex flex-col gap-6">
        <Skeleton className="h-10 w-64" />
        <Skeleton className="h-40" />
      </div>
    );
  }
  if (hall.isError || journey.isError) {
    return (
      <EmptyState
        title="Não foi possível carregar esta conquista"
        description="Verifique a conexão e tente de novo."
        action={
          <Button
            variant="secondary"
            onClick={() => {
              void hall.refetch();
              void journey.refetch();
            }}
          >
            Tentar de novo
          </Button>
        }
      />
    );
  }
  if (!card || !journey.data) {
    return (
      <EmptyState
        title="Este jogo não está nos Zerados"
        description="Só jogos com conclusões registradas aparecem aqui."
        action={
          <Link to="/zerados" className="text-accent hover:underline">
            Voltar aos Zerados
          </Link>
        }
      />
    );
  }

  const timeline = buildHallTimeline(journey.data);
  const platformName = (id: string | null) =>
    platforms.data?.find((platform) => platform.id === id)?.name ?? null;

  return (
    <div className="flex flex-col gap-8">
      <Link to="/zerados" className="text-sm text-accent hover:underline">
        ← Zerados
      </Link>
      <header className="flex flex-col gap-6 sm:flex-row sm:items-end">
        <CoverImage title={card.title} url={card.coverUrl} className="w-40 shrink-0" />
        <div className="flex flex-col gap-2">
          <h1 className="font-display text-3xl sm:text-4xl">{card.title}</h1>
          <p className="text-lg text-accent">
            {card.count > 1 ? `Zerado ${String(card.count)}×` : 'Zerado'}
          </p>
          <p className="text-muted">
            {card.count > 1
              ? `De ${formatPartialDate(card.first)} a ${formatPartialDate(card.last)}`
              : `Em ${formatPartialDate(card.last)}`}
            {card.totalDurationSeconds !== null &&
              ` · ${formatDuration(card.totalDurationSeconds)} nas conclusões`}
            {card.rating !== null &&
              ` · nota ${formatRatingOutOf(card.rating)}${card.ratingFromCompletions ? ' (média das conclusões)' : ''}`}
          </p>
          <Link
            to={`/biblioteca/jogo/${card.userGameId}?aba=conclusoes`}
            className="text-sm text-accent hover:underline"
          >
            Editar na página do jogo
          </Link>
        </div>
      </header>
      <ol aria-label="Linha do tempo das conclusões" className="flex flex-col">
        {timeline.map((entry) => (
          <TimelineItem
            key={entry.completion.id}
            entry={entry}
            title={card.title}
            platformName={platformName(entry.completion.platformId)}
          />
        ))}
      </ol>
    </div>
  );
}
