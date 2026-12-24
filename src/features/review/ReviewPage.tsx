import { useState } from 'react';
import { Link, useSearchParams } from 'react-router';

import { PLAY_MODES } from '../../domain/journey/types';
import { TRACKING_MODES, USER_GAME_STATUSES } from '../../domain/library/types';
import { VISIBILITIES } from '../../domain/account/types';
import {
  REVIEW_BATCH_LIMIT,
  REVIEW_FILTERS,
  REVIEW_FILTER_LABELS,
  type ReviewChanges,
  type ReviewFilter,
  type ReviewItem,
  type ReviewList,
} from '../../domain/review/types';
import { RATING_OPTIONS, formatRating } from '../../domain/library/rating';
import { formatDuration } from '../../shared/format';
import { Button } from '../../shared/ui/Button';
import { Dialog } from '../../shared/ui/Dialog';
import { EmptyState } from '../../shared/ui/EmptyState';
import { FormError } from '../../shared/ui/FormError';
import { Input } from '../../shared/ui/Input';
import { Select } from '../../shared/ui/Select';
import { useToast } from '../../shared/ui/toast-context';
import { VISIBILITY_LABELS } from '../account/visibility-labels';
import { PLAY_MODE_LABELS } from '../journey/labels';
import { STATUS_LABELS, TRACKING_LABELS } from '../library/labels';
import { usePlatforms } from '../library/library-queries';
import { QueryBlock } from '../stats/parts';
import { reviewErrorMessage, useReviewActions, useReviewList } from './use-review';

/** Sugestões de correção: só valem quando o dono confirma (nada é aplicado sozinho). */
interface Suggestion {
  filter: ReviewFilter;
  count: (list: ReviewList) => number;
  question: (count: number) => string;
  action: string;
  changes: ReviewChanges;
}

const SUGGESTIONS: Suggestion[] = [
  {
    filter: 'solo_with_companions',
    count: (list) => list.counts.solo_with_companions,
    question: (count) =>
      `${String(count)} ${count === 1 ? 'jogo tem' : 'jogos têm'} companheiros, mas ${count === 1 ? 'está' : 'estão'} como solo — mudar para co-op online?`,
    action: 'Mudar para co-op online',
    changes: { mode: 'COOP_ONLINE' },
  },
  {
    filter: 'backlog_with_completion',
    count: (list) => list.counts.backlog_with_completion,
    question: (count) =>
      `${String(count)} ${count === 1 ? 'jogo tem' : 'jogos têm'} conclusão, mas ${count === 1 ? 'está' : 'estão'} Na fila — marcar Concluído?`,
    action: 'Marcar Concluído',
    changes: { status: 'COMPLETED' },
  },
];

function parseFilter(value: string | null): ReviewFilter {
  return REVIEW_FILTERS.find((filter) => filter === value) ?? 'all';
}

/** "Concluído" só combina com conclusões; "Pausado" precisa de motivo e fica no jogo. */
const BATCH_STATUSES = USER_GAME_STATUSES.filter(
  (status): status is Exclude<(typeof USER_GAME_STATUSES)[number], 'ON_HOLD'> =>
    status !== 'ON_HOLD',
);

interface EditState {
  status: string;
  mode: string;
  rating: string;
  platform: string;
  visibility: string;
  tracking: string;
  hours: string;
  companions: string;
}

const EMPTY_EDIT: EditState = {
  status: '',
  mode: '',
  rating: '',
  platform: '',
  visibility: '',
  tracking: '',
  hours: '',
  companions: '',
};

