import { useEffect, useId, useRef, useState } from 'react';

import type { Visibility } from '../../../domain/account/types';
import { captureFileError, CAPTION_MAX } from '../../../domain/journey/captures';
import { numberCompletions, ordinalLabel } from '../../../domain/journey/completions';
import {
  partialDateFromParts,
  partsFromPartialDate,
  todayParts,
  type PartialDateParts,
} from '../../../domain/journey/dates';
import type { Capture, CaptureUpload, Journey } from '../../../domain/journey/types';
import type { LibraryItem } from '../../../domain/library/library';
import { formatPartialDate } from '../../../shared/format';
import { uuidv7 } from '../../../shared/id';
import { Button } from '../../../shared/ui/Button';
import { Dialog } from '../../../shared/ui/Dialog';
import { EmptyState } from '../../../shared/ui/EmptyState';
import { Field } from '../../../shared/ui/Field';
import { Select } from '../../../shared/ui/Select';
import { Skeleton } from '../../../shared/ui/Skeleton';
import { Textarea } from '../../../shared/ui/Textarea';
import { useAccount } from '../../account/account-queries';
import { VisibilityPicker } from '../../account/components/VisibilityPicker';
import { useDependencies } from '../../core/dependencies-context';
import { MOMENT_TYPE_LABELS } from '../labels';
import {
  useJourney,
  useTrashCapture,
  useUpdateCapture,
  useUploadCapture,
  useUserClock,
} from '../use-journey';
import { PartialDateField } from './PartialDateField';

interface CaptureForm {
  caption: string;
  date: PartialDateParts;
  link: string;
  visibility: Visibility;
}

/** Vínculo opcional: "c:<id>" (conclusão) ou "m:<id>" (momento). */
function linkOptions(journey: Journey) {
  return [
    ...numberCompletions(journey.completions).map((item) => ({
      value: `c:${item.id}`,
      label: `${ordinalLabel(item)} · ${formatPartialDate(item.completedOn)}`,
    })),
    ...journey.moments.map((item) => ({
      value: `m:${item.id}`,
      label: `${MOMENT_TYPE_LABELS[item.type]}: ${item.title ?? formatPartialDate(item.occurredOn)}`,
    })),
  ];
}

function linkFields(link: string) {
  return {
    completionId: link.startsWith('c:') ? link.slice(2) : null,
    momentId: link.startsWith('m:') ? link.slice(2) : null,
  };
}

/**
 * Detalhes da captura (legenda, data do fato, vínculo, visibilidade): no envio
 * e na edição. O envio só começa depois de o arquivo ser preparado.
 */
function CaptureDialog({
  item,
  journey,
  open,
  onClose,
  prepared,
  capture,
}: {
  item: LibraryItem;
  journey: Journey;
  open: boolean;
  onClose: () => void;
  prepared?: { upload: CaptureUpload; preview: string } | undefined;
  capture?: Capture | undefined;
}) {
  const { today } = useUserClock();
  const account = useAccount();
  const upload = useUploadCapture(item.userGameId);
  const update = useUpdateCapture(item.userGameId);
  const [form, setForm] = useState<CaptureForm | null>(null);
  const [dateError, setDateError] = useState<string>();
  const current: CaptureForm = form ?? {
    caption: capture?.caption ?? '',
    date: capture ? partsFromPartialDate(capture.takenOn, today) : todayParts(today),
    link: capture?.completionId
      ? `c:${capture.completionId}`
      : capture?.momentId
        ? `m:${capture.momentId}`
        : '',
    visibility: capture?.visibility ?? account.data?.settings.defaultCaptureVisibility ?? 'PRIVATE',
  };
  const set = (changes: Partial<CaptureForm>) => {
    setForm({ ...current, ...changes });
    setDateError(undefined);
  };
  const close = () => {
    setForm(null);
    setDateError(undefined);
    onClose();
  };
  const options = linkOptions(journey);

  return (
    <Dialog
      open={open}
      onClose={close}
      title={capture ? 'Editar captura' : 'Nova captura'}
      description={item.title}
      className="max-w-lg"
    >
      <form
        noValidate
        className="flex flex-col gap-5"
        onSubmit={(event) => {
          event.preventDefault();
          const date = partialDateFromParts(current.date, today);
          if (!date.ok) {
            setDateError(date.error);
            return;
          }
          const details = {
            caption: current.caption.trim() || null,
            takenOn: date.value,
            ...linkFields(current.link),
            visibility: current.visibility,
          };
          if (capture) {
            update.mutate({ captureId: capture.id, details });
          } else if (prepared) {
            upload.mutate({ captureId: uuidv7(), upload: prepared.upload, details });
          }
          close();
        }}
      >
        {(prepared?.preview ?? capture?.thumbUrl) && (
          <img
            src={prepared?.preview ?? capture?.thumbUrl ?? undefined}
            alt="Prévia da captura"
            className="max-h-56 w-full rounded-lg bg-black/40 object-contain"
          />
        )}
        <Field label="Legenda (opcional)">
          {(control) => (
            <Textarea
              {...control}
              className="min-h-20"
              maxLength={CAPTION_MAX}
              value={current.caption}
              onChange={(event) => {
                set({ caption: event.target.value });
              }}
            />
          )}
        </Field>
        <PartialDateField
          label="Quando foi?"
          value={current.date}
          today={today}
          error={dateError}
          onChange={(date) => {
            set({ date });
          }}
        />
        {options.length > 0 && (
          <Field label="Ligar a um momento ou conclusão (opcional)">
            {(control) => (
              <Select
                {...control}
                value={current.link}
                onChange={(event) => {
                  set({ link: event.target.value });
                }}
              >
                <option value="">Nenhum</option>
                {options.map((option) => (
                  <option key={option.value} value={option.value}>
                    {option.label}
                  </option>
                ))}
              </Select>
            )}
          </Field>
        )}
        <VisibilityPicker
          legend="Quem vê esta captura"
          description="Vale sempre a opção mais restritiva entre a captura, o jogo e a sua biblioteca."
          value={current.visibility}
          onChange={(visibility) => {
            set({ visibility });
          }}
        />
        <div className="flex justify-end gap-2">
          <Button variant="ghost" onClick={close}>
            Cancelar
          </Button>
          <Button type="submit">{capture ? 'Salvar' : 'Enviar captura'}</Button>
        </div>
      </form>
    </Dialog>
  );
}

