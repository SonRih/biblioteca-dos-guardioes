import { useId, useState } from 'react';

import {
  averageNote,
  consolidatedRating,
  formatRating,
  formatRatingOutOf,
  nearestHalfPoint,
  RATING_OPTIONS,
  MASTERPIECE_OPTION,
} from '../../../domain/library/rating';
import type { GameDetail, StatusEvent } from '../../../domain/game/types';
import type { LibraryItem } from '../../../domain/library/library';
import { TRACKING_MODES } from '../../../domain/library/types';
import { formatInstantDate, formatLocalDate } from '../../../shared/format';
import { Button } from '../../../shared/ui/Button';
import { Input } from '../../../shared/ui/Input';
import { SegmentedControl } from '../../../shared/ui/SegmentedControl';
import { Select } from '../../../shared/ui/Select';
import { Textarea } from '../../../shared/ui/Textarea';
import { VisibilityPicker } from '../../account/components/VisibilityPicker';
import { PlatformPicker } from '../../library/components/PlatformPicker';
import { IgdbAttribution } from '../../library/components/ExternalResults';
import { HOLD_REASON_LABELS, STATUS_LABELS, TRACKING_LABELS } from '../../library/labels';
import { useSaveNote, useTogglePlatform, useUpdateGame } from '../use-game';

const REVIEW_MAX = 5000;
const NOTE_MAX = 10000;

function eventDate(event: StatusEvent): string {
  if (event.localDate && event.datePrecision !== 'UNKNOWN') {
    return formatLocalDate(event.localDate, 'long');
  }
  return formatInstantDate(event.occurredAt);
}

/** Histórico de status (eventos imutáveis, ADR-012): o mais recente primeiro. */
export function StatusHistory({ history }: { history: StatusEvent[] }) {
  const headingId = useId();
  return (
    <section aria-labelledby={headingId} className="flex flex-col gap-3">
      <h2 id={headingId} className="font-display text-xl">
        Histórico de status
      </h2>
      <ol className="flex flex-col gap-3 border-l border-border pl-4">
        {history.map((event) => (
          <li key={event.id} className="relative">
            <span
              aria-hidden="true"
              className="absolute -left-[21px] top-1.5 size-2.5 rounded-full bg-accent/80"
            />
            <p className="text-sm text-muted">{eventDate(event)}</p>
            <p>
              {event.fromStatus
                ? `${STATUS_LABELS[event.fromStatus]} → ${STATUS_LABELS[event.toStatus]}`
                : `Entrou como ${STATUS_LABELS[event.toStatus]}`}
              {event.holdReason && ` · ${HOLD_REASON_LABELS[event.holdReason]}`}
            </p>
            {event.note && <p className="text-sm text-muted">{event.note}</p>}
          </li>
        ))}
      </ol>
    </section>
  );
}

/**
 * Progresso declarado (0–100 %), opcional e discreto: só para o usuário
 * acompanhar. Nunca muda nem sugere status (doc 06 §1).
 */
function ProgressField({ item }: { item: LibraryItem }) {
  const id = useId();
  const update = useUpdateGame(item.userGameId);
  const saved = item.progressPercent === null ? '' : String(item.progressPercent);
  const [value, setValue] = useState<string | null>(null);
  const [error, setError] = useState<string>();
  const current = value ?? saved;

  return (
    <form
      noValidate
      className="flex flex-col gap-1 text-sm"
      onSubmit={(event) => {
        event.preventDefault();
        const text = current.trim();
        if (text !== '' && (!/^\d{1,3}$/.test(text) || Number(text) > 100)) {
          setError('Use um número de 0 a 100, ou deixe em branco.');
          return;
        }
        update.mutate(
          {
            changes: { progressPercent: text === '' ? null : Number(text) },
            message: text === '' ? 'Progresso removido.' : `Progresso ${text}% salvo.`,
          },
          {
            onSuccess: () => {
              setValue(null);
            },
          },
        );
      }}
    >
      <label htmlFor={id} className="font-medium">
        Progresso (opcional)
      </label>
      <div className="flex items-center gap-2">
        <Input
          id={id}
          inputMode="numeric"
          maxLength={3}
          className="w-20"
          value={current}
          aria-invalid={error ? true : undefined}
          aria-describedby={`${id}-hint${error ? ` ${id}-error` : ''}`}
          onChange={(event) => {
            setValue(event.target.value);
            setError(undefined);
          }}
        />
        <span aria-hidden="true">%</span>
        <Button type="submit" size="sm" variant="secondary" disabled={current === saved}>
          Salvar progresso
        </Button>
      </div>
      <p id={`${id}-hint`} className="text-xs text-muted">
        Só para você acompanhar. Não muda o status do jogo.
      </p>
      {error && (
        <p id={`${id}-error`} className="text-danger">
          {error}
        </p>
      )}
    </form>
  );
}

