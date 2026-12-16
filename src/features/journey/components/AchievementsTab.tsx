import { useState } from 'react';

import {
  comparePartialDates,
  partialDateFromParts,
  partsFromPartialDate,
  todayParts,
  type PartialDateParts,
} from '../../../domain/journey/dates';
import {
  ACHIEVEMENT_DESCRIPTION_MAX,
  ACHIEVEMENT_NAME_MAX,
  achievementTextSchema,
  ICON_URL_MAX,
} from '../../../domain/journey/schemas';
import type { Achievement } from '../../../domain/journey/types';
import type { LibraryItem } from '../../../domain/library/library';
import { formatPartialDate } from '../../../shared/format';
import { uuidv7 } from '../../../shared/id';
import { Button } from '../../../shared/ui/Button';
import { Dialog } from '../../../shared/ui/Dialog';
import { EmptyState } from '../../../shared/ui/EmptyState';
import { Field, TextField } from '../../../shared/ui/Field';
import { Skeleton } from '../../../shared/ui/Skeleton';
import { Textarea } from '../../../shared/ui/Textarea';
import { useJourney, useSaveAchievement, useTrashAchievement, useUserClock } from '../use-journey';
import { PartialDateField } from './PartialDateField';

interface FormState {
  name: string;
  description: string;
  iconUrl: string;
  date: PartialDateParts;
}

type Errors = Partial<Record<'name' | 'description' | 'iconUrl' | 'date', string>>;

function AchievementDialog({
  item,
  open,
  onClose,
  achievement,
}: {
  item: LibraryItem;
  open: boolean;
  onClose: () => void;
  achievement?: Achievement | undefined;
}) {
  const { today } = useUserClock();
  const save = useSaveAchievement(item.userGameId);
  const [state, setState] = useState<FormState | null>(null);
  const [errors, setErrors] = useState<Errors>({});
  const current: FormState = state ?? {
    name: achievement?.name ?? '',
    description: achievement?.description ?? '',
    iconUrl: achievement?.iconUrl ?? '',
    date: achievement ? partsFromPartialDate(achievement.unlockedOn, today) : todayParts(today),
  };
  const set = (changes: Partial<FormState>) => {
    setState({ ...current, ...changes });
    setErrors({});
  };
  const close = () => {
    setState(null);
    setErrors({});
    onClose();
  };

  return (
    <Dialog
      open={open}
      onClose={close}
      title={achievement ? 'Editar conquista' : 'Registrar conquista'}
      description={item.title}
    >
      <form
        noValidate
        className="flex flex-col gap-5"
        onSubmit={(event) => {
          event.preventDefault();
          const text = achievementTextSchema.safeParse(current);
          const date = partialDateFromParts(current.date, today);
          if (!text.success || !date.ok) {
            const next: Errors = {};
            for (const issue of text.success ? [] : text.error.issues) {
              const key = issue.path[0] as keyof Errors;
              next[key] ??= issue.message;
            }
            if (!date.ok) {
              next.date = date.error;
            }
            setErrors(next);
            return;
          }
          save.mutate({
            achievementId: achievement?.id ?? uuidv7(),
            isNew: !achievement,
            input: { ...text.data, unlockedOn: date.value },
          });
          close();
        }}
      >
        <TextField
          label="Nome"
          maxLength={ACHIEVEMENT_NAME_MAX}
          value={current.name}
          error={errors.name}
          onChange={(event) => {
            set({ name: event.target.value });
          }}
        />
        <Field label="Descrição (opcional)" error={errors.description}>
          {(control) => (
            <Textarea
              {...control}
              className="min-h-20"
              maxLength={ACHIEVEMENT_DESCRIPTION_MAX}
              value={current.description}
              onChange={(event) => {
                set({ description: event.target.value });
              }}
            />
          )}
        </Field>
        <PartialDateField
          label="Quando desbloqueou?"
          value={current.date}
          today={today}
          error={errors.date}
          onChange={(date) => {
            set({ date });
          }}
        />
        <TextField
          label="Ícone (opcional)"
          type="url"
          inputMode="url"
          maxLength={ICON_URL_MAX}
          placeholder="https://…"
          hint="Endereço https de uma imagem. Dá para deixar sem."
          value={current.iconUrl}
          error={errors.iconUrl}
          onChange={(event) => {
            set({ iconUrl: event.target.value });
          }}
        />
        <div className="flex justify-end gap-2">
          <Button variant="ghost" onClick={close}>
            Cancelar
          </Button>
          <Button type="submit">{achievement ? 'Salvar conquista' : 'Registrar'}</Button>
        </div>
      </form>
    </Dialog>
  );
}

