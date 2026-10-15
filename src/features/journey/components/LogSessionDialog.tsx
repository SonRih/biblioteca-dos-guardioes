import { useId, useState } from 'react';

import type { Session } from '../../../domain/journey/types';
import {
  durationFromParts,
  partsFromDuration,
  SESSION_NOTE_MAX,
  sessionFormSchema,
  type SessionFormValues,
} from '../../../domain/journey/schemas';
import { uuidv7 } from '../../../shared/id';
import { Button } from '../../../shared/ui/Button';
import { Dialog } from '../../../shared/ui/Dialog';
import { Field, TextField } from '../../../shared/ui/Field';
import { Input } from '../../../shared/ui/Input';
import { Select } from '../../../shared/ui/Select';
import { Textarea } from '../../../shared/ui/Textarea';
import { usePlatforms } from '../../library/library-queries';
import { useLogSession, useUpdateSession, useUserClock } from '../use-journey';

interface LogSessionDialogProps {
  game: { userGameId: string; title: string; platformIds: string[] };
  open: boolean;
  onClose: () => void;
  /** Editar uma sessão existente; ausente = nova sessão. */
  session?: Session;
}

type Errors = Partial<Record<keyof SessionFormValues, string>>;

function initialValues(today: string, platformIds: string[], session?: Session): SessionFormValues {
  const duration = partsFromDuration(session?.durationSeconds ?? null);
  return {
    localDate: session?.localDate ?? today,
    hours: duration.hours,
    minutes: duration.minutes,
    // Uma plataforma só no jogo: já vem escolhida.
    platformId: session
      ? (session.platformId ?? '')
      : platformIds.length === 1
        ? (platformIds[0] ?? '')
        : '',
    note: session?.note ?? '',
  };
}

/**
 * Registrar sessão rápido (doc 06 §5.7): dia (padrão hoje no fuso do usuário),
 * duração de 1 min a 24 h, plataforma e nota opcionais. Não exige controle
 * perfeito de horas: é um registro aproximado e aditivo.
 */
export function LogSessionDialog({ game, open, onClose, session }: LogSessionDialogProps) {
  const durationErrorId = useId();
  const { today, timeZone } = useUserClock();
  const platforms = usePlatforms();
  const log = useLogSession(game.userGameId, game.title);
  const update = useUpdateSession(game.userGameId);
  const [values, setValues] = useState<SessionFormValues | null>(null);
  const [errors, setErrors] = useState<Errors>({});
  const current = values ?? initialValues(today, game.platformIds, session);

  const close = () => {
    setValues(null);
    setErrors({});
    onClose();
  };
  const set = (changes: Partial<SessionFormValues>) => {
    setValues({ ...current, ...changes });
    setErrors({});
  };

  // Plataformas do jogo primeiro; as demais continuam disponíveis.
  const options = [...(platforms.data ?? [])].sort(
    (a, b) => Number(game.platformIds.includes(b.id)) - Number(game.platformIds.includes(a.id)),
  );

  return (
    <Dialog
      open={open}
      onClose={close}
      title={session ? 'Editar sessão' : 'Registrar sessão'}
      description={game.title}
    >
      <form
        noValidate
        className="flex flex-col gap-4"
        onSubmit={(event) => {
          event.preventDefault();
          const parsed = sessionFormSchema.safeParse(current);
          if (!parsed.success) {
            const next: Errors = {};
            for (const issue of parsed.error.issues) {
              const key = issue.path[0] as keyof SessionFormValues;
              next[key] ??= issue.message;
            }
            setErrors(next);
            return;
          }
          if (parsed.data.localDate > today) {
            setErrors({ localDate: 'A sessão não pode estar no futuro.' });
            return;
          }
          const input = {
            localDate: parsed.data.localDate,
            timeZone,
            durationSeconds: durationFromParts(parsed.data.hours, parsed.data.minutes),
            platformId: parsed.data.platformId || null,
            note: parsed.data.note || null,
          };
          if (session) {
            update.mutate({ sessionId: session.id, input });
          } else {
            log.mutate({ sessionId: uuidv7(), input });
          }
          close();
        }}
      >
        <TextField
          label="Dia"
          type="date"
          max={today}
          value={current.localDate}
          error={errors.localDate}
          onChange={(event) => {
            set({ localDate: event.target.value });
          }}
        />
        <fieldset className="flex flex-col gap-1.5">
          <legend className="mb-1.5 text-sm font-medium">Quanto tempo?</legend>
          <div className="flex gap-3">
            <label className="flex w-24 flex-col gap-1 text-sm">
              <span className="text-muted">Horas</span>
              <Input
                inputMode="numeric"
                maxLength={2}
                aria-invalid={errors.hours ? true : undefined}
                aria-describedby={errors.hours ? durationErrorId : undefined}
                value={current.hours}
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
                aria-invalid={errors.minutes ? true : undefined}
                aria-describedby={errors.minutes ? durationErrorId : undefined}
                value={current.minutes}
                onChange={(event) => {
                  set({ minutes: event.target.value });
                }}
              />
            </label>
          </div>
          {(errors.hours ?? errors.minutes) && (
            <p id={durationErrorId} className="text-sm text-danger">
              {errors.hours ?? errors.minutes}
            </p>
          )}
          <p className="text-xs text-muted">Aproximado está ótimo. Até 24 h por sessão.</p>
        </fieldset>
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
              {options.map((platform) => (
                <option key={platform.id} value={platform.id}>
                  {platform.name}
                </option>
              ))}
            </Select>
          )}
        </Field>
        <Field label="Nota curta (opcional)" error={errors.note}>
          {(control) => (
            <Textarea
              {...control}
              className="min-h-20"
              maxLength={SESSION_NOTE_MAX}
              placeholder="Onde parou, o que rolou…"
              value={current.note}
              onChange={(event) => {
                set({ note: event.target.value });
              }}
            />
          )}
        </Field>
        <div className="flex justify-end gap-2">
          <Button variant="ghost" onClick={close}>
            Cancelar
          </Button>
          <Button type="submit">{session ? 'Salvar sessão' : 'Registrar'}</Button>
        </div>
      </form>
    </Dialog>
  );
}