/**
 * Visualização ampliada (diálogo modal: foco preso, Esc fecha e o foco volta
 * à miniatura). Setas trocam de captura.
 */
function Lightbox({
  captures,
  index,
  onIndex,
  onClose,
  onEdit,
  onDelete,
}: {
  captures: Capture[];
  index: number | null;
  onIndex: (index: number) => void;
  onClose: () => void;
  onEdit: (capture: Capture) => void;
  onDelete: (capture: Capture) => void;
}) {
  const capture = index === null ? undefined : captures[index];
  const go = (delta: number) => {
    if (index !== null && captures.length > 1) {
      onIndex((index + delta + captures.length) % captures.length);
    }
  };
  // Setas trocam de captura com o foco em qualquer controle do diálogo.
  const goRef = useRef(go);
  useEffect(() => {
    goRef.current = go;
  });
  const open = capture !== undefined;
  useEffect(() => {
    if (!open) {
      return undefined;
    }
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'ArrowRight' || event.key === 'ArrowLeft') {
        event.preventDefault();
        goRef.current(event.key === 'ArrowRight' ? 1 : -1);
      }
    };
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('keydown', onKeyDown);
    };
  }, [open]);
  const label = capture?.caption ?? (capture ? formatPartialDate(capture.takenOn) : '');
  return (
    <Dialog
      open={capture !== undefined}
      onClose={onClose}
      title={label || 'Captura'}
      description={
        capture && index !== null
          ? `${String(index + 1)} de ${String(captures.length)} · ${formatPartialDate(capture.takenOn)}`
          : undefined
      }
      className="max-w-5xl"
    >
      {capture && (
        <div className="flex flex-col gap-4">
          <img
            src={capture.url ?? capture.thumbUrl ?? undefined}
            alt={capture.caption ?? `Captura de ${formatPartialDate(capture.takenOn)}`}
            className="max-h-[70dvh] w-full rounded-lg bg-black object-contain"
          />
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex gap-2">
              <Button
                variant="secondary"
                size="sm"
                disabled={captures.length < 2}
                onClick={() => {
                  go(-1);
                }}
              >
                ← Anterior
              </Button>
              <Button
                variant="secondary"
                size="sm"
                disabled={captures.length < 2}
                onClick={() => {
                  go(1);
                }}
              >
                Próxima →
              </Button>
            </div>
            <div className="flex gap-2">
              <Button
                variant="ghost"
                size="sm"
                onClick={() => {
                  onEdit(capture);
                }}
              >
                Editar
              </Button>
              <Button
                variant="ghost"
                size="sm"
                onClick={() => {
                  onDelete(capture);
                }}
              >
                Apagar
              </Button>
            </div>
          </div>
        </div>
      )}
    </Dialog>
  );
}

