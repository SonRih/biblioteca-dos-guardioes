import { useId, useState } from 'react';

import { formatRatingOutOf, RATING_OPTIONS } from '../../../domain/library/rating';
import { effectiveVisibility, type Settings, type Visibility } from '../../../domain/account/types';
import {
  partialDateFromParts,
  partsFromPartialDate,
  todayParts,
  type PartialDateParts,
} from '../../../domain/journey/dates';
import {
  COMPLETION_NOTES_MAX,
  optionalDurationSchema,
  participantNameSchema,
  PARTICIPANTS_MAX,
  partsFromDuration,
} from '../../../domain/journey/schemas';
import {
  COMPLETION_KINDS,
  PLAY_MODES,
  type Completion,
  type CompletionKind,
  type ParticipantInviteStatus,
  type PlayMode,
} from '../../../domain/journey/types';
import type { PartialDate } from '../../../domain/library/types';
import type { LibraryItem } from '../../../domain/library/library';
import { STORE_LABELS, type GameSourceTime } from '../../../domain/integrations/types';
import { formatDuration } from '../../../shared/format';
import { uuidv7 } from '../../../shared/id';
import { Button } from '../../../shared/ui/Button';
import { Dialog } from '../../../shared/ui/Dialog';
import { Field } from '../../../shared/ui/Field';
import { Input } from '../../../shared/ui/Input';
import { SegmentedControl } from '../../../shared/ui/SegmentedControl';
import { Select } from '../../../shared/ui/Select';
import { Textarea } from '../../../shared/ui/Textarea';
import { useAccount } from '../../account/account-queries';
import { useFriends } from '../../friends/use-social';
import { useGameSources } from '../../integrations/integration-queries';
import { usePlatforms } from '../../library/library-queries';
import { PlatformOptions } from '../../library/components/PlatformOptions';
import { COMPLETION_KIND_LABELS, PLAY_MODE_LABELS } from '../labels';
import { useSaveCompletion, useUserClock } from '../use-journey';
import { PartialDateField } from './PartialDateField';

const MODE_OPTIONS = PLAY_MODES.map((value) => ({ value, label: PLAY_MODE_LABELS[value] }));

interface FormState {
  date: PartialDateParts;
  kind: CompletionKind;
  mode: PlayMode;
  platformId: string;
  hours: string;
  minutes: string;
  rating: string;
  notes: string;
  participants: string[];
  friendIds: string[];
  markCompleted: boolean;
}

/** Dados do convite de um amigo: o aceite não copia nada, só abre o formulário preenchido (ADR-014). */
export interface CompletionPrefill {
  completedOn: PartialDate;
  kind: CompletionKind;
  mode: PlayMode;
}

const INVITE_STATUS_LABELS: Record<ParticipantInviteStatus, string> = {
  PENDING: 'aguardando',
  ACCEPTED: 'confirmou',
  DECLINED: 'recusou',
};

/** Maior total de loja do jogo, para sugerir como duração ("total da Steam"). */
function storeTimeSuggestion(rows: GameSourceTime[]): { seconds: number; store: string } | null {
  const best = rows
    .filter((row) => row.playtimeSeconds >= 60)
    .sort((a, b) => b.playtimeSeconds - a.playtimeSeconds)[0];
  return best
    ? { seconds: best.playtimeSeconds, store: `da ${STORE_LABELS[best.store] ?? best.store}` }
    : null;
}

type Errors = Partial<Record<'date' | 'duration' | 'participant', string>>;

function initialState(
  today: string,
  item: LibraryItem,
  completion?: Completion,
  prefill?: CompletionPrefill,
): FormState {
  const duration = partsFromDuration(completion?.durationSeconds ?? null);
  return {
    date: completion
      ? partsFromPartialDate(completion.completedOn, today)
      : prefill
        ? partsFromPartialDate(prefill.completedOn, today)
        : todayParts(today),
    kind: completion?.kind ?? prefill?.kind ?? 'MAIN',
    mode: completion?.mode ?? prefill?.mode ?? 'SOLO',
    platformId: completion
      ? (completion.platformId ?? '')
      : item.platformIds.length === 1
        ? (item.platformIds[0] ?? '')
        : '',
    hours: duration.hours,
    minutes: duration.minutes,
    rating: completion?.rating ? String(completion.rating) : '',
    notes: completion?.notes ?? '',
    participants:
      completion?.participants
        .filter((participant) => !participant.userId)
        .map((participant) => participant.name) ?? [],
    friendIds:
      completion?.participants.flatMap((participant) =>
        participant.userId ? [participant.userId] : [],
      ) ?? [],
    markCompleted: true,
  };
}