/**
 * Nota consolidada (14.2B): sem nota do jogo, mostra a média das conclusões com o atalho "Usar como
 * minha nota". Com nota do jogo (a da única conclusão entra sozinha, ADR-083), a média fica pequena ao
 * lado e, com 2 ou mais conclusões, vira opção.
 */
function ConsolidatedNote({ item, onUse }: { item: LibraryItem; onUse: (value: number) => void }) {
  const rating = consolidatedRating(
    item.rating,
    item.completionRatingAvg,
    item.completionRatingCount,
  );
  if (rating?.average == null) {
    return null;
  }
  if (rating.source === 'GAME') {
    const average = nearestHalfPoint(rating.average);
    // Zerou mais de uma vez (ADR-083): a nota do jogo fica e a média vira opção.
    const offer = rating.count >= 2 && average !== item.rating;
    return (
      <div className="flex flex-col gap-2">
        <p className="text-xs text-muted">
          Média das notas das conclusões: {formatRating(rating.average)} ({rating.count}).
        </p>
        {offer && (
          <div>
            <Button
              size="sm"
              variant="secondary"
              onClick={() => {
                onUse(average);
              }}
            >
              Usar a média ({formatRating(average)}) como minha nota
            </Button>
          </div>
        )}
      </div>
    );
  }
  const suggested = nearestHalfPoint(rating.value);
  return (
    <div className="flex flex-col gap-2 text-sm" aria-label="Nota derivada das conclusões">
      <p>
        <span className="font-display text-2xl">{formatRating(rating.value)}</span>{' '}
        <span className="text-muted">· {averageNote(rating.count)}</span>
      </p>
      <p className="text-xs text-muted">
        Você ainda não deu uma nota a este jogo; esta é a média das conclusões.
      </p>
      <div>
        <Button
          size="sm"
          variant="secondary"
          onClick={() => {
            onUse(suggested);
          }}
        >
          Usar {formatRating(suggested)} como minha nota
        </Button>
      </div>
    </div>
  );
}

/** Avaliação 1–10 (meio ponto) e review (texto puro). */
export function RatingReview({ item, detail }: { item: LibraryItem; detail: GameDetail }) {
  const headingId = useId();
  const update = useUpdateGame(item.userGameId);
  const [review, setReview] = useState<string | null>(null);
  const current = review ?? detail.review ?? '';
  const dirty = review !== null && review !== (detail.review ?? '');

  return (
    <section aria-labelledby={headingId} className="flex flex-col gap-4">
      <h2 id={headingId} className="font-display text-xl">
        Sua avaliação
      </h2>
      <label className="flex max-w-48 flex-col gap-1 text-sm">
        <span className="font-medium">Nota</span>
        <Select
          value={
            item.rating === null
              ? ''
              : item.masterpiece && item.rating === 10
                ? MASTERPIECE_OPTION
                : String(item.rating)
          }
          onChange={(event) => {
            const value = event.target.value;
            // 10+ (ADR-085): nota 10 com o selo; qualquer outra escolha tira o selo.
            const masterpiece = value === MASTERPIECE_OPTION;
            const rating = value === '' ? null : masterpiece ? 10 : Number(value);
            update.mutate({
              changes: { rating, masterpiece },
              message:
                rating === null
                  ? 'Nota removida.'
                  : masterpiece
                    ? 'Nota 10+ salva. Este é um jogo especial.'
                    : `Nota ${formatRatingOutOf(rating)} salva.`,
            });
          }}
        >
          <option value="">Sem nota</option>
          {RATING_OPTIONS.map((value) => (
            <option key={value} value={value}>
              {formatRatingOutOf(value)}
            </option>
          ))}
          <option value={MASTERPIECE_OPTION}>10+ · obra-prima</option>
        </Select>
      </label>
      <ConsolidatedNote
        item={item}
        onUse={(value) => {
          update.mutate({
            changes: { rating: value },
            message: `Nota ${formatRatingOutOf(value)} salva.`,
          });
        }}
      />
      <ProgressField item={item} />
      <form
        className="flex flex-col gap-2"
        onSubmit={(event) => {
          event.preventDefault();
          const text = current.trim();
          update.mutate(
            { changes: { review: text === '' ? null : text }, message: 'Review salva.' },
            {
              onSuccess: () => {
                setReview(null);
              },
            },
          );
        }}
      >
        <label htmlFor={`${headingId}-review`} className="text-sm font-medium">
          Review
        </label>
        <p className="text-xs text-muted">Visível para quem pode ver este jogo.</p>
        <Textarea
          id={`${headingId}-review`}
          maxLength={REVIEW_MAX}
          value={current}
          placeholder="O que ficou deste jogo para você?"
          onChange={(event) => {
            setReview(event.target.value);
          }}
        />
        <div className="flex justify-end">
          <Button type="submit" size="sm" disabled={!dirty} loading={update.isPending}>
            Salvar review
          </Button>
        </div>
      </form>
    </section>
  );
}