/** Só o que foi escolhido vira mudança; "" é "não mudar". `null` quando algo está inválido. */
function toChanges(edit: EditState): ReviewChanges | null {
  const changes: ReviewChanges = {};
  const status = BATCH_STATUSES.find((value) => value === edit.status);
  if (status) changes.status = status;
  const mode = PLAY_MODES.find((value) => value === edit.mode);
  if (mode) changes.mode = mode;
  const visibility = VISIBILITIES.find((value) => value === edit.visibility);
  if (visibility) changes.visibility = visibility;
  const tracking = TRACKING_MODES.find((value) => value === edit.tracking);
  if (tracking) changes.trackingMode = tracking;
  if (edit.rating === 'none') changes.rating = null;
  else if (edit.rating !== '') changes.rating = Number(edit.rating);
  if (edit.platform === 'none') changes.platformId = null;
  else if (edit.platform !== '') changes.platformId = edit.platform;
  if (edit.hours.trim() !== '') {
    const hours = Number(edit.hours.replace(',', '.'));
    if (!Number.isFinite(hours) || hours < 1 / 60) {
      return null;
    }
    changes.durationSeconds = Math.round(hours * 3600);
  }
  const names = edit.companions
    .split(',')
    .map((name) => name.trim())
    .filter(Boolean);
  if (names.length > 0) changes.companions = names;
  return changes;
}

function ReviewRow({
  item,
  checked,
  onToggle,
}: {
  item: ReviewItem;
  checked: boolean;
  onToggle: () => void;
}) {
  const rating = item.rating ?? item.completionRatingAvg;
  return (
    <tr className="border-t border-border align-top">
      <td className="p-2">
        <input
          type="checkbox"
          className="size-4 accent-accent"
          checked={checked}
          onChange={onToggle}
          aria-label={`Selecionar ${item.title}`}
        />
      </td>
      <th scope="row" className="p-2 text-left font-medium">
        <Link
          to={`/biblioteca/jogo/${item.userGameId}`}
          className="hover:text-accent hover:underline"
        >
          {item.title}
        </Link>
        {item.isManual && <span className="ml-2 text-xs text-muted">manual</span>}
      </th>
      <td className="p-2">{STATUS_LABELS[item.status]}</td>
      <td className="p-2">
        {item.mode === null ? '—' : item.mode === 'MIXED' ? 'Misto' : PLAY_MODE_LABELS[item.mode]}
      </td>
      <td className="p-2 tabular-nums">
        {rating === null ? '—' : formatRating(rating)}
        {item.rating === null && rating !== null && (
          <span className="text-xs text-muted"> (média)</span>
        )}
      </td>
      <td className="p-2">{item.platformName ?? '—'}</td>
      <td className="p-2">{item.companions.length > 0 ? item.companions.join(', ') : '—'}</td>
      <td className="p-2 tabular-nums">{formatDuration(item.durationSeconds)}</td>
      <td className="p-2">{VISIBILITY_LABELS[item.visibility]}</td>
    </tr>
  );
}

