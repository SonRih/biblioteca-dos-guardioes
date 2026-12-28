import { useEffect, useState } from 'react';

import type { OutboxItem } from '../../domain/sync/types';
import { Button } from '../../shared/ui/Button';
import { Dialog } from '../../shared/ui/Dialog';
import { useDependencies } from '../core/dependencies-context';
import { SettingsSection } from '../settings/SettingsSection';
import { ConflictCard } from './ConflictNotice';
import { formatBytes, formatCachedAt } from './format';
import { changesLabel, useOutboxItems, useSyncSnapshot } from './use-sync';

const STATE_TEXT: Record<OutboxItem['state'], string> = {
  PENDING: 'Salvo neste aparelho — aguardando envio',
  SYNCING: 'Enviando…',
  RETRYING: 'Sem resposta do servidor — nova tentativa em breve',
  FAILED: 'Não foi enviada',
  CONFLICT: 'Precisa de você',
};

function QueueItem({ item }: { item: OutboxItem }) {
  const { sync } = useDependencies();
  return (
    <li className="flex flex-col gap-2 py-3">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <span>{item.label}</span>
        <span className="text-xs text-muted">{STATE_TEXT[item.state]}</span>
      </div>
      {item.state === 'FAILED' && (
        <>
          {item.error && <p className="text-sm text-danger">{item.error}</p>}
          <div className="flex flex-wrap gap-2">
            <Button
              size="sm"
              variant="secondary"
              onClick={() => {
                void sync.retry(item.id);
              }}
            >
              Tentar de novo
            </Button>
            <Button
              size="sm"
              variant="ghost"
              onClick={() => {
                void sync.discard(item.id);
              }}
            >
              Descartar
            </Button>
          </div>
        </>
      )}
      {(item.state === 'PENDING' || item.state === 'RETRYING') && (
        <div>
          <Button
            size="sm"
            variant="ghost"
            onClick={() => {
              void sync.discard(item.id);
            }}
          >
            Descartar esta alteração
          </Button>
        </div>
      )}
    </li>
  );
}

/** Configurações → Sincronização (ADR-058): pendências, falhas, conflitos e espaço no aparelho. */
export function SyncSection() {
  const { sync } = useDependencies();
  const snapshot = useSyncSnapshot();
  const items = useOutboxItems();
  const [space, setSpace] = useState<{ usage: number; quota: number } | null>(null);
  const [confirming, setConfirming] = useState(false);

  useEffect(() => {
    let alive = true;
    void sync.storageEstimate().then((value) => {
      if (alive) setSpace(value);
    });
    return () => {
      alive = false;
    };
  }, [sync, items.length]);

  const conflicts = items.filter((item) => item.state === 'CONFLICT');
  const others = items.filter((item) => item.state !== 'CONFLICT');
  const unsent = items.length;

  return (
    <div id="sincronizacao">
      <SettingsSection
        title="Sincronização"
        description="Dá para usar o app sem internet. O que você mudar fica guardado neste aparelho e vai para a sua conta quando a conexão voltar. XP, medalhas e estatísticas se atualizam depois disso."
      >
        <p role="status">
          {!snapshot.online
            ? 'Sem conexão.'
            : snapshot.syncing
              ? 'Sincronizando…'
              : unsent === 0
                ? 'Tudo salvo na sua conta.'
                : `${changesLabel(unsent)} ${unsent === 1 ? 'ainda precisa' : 'ainda precisam'} ser ${unsent === 1 ? 'enviada' : 'enviadas'}.`}{' '}
          <span className="text-sm text-muted">
            {snapshot.lastSyncAt
              ? `Última vez: ${formatCachedAt(snapshot.lastSyncAt)}.`
              : 'Este aparelho ainda não enviou nada.'}
          </span>
        </p>
        {!snapshot.storageAvailable && (
          <p role="alert" className="mt-2 text-sm text-danger">
            O navegador bloqueou o armazenamento deste site. Sem ele, não dá para trabalhar offline:
            permita o armazenamento nas configurações do navegador.
          </p>
        )}
        {space && space.quota > 0 && (
          <p className="mt-1 text-sm text-muted">
            Espaço do site neste aparelho: {formatBytes(space.usage)} usados de{' '}
            {formatBytes(space.quota)}. Capturas enviadas sem conexão ocupam espaço até o envio.
          </p>
        )}
        <div className="mt-4 flex flex-wrap gap-2">
          <Button
            variant="secondary"
            disabled={!snapshot.online || snapshot.syncing}
            onClick={() => {
              void sync.syncNow();
            }}
          >
            Enviar agora
          </Button>
          {unsent > 0 && (
            <Button
              variant="ghost"
              onClick={() => {
                setConfirming(true);
              }}
            >
              Descartar tudo o que não foi enviado
            </Button>
          )}
        </div>

        {conflicts.length > 0 && (
          <div className="mt-6 flex flex-col gap-3">
            {conflicts.map((item) => (
              <ConflictCard key={item.id} item={item} />
            ))}
          </div>
        )}
        {others.length > 0 && (
          <ul className="mt-4 flex flex-col divide-y divide-border" aria-label="Fila de envio">
            {others.map((item) => (
              <QueueItem key={item.id} item={item} />
            ))}
          </ul>
        )}
      </SettingsSection>
      <Dialog
        open={confirming}
        onClose={() => {
          setConfirming(false);
        }}
        title="Descartar o que não foi enviado?"
        description={`${changesLabel(unsent)} ${unsent === 1 ? 'feita' : 'feitas'} só neste aparelho serão perdidas. O que já está no servidor não muda.`}
      >
        <div className="flex flex-col gap-2">
          <Button
            variant="danger"
            onClick={() => {
              void sync.discardAll().then(() => {
                setConfirming(false);
              });
            }}
          >
            Descartar tudo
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
    </div>
  );
}
