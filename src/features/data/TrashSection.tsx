import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import { daysUntil, type TrashBatch } from '../../domain/data/types';
import { Button } from '../../shared/ui/Button';
import { FormError } from '../../shared/ui/FormError';
import { Skeleton } from '../../shared/ui/Skeleton';
import { useToast } from '../../shared/ui/toast-context';
import { useCurrentUserId } from '../account/account-queries';
import { useDependencies } from '../core/dependencies-context';
import { SettingsSection } from '../settings/SettingsSection';
import { dataErrorMessage, TRASH_ENTITY_LABELS } from './messages';

const dateFormat = new Intl.DateTimeFormat('pt-BR', { dateStyle: 'medium' });

function remainingText(batch: TrashBatch, now: Date): string {
  const days = daysUntil(batch.expiresAt, now);
  if (days === 0) {
    return 'Some hoje';
  }
  return days === 1 ? 'Falta 1 dia' : `Faltam ${String(days)} dias`;
}

/** Lixeira (ADR-019): o que foi apagado nos últimos 30 dias, por lote. */
export function TrashSection() {
  const { data } = useDependencies();
  const userId = useCurrentUserId();
  const queryClient = useQueryClient();
  const toast = useToast();
  const trash = useQuery({ queryKey: ['trash', userId], queryFn: () => data.listTrash() });

  const restore = useMutation({
    mutationFn: (batchId: string) => data.restoreBatch(batchId),
    onSuccess: async (count) => {
      // Restaurar muda biblioteca, jornada e estatísticas: tudo do usuário é recarregado.
      await queryClient.invalidateQueries();
      toast.show({
        tone: 'success',
        title: count === 1 ? 'Item restaurado.' : `${String(count)} itens restaurados.`,
      });
    },
  });
  const now = new Date();

  return (
    <SettingsSection
      title="Lixeira"
      description="O que você apaga fica aqui por 30 dias e pode ser restaurado. Depois disso, sai de vez, inclusive as imagens."
    >
      {trash.isPending && (
        <div aria-busy="true">
          <p className="sr-only">Carregando a lixeira</p>
          <Skeleton className="h-16" />
        </div>
      )}
      {trash.isError && <FormError message={dataErrorMessage(trash.error)} />}
      {trash.data?.length === 0 && <p className="text-muted">A lixeira está vazia.</p>}
      {trash.data && trash.data.length > 0 && (
        <ul className="flex flex-col divide-y divide-border">
          {trash.data.map((batch) => (
            <li
              key={batch.batchId}
              className="flex flex-col gap-2 py-3 sm:flex-row sm:items-center sm:justify-between"
            >
              <div>
                <p className="font-medium">
                  {TRASH_ENTITY_LABELS[batch.entity]} · {batch.gameTitle}
                </p>
                <p className="text-sm text-muted">
                  Apagado em {dateFormat.format(new Date(batch.deletedAt))}
                  {batch.itemCount > 1 && ` · ${String(batch.itemCount)} itens juntos`} ·{' '}
                  <span className="text-accent">{remainingText(batch, now)}</span>
                </p>
              </div>
              <Button
                variant="secondary"
                size="sm"
                loading={restore.isPending && restore.variables === batch.batchId}
                onClick={() => {
                  restore.mutate(batch.batchId);
                }}
              >
                Restaurar
              </Button>
            </li>
          ))}
        </ul>
      )}
      <FormError message={restore.isError ? dataErrorMessage(restore.error) : null} />
    </SettingsSection>
  );
}