/** Aba Capturas (doc 06 §6): só as enviadas pelo usuário, nos jogos dele. */
export function CapturesTab({ item }: { item: LibraryItem }) {
  const inputId = useId();
  const { media } = useDependencies();
  const journey = useJourney(item.userGameId);
  const trash = useTrashCapture(item.userGameId);
  const fileInput = useRef<HTMLInputElement>(null);
  const [fileError, setFileError] = useState<string>();
  const [preparing, setPreparing] = useState(false);
  const [prepared, setPrepared] = useState<{ upload: CaptureUpload; preview: string }>();
  const [editing, setEditing] = useState<Capture>();
  const [viewing, setViewing] = useState<number | null>(null);

  // A prévia local é liberada quando sai de uso.
  useEffect(
    () => () => {
      if (prepared) {
        URL.revokeObjectURL(prepared.preview);
      }
    },
    [prepared],
  );

  if (journey.isPending) {
    return <Skeleton className="h-48 w-full" />;
  }
  if (journey.isError) {
    return (
      <EmptyState
        title="Não foi possível carregar as capturas"
        description="Verifique a conexão e tente de novo."
        action={
          <Button variant="secondary" onClick={() => void journey.refetch()}>
            Tentar de novo
          </Button>
        }
      />
    );
  }
  const captures = journey.data.captures;

  const choose = async (file: File | undefined) => {
    setFileError(undefined);
    if (!file) {
      return;
    }
    const error = captureFileError(file);
    if (error) {
      setFileError(error);
      return;
    }
    setPreparing(true);
    try {
      const upload = await media.prepareCapture(file);
      setPrepared({ upload, preview: URL.createObjectURL(upload.thumbnail ?? upload.image) });
    } catch {
      setFileError('Não foi possível ler esta imagem. Tente outra.');
    } finally {
      setPreparing(false);
      if (fileInput.current) {
        fileInput.current.value = '';
      }
    }
  };

  return (
    <div className="flex flex-col gap-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-muted">
          {captures.length === 0
            ? 'Seus registros em gameplay, só os que você envia.'
            : captures.length === 1
              ? '1 captura.'
              : `${String(captures.length)} capturas.`}
        </p>
        <div className="flex flex-col items-end gap-1">
          <label
            htmlFor={inputId}
            className="inline-flex h-10 cursor-pointer items-center rounded-md bg-accent px-4 font-medium text-on-accent hover:bg-accent-hover has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-accent"
          >
            {preparing ? 'Preparando…' : 'Enviar captura'}
            <input
              ref={fileInput}
              id={inputId}
              type="file"
              accept="image/jpeg,image/png,image/webp"
              className="sr-only"
              aria-describedby={fileError ? `${inputId}-erro` : `${inputId}-dica`}
              disabled={preparing}
              onChange={(event) => void choose(event.target.files?.[0])}
            />
          </label>
          <p id={`${inputId}-dica`} className="text-xs text-muted">
            JPEG, PNG ou WebP, até 10 MB.
          </p>
          {fileError && (
            <p id={`${inputId}-erro`} role="alert" className="text-sm text-danger">
              {fileError}
            </p>
          )}
        </div>
      </div>

      {captures.length === 0 ? (
        <EmptyState
          title="Nenhuma captura ainda"
          description="Aquele print do chefe final, a paisagem, o bug engraçado: envie e ele fica na jornada deste jogo."
        />
      ) : (
        <ul
          aria-label="Galeria de capturas"
          className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4 2xl:grid-cols-5 3xl:grid-cols-6"
        >
          {captures.map((capture, index) => (
            <li key={capture.id}>
              <button
                type="button"
                className="group block w-full overflow-hidden rounded-lg border border-border bg-surface text-left focus-visible:outline-2 focus-visible:outline-accent"
                aria-label={`Ampliar ${capture.caption ?? `captura de ${formatPartialDate(capture.takenOn)}`}`}
                onClick={() => {
                  setViewing(index);
                }}
              >
                {capture.thumbUrl ? (
                  <img
                    src={capture.thumbUrl}
                    alt=""
                    loading="lazy"
                    decoding="async"
                    className="aspect-video w-full object-cover transition-transform group-hover:scale-105"
                  />
                ) : (
                  <span className="flex aspect-video items-center justify-center text-sm text-muted">
                    Imagem indisponível
                  </span>
                )}
                <span className="block truncate px-2 py-1.5 text-xs text-muted">
                  {capture.caption ?? formatPartialDate(capture.takenOn)}
                </span>
              </button>
            </li>
          ))}
        </ul>
      )}

      <Lightbox
        captures={captures}
        index={viewing}
        onIndex={setViewing}
        onClose={() => {
          setViewing(null);
        }}
        onEdit={(capture) => {
          setViewing(null);
          setEditing(capture);
        }}
        onDelete={(capture) => {
          setViewing(null);
          trash.mutate(capture.id);
        }}
      />
      <CaptureDialog
        key={prepared?.preview ?? editing?.id ?? 'fechado'}
        item={item}
        journey={journey.data}
        open={prepared !== undefined || editing !== undefined}
        prepared={prepared}
        capture={editing}
        onClose={() => {
          setPrepared(undefined);
          setEditing(undefined);
        }}
      />
    </div>
  );
}
