import { useMutation, useQueryClient } from '@tanstack/react-query';

import type { EventPrize } from '../../domain/wardrobe/wardrobe';
import { useToast } from '../../shared/ui/toast-context';
import { accountKeys, useAccount, useCurrentUserId } from '../account/account-queries';
import { useMyLook } from '../companions/use-companions';
import { useDependencies } from '../core/dependencies-context';
import { bestOfEach, dressed, type GiftOwner } from './items';

/** Quem está abrindo: nome, foto e personagem. */
export function useGiftOwner(): GiftOwner {
  const profile = useAccount().data?.profile;
  const look = useMyLook();
  return {
    displayName: profile?.displayName ?? 'Guardião',
    avatarPath: profile?.avatarPath ?? null,
    look,
  };
}

/** "Usar tudo agora": veste, chama o mascote, emoldura, troca o banner e o título, e arruma a sala. */
export function useWearGift() {
  const { progress, companions } = useDependencies();
  const { look } = useGiftOwner();
  const userId = useCurrentUserId();
  const queryClient = useQueryClient();
  const toast = useToast();
  return useMutation({
    mutationFn: async (prizes: readonly EventPrize[]) => {
      await Promise.all([
        companions.setLook(null, dressed(look, prizes)),
        ...bestOfEach(prizes).map(({ id, type }) => {
          switch (type) {
            case 'TITLE':
            case 'AVATAR_BORDER':
            case 'PROFILE_BANNER':
              return progress.equipReward(type, id);
            case 'ROOM_DECOR':
              return progress.setRoomDecor(id);
            default:
              return Promise.resolve();
          }
        }),
      ]);
    },
    onError: () => {
      toast.show({
        tone: 'error',
        title: 'Nem tudo entrou no lugar.',
        description: 'Os itens são seus. Tente de novo ou use um a um no guarda-roupa.',
      });
    },
    onSettled: () => queryClient.invalidateQueries({ queryKey: accountKeys.account(userId) }),
  });
}
