import { useState } from 'react';

import { nextSecondarySlot, type LibraryItem } from '../../../domain/library/library';
import {
  partialDateFromParts,
  todayParts,
  type PartialDateParts,
} from '../../../domain/journey/dates';
import { HOLD_REASONS, type HoldReason, type PartialDate } from '../../../domain/library/types';
import { formatPartialDate } from '../../../shared/format';
import { Button } from '../../../shared/ui/Button';
import { Dialog } from '../../../shared/ui/Dialog';
import { PartialDateField } from '../../journey/components/PartialDateField';
import { useUserClock } from '../../journey/use-journey';
import { SegmentedControl } from '../../../shared/ui/SegmentedControl';
import { HOLD_REASON_LABELS, STATUS_LABELS } from '../labels';
import {
  useChangeStatus,
  useCompleteGame,
  useMyLibrary,
  useSetFeatured,
  useToggleFavorite,
  useTrashGame,
} from '../use-library';

type View = 'menu' | 'pause' | 'complete' | 'drop';

const PAUSE_OPTIONS = HOLD_REASONS.map((reason) => ({
  value: reason,
  label: HOLD_REASON_LABELS[reason],
}));

interface GameActionsDialogProps {
  item: LibraryItem;
  open: boolean;
  onClose: () => void;
}

