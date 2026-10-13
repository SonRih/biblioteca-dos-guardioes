import { useState } from 'react';

import { nextSecondarySlot, type LibraryItem } from '../../../domain/library/library';
import { toPartialDate } from '../../../domain/library/schemas';
import { HOLD_REASONS, type HoldReason } from '../../../domain/library/types';
import { Button } from '../../../shared/ui/Button';
import { Dialog } from '../../../shared/ui/Dialog';
import { TextField } from '../../../shared/ui/Field';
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
  const [year, setYear] = useState('');
  const [yearError, setYearError] = useState<string>();
  const library = useMyLibrary();
  const changeStatus = useChangeStatus();
  const complete = useCompleteGame();
  const toggleFavorite = useToggleFavorite();
  const setFeatured = useSetFeatured();
  const trash = useTrashGame();

  const close = () => {
    setView('menu');
    setYear('');
    setYearError(undefined);
    onClose();
  };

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
                    changeStatus.mutate({ item, status: 'PLAYING', holdReason: null });
                    close();
                  }}
                >
                  {item.status === 'COMPLETED' ? 'Jogar de novo' : 'Jogando'}
                </Button>
              )}
              {item.status !== 'BACKLOG' && (
                <Button
                  variant="secondary"
                  onClick={() => {
                    changeStatus.mutate({ item, status: 'BACKLOG', holdReason: null });
                    close();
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
                changeStatus.mutate({ item, status: 'ON_HOLD', holdReason: reason });
                close();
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
            const value = year.trim();
            if (value && !/^\d{4}$/.test(value)) {
              setYearError('Use um ano com 4 dígitos ou deixe em branco.');
              return;
            }
            complete.mutate({ item, completedOn: toPartialDate(value, '') });
            close();
          }}
        >
          <p className="text-sm text-muted">
            Conclusão é o que você considera zerar, independente de conquistas. Cada conclusão fica
            guardada, inclusive as de replays.
          </p>
          <TextField
            label="Ano da conclusão (opcional)"
            name="ano"
            inputMode="numeric"
            maxLength={4}
            hint='Em branco = "não lembro a data". Dá para detalhar depois.'
            value={year}
            error={yearError}
            onChange={(event) => {
              setYear(event.target.value);
              setYearError(undefined);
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
                changeStatus.mutate({ item, status: 'DROPPED', holdReason: null });
                close();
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
