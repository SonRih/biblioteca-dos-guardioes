import { useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router';

import { resolveExternalGame } from '../../application/catalog/external-game';
import type { ExternalCandidate } from '../../domain/catalog/types';
import type { GameSearchResult } from '../../domain/library/types';
import { ownedPlatformNames, ownershipNotice } from '../../domain/library/library';
import { formValuesOf } from '../../domain/wishlist/wishlist';
import { Button } from '../../shared/ui/Button';
import { Card } from '../../shared/ui/Card';
import { CoverImage } from '../../shared/ui/CoverImage';
import { useDependencies } from '../core/dependencies-context';
import { IgdbAttribution } from '../library/components/ExternalResults';
import { GameSearchPanel } from '../library/components/GameSearchPanel';
import { usePlatforms } from '../library/library-queries';
import { useMyLibrary } from '../library/use-library';
import { WishlistForm } from './components';
import { useAddToWishlist } from './use-wishlist';

type Chosen =
  { kind: 'existing'; game: GameSearchResult } | { kind: 'external'; candidate: ExternalCandidate };

/**
 * Adicionar à wishlist (Fase 7B): a mesma busca da biblioteca (catálogo +
 * IGDB, ADR-041) e o formulário de preços manuais (ADR-034).
 */
export function WishlistAddPage() {
  const { catalog } = useDependencies();
  const navigate = useNavigate();
  const add = useAddToWishlist();
  const [params] = useSearchParams();
  const [query, setQuery] = useState(() => params.get('q')?.slice(0, 100) ?? '');
  const [chosen, setChosen] = useState<Chosen | null>(null);
  const [confirmedOwned, setConfirmedOwned] = useState(false);
  const library = useMyLibrary();
  const platforms = usePlatforms();
  const owned =
    chosen && library.data
      ? library.data.find((item) =>
          chosen.kind === 'existing'
            ? item.gameId === chosen.game.id
            : item.userGameId === chosen.candidate.userGameId,
        )
      : undefined;
  const ownedNames = owned
    ? ownedPlatformNames(
        owned,
        new Map((platforms.data ?? []).map((platform) => [platform.id, platform.name])),
      )
    : [];
  const title = chosen
    ? chosen.kind === 'existing'
      ? chosen.game.title
      : chosen.candidate.title
    : '';
  const cover = chosen
    ? chosen.kind === 'existing'
      ? chosen.game.coverUrl
      : chosen.candidate.coverUrl
    : null;

  return (
    <section aria-labelledby="titulo-adicionar-wishlist" className="flex flex-col gap-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 id="titulo-adicionar-wishlist" className="font-display text-3xl sm:text-4xl">
          Adicionar à wishlist
        </h1>
        <Link to="/wishlist" className="text-sm text-muted hover:text-text">
          Voltar para a wishlist
        </Link>
      </div>
      {chosen ? (
        <Card className="flex flex-col gap-5">
          <div className="flex items-center gap-4">
            <CoverImage title={title} url={cover} className="w-16 shrink-0" />
            <div>
              <h2 className="font-display text-xl">{title}</h2>
              {chosen.kind === 'external' && <IgdbAttribution />}
            </div>
          </div>
          {owned && !confirmedOwned ? (
            <div
              role="alert"
              className="flex flex-col gap-3 rounded-lg border border-accent/50 bg-accent/10 p-4"
            >
              <p className="font-medium">{ownershipNotice(ownedNames)}</p>
              <p className="text-sm text-muted">
                Pôr na wishlist mesmo assim é permitido, por exemplo para comprar em outra loja.
              </p>
              <div className="flex flex-wrap justify-end gap-2">
                <Button
                  variant="ghost"
                  onClick={() => {
                    setChosen(null);
                  }}
                >
                  Cancelar
                </Button>
                <Button
                  onClick={() => {
                    setConfirmedOwned(true);
                  }}
                >
                  Adicionar mesmo assim
                </Button>
              </div>
            </div>
          ) : (
            <WishlistForm
              initial={formValuesOf()}
              submitLabel="Adicionar à wishlist"
              pending={add.isPending}
              error={add.error}
              onCancel={() => {
                setChosen(null);
                add.reset();
              }}
              onSubmit={(input) => {
                add.mutate(
                  {
                    title,
                    input,
                    gameId: async () =>
                      chosen.kind === 'existing'
                        ? chosen.game.id
                        : (await resolveExternalGame(catalog, chosen.candidate)).gameId,
                  },
                  { onSuccess: () => void navigate('/wishlist') },
                );
              }}
            />
          )}
        </Card>
      ) : (
        <Card className="flex flex-col gap-4">
          <GameSearchPanel
            query={query}
            onQuery={setQuery}
            allowOwned
            onChoose={(game) => {
              setConfirmedOwned(false);
              setChosen({ kind: 'existing', game });
            }}
            onChooseExternal={(candidate) => {
              setConfirmedOwned(false);
              setChosen({ kind: 'external', candidate });
            }}
          />
        </Card>
      )}
    </section>
  );
}
