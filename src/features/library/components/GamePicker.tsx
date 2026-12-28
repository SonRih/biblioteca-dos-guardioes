import { useMutation } from '@tanstack/react-query';
import { useState } from 'react';

import { resolveExternalGame } from '../../../application/catalog/external-game';
import { FormError } from '../../../shared/ui/FormError';
import { useDependencies } from '../../core/dependencies-context';
import { GameSearchPanel } from './GameSearchPanel';

export interface PickedGame {
  gameId: string;
  title: string;
  /** Nulo quando a pessoa ainda não tem o jogo. */
  userGameId: string | null;
}

/** Busca qualquer jogo, da biblioteca ou não, e devolve o do catálogo (franquias e listas, ADR-113). */
export function GamePicker({
  actionLabel,
  onPick,
}: {
  actionLabel: string;
  onPick: (game: PickedGame) => Promise<unknown>;
}) {
  const { catalog } = useDependencies();
  const [query, setQuery] = useState('');
  const pick = useMutation({
    mutationFn: async (load: () => Promise<PickedGame>) => onPick(await load()),
  });
  return (
    <div className="flex flex-col gap-3">
      <FormError
        message={pick.isError ? 'Não consegui adicionar este jogo. Tente de novo.' : null}
      />
      <GameSearchPanel
        query={query}
        onQuery={setQuery}
        allowOwned
        actionLabel={actionLabel}
        onChoose={(game) => {
          pick.mutate(() =>
            Promise.resolve({ gameId: game.id, title: game.title, userGameId: game.userGameId }),
          );
        }}
        onChooseExternal={(candidate) => {
          pick.mutate(async () => ({
            ...(await resolveExternalGame(catalog, candidate)),
            title: candidate.title,
          }));
        }}
      />
      {pick.isPending && (
        <p role="status" className="text-sm text-muted">
          Adicionando…
        </p>
      )}
    </div>
  );
}
