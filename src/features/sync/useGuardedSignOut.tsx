import { useMutation } from '@tanstack/react-query';
import { useState, type ReactNode } from 'react';

import { Button } from '../../shared/ui/Button';
import { Dialog } from '../../shared/ui/Dialog';
import { useToast } from '../../shared/ui/toast-context';
import { authErrorMessage } from '../auth/messages';
import { useDependencies } from '../core/dependencies-context';
import { changesLabel } from './use-sync';

/**
 * Sair com a fila offline em mente (ADR-058): sem pendências, limpa os dados locais
 * deste aparelho e sai. Com pendências, avisa "N alterações ainda não foram enviadas" e
 * oferece "Enviar agora" ou "Sair e descartar".
 */
export function useGuardedSignOut() {
  const { auth, sync } = useDependencies();
  const toast = useToast();
  const [scope, setScope] = useState<'local' | 'global' | null>(null);
  const [unsent, setUnsent] = useState(0);
  const [sending, setSending] = useState(false);

  const leave = useMutation({
    mutationFn: async (target: 'local' | 'global') => {
      await sync.clearLocalData();
      await auth.signOut(target);
    },
    onError: (error) => {
      toast.show({
        tone: 'error',
        title: 'Não foi possível sair.',
        description: authErrorMessage(error),
      });
    },
  });

  const countUnsent = () => {
    const snapshot = sync.getSnapshot();
    return snapshot.pending + snapshot.failed + snapshot.conflicts;
  };

  const start = (target: 'local' | 'global' = 'local') => {
    const count = countUnsent();
    if (count === 0) {
      leave.mutate(target);
      return;
    }
    setUnsent(count);
    setScope(target);
  };

  const sendNow = async () => {
    setSending(true);
    try {
      await sync.syncNow();
    } finally {
      setSending(false);
    }
    const left = countUnsent();
    if (left === 0 && scope) {
      setScope(null);
      leave.mutate(scope);
    } else {
      setUnsent(left);
    }
  };

  const discardAndLeave = async () => {
    if (!scope) return;
    await sync.discardAll();
    const target = scope;
    setScope(null);
    leave.mutate(target);
  };

  const online = sync.getSnapshot().online;
  const dialog: ReactNode = (
    <Dialog
      open={scope !== null}
      onClose={() => {
        setScope(null);
      }}
      title="Há alterações não enviadas"
      description={`${changesLabel(unsent)} ainda ${unsent === 1 ? 'não foi enviada' : 'não foram enviadas'} deste aparelho. Se você sair e descartar, elas se perdem.`}
    >
      <div className="flex flex-col gap-3">
        {online ? (
          <Button
            loading={sending}
            onClick={() => {
              void sendNow();
            }}
          >
            Enviar agora
          </Button>
        ) : (
          <p className="text-sm text-muted">
            Sem conexão no momento. Conecte-se para enviar, ou saia e descarte.
          </p>
        )}
        <Button
          variant="danger"
          onClick={() => {
            void discardAndLeave();
          }}
        >
          Sair e descartar
        </Button>
        <Button
          variant="ghost"
          onClick={() => {
            setScope(null);
          }}
        >
          Cancelar
        </Button>
      </div>
    </Dialog>
  );

  return { start, dialog, pending: leave.isPending };
}