const EXPOSURE_AUDIENCE: Record<Visibility, string> = {
  PRIVATE: 'hoje, só você',
  FRIENDS: 'hoje, você e seus amigos',
  PUBLIC: 'hoje, qualquer pessoa',
};

/**
 * Nota e duração são lidas junto com a conclusão (doc 04): quem pode ver a
 * conclusão pode ler esses campos. Observações ficam numa tabela só do dono
 * (ADR-055). A frase mostra a visibilidade
 * efetiva atual (conclusão ∧ jogo ∧ biblioteca).
 */
function completionExposureHint(
  item: LibraryItem,
  completion: Completion | undefined,
  settings: Settings | undefined,
): string {
  const chain: Visibility[] = [item.visibility];
  const own = completion?.visibility ?? settings?.defaultCompletionVisibility;
  if (own) {
    chain.push(own);
  }
  if (settings) {
    chain.push(settings.libraryVisibility);
  }
  return `Só você vê as observações. Nota e duração aparecem para quem pode ver esta conclusão (${EXPOSURE_AUDIENCE[effectiveVisibility(...chain)]}).`;
}

interface CompletionDialogProps {
  item: LibraryItem;
  open: boolean;
  onClose: () => void;
  /** Editar; ausente = nova conclusão. */
  completion?: Completion;
  /** Nova conclusão já preenchida a partir do convite de um amigo. */
  prefill?: CompletionPrefill;
}

/**
 * Conclusão completa (ADR-013): data com precisão, tipo, modo, plataforma,
 * duração, nota, observações e "com quem?" por nome (privado ao dono, ADR-014).
 * Uma nova conclusão nunca toca nas anteriores.
 */
