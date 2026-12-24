import { useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';

import { uuidv7 } from '../../../shared/id';
import { Select } from '../../../shared/ui/Select';
import { useToast } from '../../../shared/ui/toast-context';
import { useCurrentUserId } from '../../account/account-queries';
import { collectionsKey, useCollections } from '../../collections/use-collections';
import { useDependencies } from '../../core/dependencies-context';

/** Põe os jogos selecionados numa lista (24/12). Quem já está na lista é pulado. */
export function BatchList({ ids, onDone }: { ids: string[]; onDone: () => void }) {
  const { collections } = useDependencies();
  const userId = useCurrentUserId();
  const queryClient = useQueryClient();
  const toast = useToast();
  const lists = useCollections().data ?? [];
  const [busy, setBusy] = useState(false);

  if (lists.length === 0) {
    return null;
  }
  const add = async (listId: string) => {
    const list = lists.find((item) => item.id === listId);
    if (!list) return;
    const missing = ids.filter((id) => !list.userGameIds.includes(id));
    setBusy(true);
    let added = 0;
    try {
      // Um por vez: a ordem da seleção vira a ordem na lista.
      for (const id of missing) {
        await collections.addGame(listId, id, uuidv7());
        added += 1;
      }
      toast.show({
        tone: 'success',
        title: `${String(added)} ${added === 1 ? 'jogo entrou' : 'jogos entraram'} em "${list.name}".`,
        ...(added < ids.length && { description: 'O resto já estava na lista.' }),
      });
      onDone();
    } catch {
      toast.show({
        tone: 'error',
        title: 'Não foi possível terminar.',
        description: `${String(added)} de ${String(missing.length)} entraram na lista. Tente de novo: os que já entraram são pulados.`,
      });
    } finally {
      setBusy(false);
      await queryClient.invalidateQueries({ queryKey: collectionsKey(userId) });
    }
  };

  return (
    <Select
      aria-label="Adicionar os selecionados a uma lista"
      value=""
      disabled={busy || ids.length === 0}
      onChange={(event) => void add(event.target.value)}
      className="h-9 w-52"
    >
      <option value="">{busy ? 'Adicionando…' : 'Adicionar à lista…'}</option>
      {lists.map((list) => (
        <option key={list.id} value={list.id}>
          {list.name}
        </option>
      ))}
    </Select>
  );
}