/** Ícone por URL externa; se falhar, um troféu no lugar (nada quebrado à vista). */
function AchievementIcon({ url }: { url: string | null }) {
  const [failed, setFailed] = useState(false);
  if (!url || failed) {
    return (
      <span
        aria-hidden="true"
        className="flex size-12 shrink-0 items-center justify-center rounded-md bg-surface-raised text-xl"
      >
        🏅
      </span>
    );
  }
  return (
    <img
      src={url}
      alt=""
      loading="lazy"
      referrerPolicy="no-referrer"
      className="size-12 shrink-0 rounded-md object-cover"
      onError={() => {
        setFailed(true);
      }}
    />
  );
}

/**
 * Aba Conquistas: as do jogo que você marcar à mão (ADR-027). A importação de
 * conquistas das lojas ainda não existe (a Steam traz só biblioteca e tempo).
 */
export function AchievementsTab({ item }: { item: LibraryItem }) {
  const journey = useJourney(item.userGameId);
  const trash = useTrashAchievement(item.userGameId);
  const [editing, setEditing] = useState<Achievement | 'new' | null>(null);

  if (journey.isPending) {
    return <Skeleton className="h-48 w-full" />;
  }
  if (journey.isError) {
    return (
      <EmptyState
        title="Não foi possível carregar as conquistas"
        description="Verifique a conexão e tente de novo."
        action={
          <Button variant="secondary" onClick={() => void journey.refetch()}>
            Tentar de novo
          </Button>
        }
      />
    );
  }

  // Mais recentes primeiro; sem data no fim; empate pelo registro mais novo.
  const achievements = [...journey.data.achievements].sort((a, b) => {
    const undated = Number(a.unlockedOn.date === null) - Number(b.unlockedOn.date === null);
    return (
      undated ||
      comparePartialDates(b.unlockedOn, a.unlockedOn) ||
      b.createdAt.localeCompare(a.createdAt)
    );
  });

  return (
    <div className="flex flex-col gap-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-muted">
          {achievements.length === 0
            ? 'Nenhuma conquista registrada.'
            : achievements.length === 1
              ? '1 conquista.'
              : `${String(achievements.length)} conquistas.`}
        </p>
        <Button
          onClick={() => {
            setEditing('new');
          }}
        >
          Registrar conquista
        </Button>
      </div>
      {achievements.length === 0 ? (
        <EmptyState
          title="Ainda sem conquistas"
          description="Marque à mão as conquistas que importam para você. A importação de conquistas das lojas ainda não existe."
        />
      ) : (
        <ul className="grid gap-3 sm:grid-cols-2">
          {achievements.map((achievement) => (
            <li
              key={achievement.id}
              className="flex gap-3 rounded-xl border border-border bg-surface p-3"
            >
              <AchievementIcon url={achievement.iconUrl} />
              <div className="flex min-w-0 flex-1 flex-col gap-1">
                <p className="font-medium">{achievement.name}</p>
                {achievement.description && (
                  <p className="text-sm text-muted">{achievement.description}</p>
                )}
                <p className="text-xs text-muted">{formatPartialDate(achievement.unlockedOn)}</p>
                <div className="flex gap-2">
                  <Button
                    size="sm"
                    variant="ghost"
                    aria-label={`Editar ${achievement.name}`}
                    onClick={() => {
                      setEditing(achievement);
                    }}
                  >
                    Editar
                  </Button>
                  <Button
                    size="sm"
                    variant="ghost"
                    aria-label={`Apagar ${achievement.name}`}
                    onClick={() => {
                      trash.mutate(achievement.id);
                    }}
                  >
                    Apagar
                  </Button>
                </div>
              </div>
            </li>
          ))}
        </ul>
      )}
      <AchievementDialog
        key={editing === null ? 'fechado' : editing === 'new' ? 'nova' : editing.id}
        item={item}
        open={editing !== null}
        achievement={editing === null || editing === 'new' ? undefined : editing}
        onClose={() => {
          setEditing(null);
        }}
      />
    </div>
  );
}