export function CompletionDialog({
  item,
  open,
  onClose,
  completion,
  prefill,
}: CompletionDialogProps) {
  const id = useId();
  const { today } = useUserClock();
  const platforms = usePlatforms();
  const sources = useGameSources(item.userGameId);
  const account = useAccount();
  const friends = useFriends();
  const save = useSaveCompletion(item.userGameId);
  const [state, setState] = useState<FormState | null>(null);
  const [participant, setParticipant] = useState('');
  const [errors, setErrors] = useState<Errors>({});
  const current = state ?? initialState(today, item, completion, prefill);
  const creating = !completion;
  // Nada vira duração sozinho: o total de uma loja só é oferecido como sugestão.
  const suggestion = creating ? storeTimeSuggestion(sources.data ?? []) : null;
  const exposureHint = completionExposureHint(item, completion, account.data?.settings);

  const close = () => {
    setState(null);
    setParticipant('');
    setErrors({});
    onClose();
  };
  const set = (changes: Partial<FormState>) => {
    setState({ ...current, ...changes });
    setErrors({});
  };

  const addParticipant = () => {
    const parsed = participantNameSchema.safeParse(participant);
    if (!parsed.success) {
      setErrors({ participant: parsed.error.issues[0]?.message });
      return;
    }
    const exists = current.participants.some(
      (name) => name.toLocaleLowerCase('pt-BR') === parsed.data.toLocaleLowerCase('pt-BR'),
    );
    if (exists) {
      setErrors({ participant: 'Esse nome já está na lista.' });
      return;
    }
    if (current.participants.length >= PARTICIPANTS_MAX) {
      setErrors({ participant: `No máximo ${String(PARTICIPANTS_MAX)} pessoas.` });
      return;
    }
    set({ participants: [...current.participants, parsed.data] });
    setParticipant('');
  };

  return (
    <Dialog
      open={open}
      onClose={close}
      title={creating ? `Registrar conclusão` : 'Editar conclusão'}
      description={item.title}
      className="max-w-lg"
    >
      <form
        noValidate
        className="flex flex-col gap-5"
        onSubmit={(event) => {
          event.preventDefault();
          const date = partialDateFromParts(current.date, today);
          const duration = optionalDurationSchema.safeParse({
            hours: current.hours,
            minutes: current.minutes,
          });
          if (!date.ok || !duration.success) {
            setErrors({
              date: date.ok ? undefined : date.error,
              duration: duration.success ? undefined : duration.error.issues[0]?.message,
            });
            return;
          }
          // Nome digitado e não adicionado entra também.
          const pending = participantNameSchema.safeParse(participant);
          const participants =
            pending.success &&
            !current.participants.some(
              (name) => name.toLocaleLowerCase('pt-BR') === pending.data.toLocaleLowerCase('pt-BR'),
            )
              ? [...current.participants, pending.data].slice(0, PARTICIPANTS_MAX)
              : current.participants;
          save.mutate({
            completionId: completion?.id ?? uuidv7(),
            input: {
              completedOn: date.value,
              kind: current.kind,
              mode: current.mode,
              platformId: current.platformId || null,
              durationSeconds: duration.data,
              rating: current.rating ? Number(current.rating) : null,
              notes: current.notes.trim() || null,
              visibility: completion?.visibility ?? null,
              participants,
              // Sem a lista de amigos carregada, não mexe nas marcações (nulo).
              friendIds: friends.data ? current.friendIds : null,
              markCompleted: creating && item.status !== 'COMPLETED' && current.markCompleted,
            },
          });
          close();
        }}
      >
        <PartialDateField
          label="Quando você zerou?"
          value={current.date}
          today={today}
          error={errors.date}
          onChange={(date) => {
            set({ date });
          }}
        />
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Tipo">
            {(control) => (
              <Select
                {...control}
                value={current.kind}
                onChange={(event) => {
                  set({ kind: event.target.value as CompletionKind });
                }}
              >
                {COMPLETION_KINDS.map((kind) => (
                  <option key={kind} value={kind}>
                    {COMPLETION_KIND_LABELS[kind]}
                  </option>
                ))}
              </Select>
            )}
          </Field>
          <Field label="Plataforma (opcional)">
            {(control) => (
              <Select
                {...control}
                value={current.platformId}
                onChange={(event) => {
                  set({ platformId: event.target.value });
                }}
              >
                <option value="">Não informar</option>
                <PlatformOptions platforms={platforms.data ?? []} />
              </Select>
            )}
          </Field>
        </div>
        <SegmentedControl
          label="Como jogou?"
          options={MODE_OPTIONS}
          value={current.mode}
          onChange={(mode) => {
            set({ mode });
          }}
        />

        {(friends.data?.length ?? 0) > 0 && (
          <fieldset className="flex flex-col gap-2">
            <legend className="text-sm font-medium">Amigos que jogaram com você (opcional)</legend>
            <p className="text-xs text-muted">
              Cada amigo marcado recebe um convite. Só quem aceitar aparece para os outros, e o
              aceite não copia nada para a biblioteca dele.
            </p>
            <ul className="flex flex-col gap-1">
              {friends.data?.map((friend) => {
                const marked = current.friendIds.includes(friend.userId);
                const status = completion?.participants.find(
                  (participant) => participant.userId === friend.userId,
                )?.status;
                return (
                  <li key={friend.userId}>
                    <label className="flex items-center gap-2 text-sm">
                      <input
                        type="checkbox"
                        checked={marked}
                        onChange={(event) => {
                          set({
                            friendIds: event.target.checked
                              ? [...current.friendIds, friend.userId]
                              : current.friendIds.filter((other) => other !== friend.userId),
                          });
                        }}
                      />
                      <span>
                        {friend.displayName} <span className="text-muted">@{friend.username}</span>
                      </span>
                      {marked && status && (
                        <span className="text-xs text-muted">({INVITE_STATUS_LABELS[status]})</span>
                      )}
                    </label>
                  </li>
                );
              })}
            </ul>
          </fieldset>
        )}

        <div className="flex flex-col gap-2">
          <label htmlFor={`${id}-participante`} className="text-sm font-medium">
            Com quem? (opcional)
          </label>
          <p id={`${id}-participante-dica`} className="text-xs text-muted">
            Só o nome, do jeito que você chama. Fica visível só para você.
          </p>
          {current.participants.length > 0 && (
            <ul aria-label="Participantes" className="flex flex-wrap gap-2">
              {current.participants.map((name) => (
                <li
                  key={name}
                  className="flex items-center gap-1 rounded-full border border-border-strong py-0.5 pl-3 pr-1 text-sm"
                >
                  {name}
                  <button
                    type="button"
                    className="rounded-full px-1.5 text-muted hover:text-text"
                    aria-label={`Remover ${name}`}
                    onClick={() => {
                      set({
                        participants: current.participants.filter((other) => other !== name),
                      });
                    }}
                  >
                    ×
                  </button>
                </li>
              ))}
            </ul>
          )}
          <div className="flex gap-2">
            <Input
              id={`${id}-participante`}
              maxLength={80}
              value={participant}
              aria-invalid={errors.participant ? true : undefined}
              aria-describedby={
                errors.participant
                  ? `${id}-participante-dica ${id}-participante-erro`
                  : `${id}-participante-dica`
              }
              onChange={(event) => {
                setParticipant(event.target.value);
                setErrors({});
              }}
              onKeyDown={(event) => {
                if (event.key === 'Enter') {
                  event.preventDefault();
                  addParticipant();
                }
              }}
            />
            <Button variant="secondary" onClick={addParticipant}>
              Adicionar
            </Button>
          </div>
          {errors.participant && (
            <p id={`${id}-participante-erro`} className="text-sm text-danger">
              {errors.participant}
            </p>
          )}
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <fieldset className="flex flex-col gap-1.5">
            <legend className="mb-1.5 text-sm font-medium">Duração (opcional)</legend>
            <div className="flex gap-2">
              <label className="flex w-24 flex-col gap-1 text-sm">
                <span className="text-muted">Horas</span>
                <Input
                  inputMode="numeric"
                  maxLength={5}
                  value={current.hours}
                  aria-invalid={errors.duration ? true : undefined}
                  onChange={(event) => {
                    set({ hours: event.target.value });
                  }}
                />
              </label>
              <label className="flex w-24 flex-col gap-1 text-sm">
                <span className="text-muted">Minutos</span>
                <Input
                  inputMode="numeric"
                  maxLength={2}
                  value={current.minutes}
                  aria-invalid={errors.duration ? true : undefined}
                  onChange={(event) => {
                    set({ minutes: event.target.value });
                  }}
                />
              </label>
            </div>
            {suggestion && current.hours === '' && current.minutes === '' && (
              <div className="flex flex-col items-start gap-1">
                <Button
                  type="button"
                  size="sm"
                  variant="secondary"
                  onClick={() => {
                    set(partsFromDuration(suggestion.seconds));
                  }}
                >
                  {`Usar ${formatDuration(suggestion.seconds)} (total ${suggestion.store}) como duração?`}
                </Button>
                <p className="text-xs text-muted">
                  É só uma sugestão: o total da loja pode incluir horas de outras partidas. Você
                  decide e pode editar.
                </p>
              </div>
            )}
            {errors.duration && <p className="text-sm text-danger">{errors.duration}</p>}
          </fieldset>
          <Field label="Nota (opcional)">
            {(control) => (
              <Select
                {...control}
                value={current.rating}
                onChange={(event) => {
                  set({ rating: event.target.value });
                }}
              >
                <option value="">Sem nota</option>
                {RATING_OPTIONS.map((value) => (
                  <option key={value} value={value}>
                    {formatRatingOutOf(value)}
                  </option>
                ))}
              </Select>
            )}
          </Field>
        </div>

        <Field label="Observações (opcional)" hint={exposureHint}>
          {(control) => (
            <Textarea
              {...control}
              className="min-h-20"
              maxLength={COMPLETION_NOTES_MAX}
              placeholder="Final, dificuldade, o que marcou…"
              value={current.notes}
              onChange={(event) => {
                set({ notes: event.target.value });
              }}
            />
          )}
        </Field>

        {creating && item.status !== 'COMPLETED' && (
          <label className="flex items-start gap-2 text-sm">
            <input
              type="checkbox"
              className="mt-1"
              checked={current.markCompleted}
              onChange={(event) => {
                set({ markCompleted: event.target.checked });
              }}
            />
            <span>
              Marcar o jogo como Concluído
              <span className="block text-xs text-muted">
                Desmarque para registrar uma conclusão antiga sem mudar o status atual.
              </span>
            </span>
          </label>
        )}

        <div className="flex justify-end gap-2">
          <Button variant="ghost" onClick={close}>
            Cancelar
          </Button>
          <Button type="submit">{creating ? 'Registrar conclusão' : 'Salvar conclusão'}</Button>
        </div>
      </form>
    </Dialog>
  );
}