/** Notas privadas (ADR-018): tabela própria, nunca exposta a mais ninguém. */
export function PrivateNotes({ detail }: { detail: GameDetail }) {
  const headingId = useId();
  const save = useSaveNote(detail.userGameId, detail.note);
  const [body, setBody] = useState<string | null>(null);
  const current = body ?? detail.note?.body ?? '';
  const dirty = body !== null && body !== (detail.note?.body ?? '');

  return (
    <section
      aria-labelledby={headingId}
      className="flex flex-col gap-3 rounded-xl border border-dashed border-border-strong bg-surface p-4"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 id={headingId} className="font-display text-xl">
          Notas privadas
        </h2>
        <span className="rounded-full border border-border-strong px-2 py-0.5 text-xs text-muted">
          <span aria-hidden="true">🔒 </span>Só você vê
        </span>
      </div>
      <p className="text-xs text-muted">
        Ninguém mais lê estas notas, nem amigos, nem o perfil público, independente da visibilidade
        do jogo.
      </p>
      <form
        className="flex flex-col gap-2"
        onSubmit={(event) => {
          event.preventDefault();
          save.mutate(current, {
            onSuccess: () => {
              setBody(null);
            },
          });
        }}
      >
        <label htmlFor={`${headingId}-body`} className="sr-only">
          Texto das notas privadas
        </label>
        <Textarea
          id={`${headingId}-body`}
          maxLength={NOTE_MAX}
          value={current}
          placeholder="Onde parou, com quem combinou de jogar, o código do save…"
          onChange={(event) => {
            setBody(event.target.value);
          }}
        />
        <div className="flex justify-end">
          <Button type="submit" size="sm" disabled={!dirty} loading={save.isPending}>
            Guardar nota
          </Button>
        </div>
      </form>
    </section>
  );
}

const TRACKING_OPTIONS = TRACKING_MODES.map((mode) => ({
  value: mode,
  label: TRACKING_LABELS[mode].label,
}));

/** Modo, plataformas e visibilidade. */
export function GameDetails({ item, detail }: { item: LibraryItem; detail: GameDetail }) {
  const headingId = useId();
  const update = useUpdateGame(item.userGameId);
  const togglePlatform = useTogglePlatform(item.userGameId, detail.platforms);
  const selected = detail.platforms.map((link) => link.platformId);

  return (
    <section aria-labelledby={headingId} className="flex flex-col gap-5">
      <h2 id={headingId} className="font-display text-xl">
        Detalhes
      </h2>
      <SegmentedControl
        label="Modo"
        description={TRACKING_LABELS[item.trackingMode].hint}
        options={TRACKING_OPTIONS}
        value={item.trackingMode}
        onChange={(trackingMode) => {
          update.mutate({ changes: { trackingMode }, message: 'Modo atualizado.' });
        }}
      />
      <PlatformPicker
        label="Onde você tem"
        selected={selected}
        onChange={(next) => {
          const changed =
            next.find((id) => !selected.includes(id)) ?? selected.find((id) => !next.includes(id));
          if (changed && !togglePlatform.isPending) {
            togglePlatform.mutate(changed);
          }
        }}
      />
      <VisibilityPicker
        legend="Quem vê este jogo"
        description="Vale sempre a opção mais restritiva entre o jogo e a sua biblioteca."
        value={item.visibility}
        onChange={(visibility) => {
          update.mutate({ changes: { visibility }, message: 'Visibilidade atualizada.' });
        }}
      />
      {detail.externalLinks.map((link) => (
        <IgdbAttribution key={link.source} prefix="Dados do jogo:" href={link.url ?? undefined} />
      ))}
    </section>
  );
}
