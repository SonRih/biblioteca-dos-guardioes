import { useState } from 'react';
import { Link, useNavigate } from 'react-router';

import { resolveExternalGame } from '../../application/catalog/external-game';
import type { ExternalCandidate } from '../../domain/catalog/types';
import type { GameSearchResult } from '../../domain/library/types';
import { formValuesOf } from '../../domain/wishlist/wishlist';
import { Card } from '../../shared/ui/Card';
import { CoverImage } from '../../shared/ui/CoverImage';
import { useDependencies } from '../core/dependencies-context';
import { IgdbAttribution } from '../library/components/ExternalResults';
import { GameSearchPanel } from '../library/components/GameSearchPanel';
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
  const [query, setQuery] = useState('');
  const [chosen, setChosen] = useState<Chosen | null>(null);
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
        <h1 id="titulo-adicionar-wishlist" className="font-display text-3xl">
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
        </Card>
      ) : (
        <Card className="flex flex-col gap-4">
          <GameSearchPanel
            query={query}
            onQuery={setQuery}
            onChoose={(game) => {
              setChosen({ kind: 'existing', game });
            }}
            onChooseExternal={(candidate) => {
              setChosen({ kind: 'external', candidate });
            }}
          />
        </Card>
      )}
    </section>
  );
}