function BatchEditor({
  count,
  onApply,
  busy,
  error,
}: {
  count: number;
  onApply: (changes: ReviewChanges) => void;
  busy: boolean;
  error: string | null;
}) {
  const [edit, setEdit] = useState<EditState>(EMPTY_EDIT);
  const platforms = usePlatforms();
  const changes = toChanges(edit);
  const invalid = changes === null;
  const empty = changes !== null && Object.keys(changes).length === 0;
  const set = (key: keyof EditState) => (value: string) => {
    setEdit((current) => ({ ...current, [key]: value }));
  };
  const field = (label: string, children: React.ReactNode) => (
    <label className="flex flex-col gap-1 text-sm">
      <span className="text-muted">{label}</span>
      {children}
    </label>
  );
  return (
    <form
      aria-label="Editar os selecionados"
      className="flex flex-col gap-3 rounded-xl border border-border-strong bg-surface p-4"
      onSubmit={(event) => {
        event.preventDefault();
        if (changes && !empty) {
          onApply(changes);
        }
      }}
    >
      <h2 className="font-display text-lg">
        {count === 1 ? '1 jogo selecionado' : `${String(count)} jogos selecionados`}
      </h2>
      <p className="text-sm text-muted">
        Só o que você escolher muda; “Não mudar” deixa como está. Dá para desfazer logo depois.
      </p>
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {field(
          'Status',
          <Select
            value={edit.status}
            onChange={(e) => {
              set('status')(e.target.value);
            }}
          >
            <option value="">Não mudar</option>
            {BATCH_STATUSES.map((status) => (
              <option key={status} value={status}>
                {STATUS_LABELS[status]}
              </option>
            ))}
          </Select>,
        )}
        {field(
          'Como jogou',
          <Select
            value={edit.mode}
            onChange={(e) => {
              set('mode')(e.target.value);
            }}
          >
            <option value="">Não mudar</option>
            {PLAY_MODES.map((mode) => (
              <option key={mode} value={mode}>
                {PLAY_MODE_LABELS[mode]}
              </option>
            ))}
          </Select>,
        )}
        {field(
          'Nota',
          <Select
            value={edit.rating}
            onChange={(e) => {
              set('rating')(e.target.value);
            }}
          >
            <option value="">Não mudar</option>
            <option value="none">Sem nota</option>
            {RATING_OPTIONS.map((option) => (
              <option key={option} value={String(option)}>
                {formatRating(option)}
              </option>
            ))}
          </Select>,
        )}
        {field(
          'Plataforma',
          <Select
            value={edit.platform}
            onChange={(e) => {
              set('platform')(e.target.value);
            }}
          >
            <option value="">Não mudar</option>
            <option value="none">Sem plataforma</option>
            {(platforms.data ?? []).map((platform) => (
              <option key={platform.id} value={platform.id}>
                {platform.name}
              </option>
            ))}
          </Select>,
        )}
        {field(
          'Companheiros (some a todas as conclusões)',
          <Input
            value={edit.companions}
            placeholder="Gih, SonecaDC"
            onChange={(e) => {
              set('companions')(e.target.value);
            }}
          />,
        )}
        {field(
          'Tempo para zerar (horas)',
          <Input
            inputMode="decimal"
            value={edit.hours}
            placeholder="6,5"
            aria-invalid={invalid ? true : undefined}
            onChange={(e) => {
              set('hours')(e.target.value);
            }}
          />,
        )}
        {field(
          'Visibilidade',
          <Select
            value={edit.visibility}
            onChange={(e) => {
              set('visibility')(e.target.value);
            }}
          >
            <option value="">Não mudar</option>
            {VISIBILITIES.map((visibility) => (
              <option key={visibility} value={visibility}>
                {VISIBILITY_LABELS[visibility]}
              </option>
            ))}
          </Select>,
        )}
        {field(
          'Modelo do jogo',
          <Select
            value={edit.tracking}
            onChange={(e) => {
              set('tracking')(e.target.value);
            }}
          >
            <option value="">Não mudar</option>
            {TRACKING_MODES.map((mode) => (
              <option key={mode} value={mode}>
                {TRACKING_LABELS[mode].label}
              </option>
            ))}
          </Select>,
        )}
      </div>
      <FormError message={invalid ? 'O tempo precisa ser um número de horas, como 6,5.' : error} />
      <div>
        <Button type="submit" disabled={invalid || empty} loading={busy}>
          Aplicar a {String(count)} {count === 1 ? 'jogo' : 'jogos'}
        </Button>
      </div>
    </form>
  );
}

