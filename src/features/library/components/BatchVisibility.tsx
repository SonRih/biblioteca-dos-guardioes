import { useState } from 'react';

import { VISIBILITIES, type Visibility } from '../../../domain/account/types';
import { Button } from '../../../shared/ui/Button';
import { Dialog } from '../../../shared/ui/Dialog';
import { FormError } from '../../../shared/ui/FormError';
import { useToast } from '../../../shared/ui/toast-context';
import { VISIBILITY_LABELS } from '../../account/visibility-labels';
import { useSetGamesVisibility } from '../use-library';

const HINTS: Record<Visibility, string> = {
  PRIVATE: 'Só você vê.',
  FRIENDS: 'Seus amigos veem, se a sua biblioteca no perfil também estiver aberta a eles.',
  PUBLIC: 'Qualquer pessoa vê, se a sua biblioteca no perfil também for pública.',
};

/**
 * Visibilidade em lote (Fase 13.1A): confirma a quantidade antes de mudar. A regra do servidor
 * continua valendo na leitura: vale a mais restritiva entre o jogo e a seção "biblioteca".
 */
export function BatchVisibilityDialog({
  ids,
  open,
  onClose,
  onDone,
}: {
  ids: string[];
  open: boolean;
  onClose: () => void;
  onDone: () => void;
}) {
  const [visibility, setVisibility] = useState<Visibility>('FRIENDS');
  const mutation = useSetGamesVisibility();
  const toast = useToast();
  const total = ids.length;
  const noun = total === 1 ? 'jogo' : 'jogos';

  return (
    <Dialog
      open={open}
      onClose={onClose}
      title="Mudar a visibilidade"
      description={`Isto muda ${String(total)} ${noun} de uma vez. Você pode mudar de novo depois.`}
    >
      <div className="flex flex-col gap-4">
        <div role="radiogroup" aria-label="Nova visibilidade" className="flex flex-col gap-2">
          {VISIBILITIES.map((option) => (
            <label key={option} className="flex items-start gap-2 text-sm">
              <input
                type="radio"
                name="batch-visibility"
                className="mt-1 size-4 accent-accent"
                checked={visibility === option}
                onChange={() => {
                  setVisibility(option);
                }}
              />
              <span>
                <span className="font-medium">{VISIBILITY_LABELS[option]}</span>
                <span className="block text-muted">{HINTS[option]}</span>
              </span>
            </label>
          ))}
        </div>
        <FormError
          message={mutation.isError ? 'Não foi possível mudar agora. Nada foi alterado.' : null}
        />
        <div className="flex flex-wrap justify-end gap-2">
          <Button variant="ghost" onClick={onClose}>
            Cancelar
          </Button>
          <Button
            loading={mutation.isPending}
            onClick={() => {
              mutation.mutate(
                { ids, visibility },
                {
                  onSuccess: (changed) => {
                    toast.show({
                      title: `${String(changed)} ${changed === 1 ? 'jogo agora está' : 'jogos agora estão'} como ${VISIBILITY_LABELS[visibility]}.`,
                      tone: 'success',
                    });
                    onDone();
                  },
                },
              );
            }}
          >
            Mudar {String(total)} {noun} para {VISIBILITY_LABELS[visibility]}
          </Button>
        </div>
      </div>
    </Dialog>
  );
}
