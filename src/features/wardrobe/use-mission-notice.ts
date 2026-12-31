import { useEffect, useRef } from 'react';
import { useNavigate } from 'react-router';

import { missions } from '../../domain/wardrobe/wardrobe';
import { useToast } from '../../shared/ui/toast-context';
import { useWardrobe } from '../progress/use-progress';

/**
 * Avisa quando uma missão fica pronta (ADR-125): quem acabou de registrar não precisa abrir o guarda-roupa para saber. A primeira
 * leitura não avisa: ela já estava pronta antes.
 */
export function useMissionNotice() {
  const wardrobe = useWardrobe().data;
  const toast = useToast();
  const navigate = useNavigate();
  const seen = useRef<ReadonlySet<string> | null>(null);
  useEffect(() => {
    if (!wardrobe) return;
    const ready = missions(wardrobe).filter((mission) => mission.ready);
    for (const { id, name } of seen.current ? ready : []) {
      if (seen.current?.has(id)) continue;
      toast.show({
        tone: 'success',
        title: `Missão cumprida: ${name}.`,
        description: 'O prêmio está esperando no guarda-roupa.',
        action: {
          label: 'Resgatar',
          onAction: () => {
            void navigate(`/guarda-roupa#${id}`);
          },
        },
      });
    }
    seen.current = new Set(ready.map(({ id }) => id));
  }, [wardrobe, toast, navigate]);
}