function ReviewContent({
  list,
  filter,
  onMore,
  loadingMore = false,
}: {
  list: ReviewList;
  filter: ReviewFilter;
  /** Próxima página de 500 (14.3C); ausente quando já veio tudo. */
  onMore?: () => void;
  loadingMore?: boolean;
}) {
  const [, setParams] = useSearchParams();
  const [selected, setSelected] = useState<ReadonlySet<string>>(new Set());
  const [confirm, setConfirm] = useState<Suggestion | null>(null);
  const toast = useToast();
  const { apply, undo } = useReviewActions();

  // Só vale o que ainda está na lista (depois de aplicar, jogos saem do filtro).
  const visibleIds = new Set(list.items.map((item) => item.userGameId));
  const effective = [...selected].filter((id) => visibleIds.has(id));
  // Selecionar todos pega até o limite de um lote (500); o resto vai no próximo.
  const selectable = list.items.slice(0, REVIEW_BATCH_LIMIT).map((item) => item.userGameId);
  const allChecked = selectable.length > 0 && effective.length >= selectable.length;

  const run = (ids: string[], changes: ReviewChanges) => {
    apply.mutate(
      { ids, changes },
      {
        onSuccess: (result) => {
          const notes = [
            result.blocked > 0 && `${String(result.blocked)} sem conclusão ficaram como estavam`,
            result.ambiguous > 0 &&
              `${String(result.ambiguous)} com mais de uma conclusão ficaram sem o tempo`,
          ].filter(Boolean);
          toast.show({
            title:
              result.changed === 0
                ? 'Nada mudou: já estava assim.'
                : `${String(result.changed)} ${result.changed === 1 ? 'jogo atualizado' : 'jogos atualizados'}.`,
            ...(notes.length > 0 && { description: `${notes.join('; ')}.` }),
            tone: 'success',
            ...(result.changed > 0 && {
              action: {
                label: 'Desfazer',
                onAction: async () => {
                  await undo.mutateAsync(result.undo);
                  toast.show({ title: 'Desfeito.', tone: 'info' });
                },
              },
            }),
          });
          setConfirm(null);
        },
      },
    );
  };

  const toggle = (id: string) => {
    setSelected((current) => {
      const next = new Set(current);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const suggestions = SUGGESTIONS.filter((suggestion) => suggestion.count(list) > 0);

  return (
    <div className="flex flex-col gap-4">
      <nav aria-label="Filtros prontos" className="flex flex-wrap gap-2">
        {REVIEW_FILTERS.map((name) => (
          <button
            key={name}
            type="button"
            aria-pressed={name === filter}
            onClick={() => {
              setParams(name === 'all' ? {} : { filtro: name }, { replace: true });
              setSelected(new Set());
            }}
            className={`rounded-full border px-3 py-1 text-sm ${
              name === filter
                ? 'border-accent bg-accent/15 text-text'
                : 'border-border text-muted hover:text-text'
            }`}
          >
            {REVIEW_FILTER_LABELS[name]} · {String(list.counts[name])}
          </button>
        ))}
      </nav>

      {suggestions.length > 0 && (
        <section aria-label="Correções sugeridas" className="flex flex-col gap-2">
          {suggestions.map((suggestion) => (
            <p
              key={suggestion.filter}
              role="note"
              className="flex flex-wrap items-center gap-3 rounded-lg border border-border bg-surface p-3 text-sm"
            >
              <span>{suggestion.question(suggestion.count(list))}</span>
              <Button
                size="sm"
                variant="secondary"
                onClick={() => {
                  setConfirm(suggestion);
                }}
              >
                Ver e confirmar
              </Button>
            </p>
          ))}
        </section>
      )}

      {effective.length > 0 && (
        <BatchEditor
          key={effective.length}
          count={effective.length}
          busy={apply.isPending}
          error={apply.isError ? reviewErrorMessage(apply.error) : null}
          onApply={(changes) => {
            run(effective, changes);
          }}
        />
      )}

      {list.items.length === 0 ? (
        <EmptyState
          title="Nada por aqui"
          description={
            filter === 'all'
              ? 'Os jogos que entrarem por importação aparecem aqui para você conferir.'
              : 'Nenhum jogo cai nesse filtro. Está tudo certo por aqui.'
          }
        />
      ) : (
        <div className="overflow-x-auto rounded-xl border border-border">
          <table className="w-full min-w-[56rem] text-sm">
            <caption className="sr-only">Jogos que entraram por importação</caption>
            <thead className="bg-surface text-left text-muted">
              <tr>
                <th scope="col" className="p-2">
                  <input
                    type="checkbox"
                    className="size-4 accent-accent"
                    checked={allChecked}
                    onChange={() => {
                      setSelected(allChecked ? new Set() : new Set(selectable));
                    }}
                    aria-label={
                      list.items.length > REVIEW_BATCH_LIMIT
                        ? `Selecionar os primeiros ${String(REVIEW_BATCH_LIMIT)}`
                        : `Selecionar todos os ${String(list.items.length)}`
                    }
                  />
                </th>
                {[
                  'Jogo',
                  'Status',
                  'Como jogou',
                  'Nota',
                  'Plataforma',
                  'Companheiros',
                  'Tempo',
                  'Visibilidade',
                ].map((name) => (
                  <th key={name} scope="col" className="p-2 font-medium">
                    {name}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {list.items.map((item) => (
                <ReviewRow
                  key={item.userGameId}
                  item={item}
                  checked={selected.has(item.userGameId)}
                  onToggle={() => {
                    toggle(item.userGameId);
                  }}
                />
              ))}
            </tbody>
          </table>
        </div>
      )}
      {list.total > list.items.length && (
        <div className="flex flex-wrap items-center gap-3 text-sm text-muted">
          <p>
            Mostrando {String(list.items.length)} de {String(list.total)}. Cada lote corrige até{' '}
            {String(REVIEW_BATCH_LIMIT)} jogos.
          </p>
          {onMore && (
            <Button size="sm" variant="secondary" loading={loadingMore} onClick={onMore}>
              Carregar mais {String(Math.min(REVIEW_BATCH_LIMIT, list.total - list.items.length))}
            </Button>
          )}
        </div>
      )}

      <Dialog
        open={confirm !== null}
        onClose={() => {
          setConfirm(null);
        }}
        title="Confirmar a correção"
        description="Nada é mudado sem a sua confirmação. Dá para desfazer logo depois."
      >
        {confirm && (
          <div className="flex flex-col gap-3">
            <p className="text-sm">{confirm.question(confirm.count(list))}</p>
            <FormError message={apply.isError ? reviewErrorMessage(apply.error) : null} />
            <div className="flex justify-end gap-2">
              <Button
                variant="ghost"
                onClick={() => {
                  setConfirm(null);
                }}
              >
                Cancelar
              </Button>
              <Button
                loading={apply.isPending}
                onClick={() => {
                  // Os jogos da sugestão: o filtro correspondente (a lista atual pode ser outra).
                  const ids = list.items
                    .filter((item) =>
                      confirm.filter === 'solo_with_companions'
                        ? item.mode === 'SOLO' && item.companions.length > 0
                        : item.status === 'BACKLOG' && item.completions > 0,
                    )
                    .map((item) => item.userGameId);
                  run(ids, confirm.changes);
                }}
              >
                {confirm.action}
              </Button>
            </div>
          </div>
        )}
      </Dialog>
    </div>
  );
}

/** "Revisar o que entrou" (Fase 14.2D, ADR-074): conferir e corrigir uma importação grande em lote. */
export function ReviewPage() {
  const [params] = useSearchParams();
  const filter = parseFilter(params.get('filtro'));
  const list = useReviewList(filter);
  return (
    <section aria-labelledby="titulo-revisar" className="flex flex-col gap-4">
      <div className="flex flex-col gap-1">
        <h1 id="titulo-revisar" className="font-display text-3xl sm:text-4xl">
          Revisar o que entrou
        </h1>
        <p className="text-sm text-muted">
          Os jogos que vieram da Steam, do Playnite ou da planilha. Selecione vários e corrija de
          uma vez; o que você declarou continua sendo só seu.{' '}
          <Link to="/configuracoes/importar" className="text-accent hover:underline">
            Importar mais
          </Link>
        </p>
      </div>
      <QueryBlock query={list} label="os jogos importados">
        {(data) => (
          <ReviewContent
            list={data}
            filter={filter}
            loadingMore={list.isFetchingNextPage}
            {...(list.hasNextPage && {
              onMore: () => {
                void list.fetchNextPage();
              },
            })}
          />
        )}
      </QueryBlock>
    </section>
  );
}
