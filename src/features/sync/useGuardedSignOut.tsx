import { useMutation } from '@tanstack/react-query';
import { useState, type ReactNode } from 'react';

import { Button } from '../../shared/ui/Button';
import { Dialog } from '../../shared/ui/Dialog';
import { useToast } from '../../shared/ui/toast-context';
import { authErrorMessage } from '../auth/messages';
import { useDependencies } from '../core/dependencies-context';
import { changesLabel } from './use-sync';

/**
 * Sair com confirmação (Fase 13A): "Sair deste aparelho", "Sair de todos os aparelhos" ou
 * Cancelar. Com a fila offline em mente (ADR-058): sem pendências, limpa os dados locais
 * deste aparelho e sai. Com pendências, a confirmação já avisa e, ao escolher, oferece
 * "Enviar agora" ou "Sair e descartar".
 */
export function useGuardedSignOut() {
  const { auth, sync } = useDependencies();
  const toast = useToast();
  const [confirming, setConfirming] = useState(false);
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

  const start = () => {
    setConfirming(true);
  };

  const choose = (target: 'local' | 'global') => {
    setConfirming(false);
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
  const waiting = confirming ? countUnsent() : 0;
  const dialog: ReactNode = (
    <>
      <Dialog
        open={confirming}
        onClose={() => {
          setConfirming(false);
        }}
        title="Sair da conta?"
        description="Escolha onde encerrar o acesso."
      >
        <div className="flex flex-col gap-3">
          {waiting > 0 && (
            <p
              role="note"
              className="rounded-md border border-accent/50 bg-accent/10 px-3 py-2 text-sm"
            >
              {changesLabel(waiting)} deste aparelho{' '}
              {waiting === 1 ? 'ainda não foi enviada' : 'ainda não foram enviadas'}. Você poderá
              enviar antes de sair.
            </p>
          )}
          <Button
            variant="secondary"
            onClick={() => {
              choose('local');
            }}
          >
            Sair deste aparelho
          </Button>
          <Button
            variant="danger"
            onClick={() => {
              choose('global');
            }}
          >
            Sair de todos os aparelhos
          </Button>
          <Button
            variant="ghost"
            onClick={() => {
              setConfirming(false);
            }}
          >
            Cancelar
          </Button>
        </div>
      </Dialog>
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
    </>
  );

  return { start, dialog, pending: leave.isPending };
}