/** Ações rápidas de um jogo (doc 03, doc 06 §1): o usuário declara, nada é inferido. */
export function GameActionsDialog({ item, open, onClose }: GameActionsDialogProps) {
  const [view, setView] = useState<View>('menu');
  const [reason, setReason] = useState<HoldReason>('WAITING_GROUP');
  const { today } = useUserClock();
  // Data do fato das mudanças de status: nula = hoje (padrão).
  const [when, setWhen] = useState<PartialDateParts | null>(null);
  const [completedOn, setCompletedOn] = useState<PartialDateParts | null>(null);
  const [dateError, setDateError] = useState<string>();
  const library = useMyLibrary();
  const changeStatus = useChangeStatus();
  const complete = useCompleteGame();
  const toggleFavorite = useToggleFavorite();
  const setFeatured = useSetFeatured();
  const trash = useTrashGame();

  const close = () => {
    setView('menu');
    setWhen(null);
    setCompletedOn(null);
    setDateError(undefined);
    onClose();
  };

  /** Data do fato escolhida (ou nada = hoje); erro → aviso, nada é enviado. */
  const resolveWhen = (): { ok: true; value: PartialDate | undefined } | { ok: false } => {
    if (!when) {
      return { ok: true, value: undefined };
    }
    const parsed = partialDateFromParts(when, today);
    if (!parsed.ok) {
      setDateError(parsed.error);
      return { ok: false };
    }
    return { ok: true, value: parsed.value };
  };

  const changeTo = (
    status: 'PLAYING' | 'BACKLOG' | 'ON_HOLD' | 'DROPPED',
    holdReason: HoldReason | null,
  ) => {
    const resolved = resolveWhen();
    if (!resolved.ok) {
      return;
    }
    changeStatus.mutate({ item, status, holdReason, when: resolved.value });
    close();
  };

  const whenSummary = (() => {
    if (!when) {
      return 'hoje';
    }
    const parsed = partialDateFromParts(when, today);
    return parsed.ok ? formatPartialDate(parsed.value) : 'data a corrigir';
  })();

  const titles: Record<View, string> = {
    menu: item.title,
    pause: `Pausar ${item.title}`,
    complete: `Concluir ${item.title}`,
    drop: `Abandonar ${item.title}?`,
  };

  return (
    <Dialog
      open={open}
      onClose={close}
      title={titles[view]}
      description={
        view === 'menu'
          ? `${STATUS_LABELS[item.status]}${item.holdReason ? ` · ${HOLD_REASON_LABELS[item.holdReason]}` : ''}`
          : undefined
      }
    >
      {view === 'menu' && (
        <div className="flex flex-col gap-5">
          <section aria-label="Status" className="flex flex-col gap-2">
            <p className="text-sm font-medium">Mudar status</p>
            <div className="grid grid-cols-2 gap-2">
              {item.status !== 'PLAYING' && (
                <Button
                  variant="secondary"
                  onClick={() => {
                    changeTo('PLAYING', null);
                  }}
                >
                  {item.status === 'COMPLETED' ? 'Rejogar' : 'Jogando'}
                </Button>
              )}
              {item.status !== 'BACKLOG' && (
                <Button
                  variant="secondary"
                  onClick={() => {
                    changeTo('BACKLOG', null);
                  }}
                >
                  Na fila
                </Button>
              )}
              <Button
                variant="secondary"
                onClick={() => {
                  setView('pause');
                }}
              >
                {item.status === 'ON_HOLD' ? 'Mudar motivo da pausa…' : 'Pausar…'}
              </Button>
              <Button
                variant="secondary"
                onClick={() => {
                  setCompletedOn(when);
                  setView('complete');
                }}
              >
                {item.status === 'COMPLETED' ? 'Registrar outra conclusão…' : 'Concluir…'}
              </Button>
              {item.status !== 'DROPPED' && (
                <Button
                  variant="ghost"
                  onClick={() => {
                    setView('drop');
                  }}
                >
                  Abandonar…
                </Button>
              )}
            </div>
            <details
              className="rounded-md border border-border px-3 py-2 text-sm"
              open={when !== null}
              onToggle={(event) => {
                if (event.currentTarget.open && !when) {
                  setWhen(todayParts(today));
                }
              }}
            >
              <summary className="cursor-pointer text-muted">
                Quando aconteceu? <span className="text-text">{whenSummary}</span>
              </summary>
              {when && (
                <div className="mt-3 flex flex-col gap-2">
                  <PartialDateField
                    label="Data da mudança"
                    value={when}
                    today={today}
                    error={dateError}
                    onChange={(next) => {
                      setWhen(next);
                      setDateError(undefined);
                    }}
                  />
                  <Button
                    size="sm"
                    variant="ghost"
                    className="self-start"
                    onClick={() => {
                      setWhen(null);
                      setDateError(undefined);
                    }}
                  >
                    Usar hoje
                  </Button>
                </div>
              )}
            </details>
          </section>

          <section aria-label="Destaques e favoritos" className="flex flex-col gap-2">
            <p className="text-sm font-medium">Destaque</p>
            <div className="flex flex-wrap gap-2">
              {item.featuredSlot !== 1 && (
                <Button
                  size="sm"
                  onClick={() => {
                    setFeatured.mutate({ item, slot: 1 });
                    close();
                  }}
                >
                  Definir como jogo principal
                </Button>
              )}
              {(item.featuredSlot === null || item.featuredSlot === 1) && (
                <Button
                  size="sm"
                  variant="secondary"
                  onClick={() => {
                    setFeatured.mutate({ item, slot: nextSecondarySlot(library.data ?? []) });
                    close();
                  }}
                >
                  Destacar como secundário
                </Button>
              )}
              {item.featuredSlot !== null && (
                <Button
                  size="sm"
                  variant="ghost"
                  onClick={() => {
                    setFeatured.mutate({ item, slot: null });
                    close();
                  }}
                >
                  Tirar dos destaques
                </Button>
              )}
              <Button
                size="sm"
                variant="ghost"
                aria-pressed={item.favorite}
                onClick={() => {
                  toggleFavorite.mutate(item);
                  close();
                }}
              >
                {item.favorite ? '★ Tirar dos favoritos' : '☆ Favoritar'}
              </Button>
            </div>
          </section>

          <div className="border-t border-border pt-4">
            <Button
              size="sm"
              variant="danger"
              onClick={() => {
                trash.mutate(item);
                close();
              }}
            >
              Mover para a lixeira
            </Button>
          </div>
        </div>
      )}

      {view === 'pause' && (
        <div className="flex flex-col gap-5">
          <p className="text-sm text-muted">
            Pausa não é abandono: o jogo fica esperando, com o motivo à vista.
          </p>
          <SegmentedControl
            label="Por que pausar?"
            options={PAUSE_OPTIONS}
            value={reason}
            onChange={setReason}
          />
          <div className="flex justify-end gap-2">
            <Button
              variant="ghost"
              onClick={() => {
                setView('menu');
              }}
            >
              Voltar
            </Button>
            <Button
              onClick={() => {
                changeTo('ON_HOLD', reason);
              }}
            >
              Pausar
            </Button>
          </div>
        </div>
      )}

      {view === 'complete' && (
        <form
          noValidate
          className="flex flex-col gap-5"
          onSubmit={(event) => {
            event.preventDefault();
            const parsed = partialDateFromParts(completedOn ?? todayParts(today), today);
            if (!parsed.ok) {
              setDateError(parsed.error);
              return;
            }
            complete.mutate({ item, completedOn: parsed.value });
            close();
          }}
        >
          <p className="text-sm text-muted">
            Conclusão é o que você considera zerar, independente de conquistas. Cada conclusão fica
            guardada, inclusive as de replays. Tipo, modo e com quem jogou ficam na aba Conclusões.
          </p>
          <PartialDateField
            label="Quando você zerou?"
            value={completedOn ?? todayParts(today)}
            today={today}
            error={dateError}
            onChange={(next) => {
              setCompletedOn(next);
              setDateError(undefined);
            }}
          />
          <div className="flex justify-end gap-2">
            <Button
              variant="ghost"
              onClick={() => {
                setView('menu');
              }}
            >
              Voltar
            </Button>
            <Button type="submit">Registrar conclusão</Button>
          </div>
        </form>
      )}

      {view === 'drop' && (
        <div className="flex flex-col gap-5">
          <p className="text-sm text-muted">
            Abandonar é uma decisão sua. Nada aqui é marcado como abandonado por falta de tempo
            jogado. Se for só uma pausa, prefira pausar com o motivo.
          </p>
          <div className="flex flex-wrap justify-end gap-2">
            <Button
              variant="ghost"
              onClick={() => {
                setView('pause');
              }}
            >
              Na verdade, só pausar
            </Button>
            <Button
              variant="danger"
              onClick={() => {
                changeTo('DROPPED', null);
              }}
            >
              Sim, abandonar
            </Button>
          </div>
        </div>
      )}
    </Dialog>
  );
}
