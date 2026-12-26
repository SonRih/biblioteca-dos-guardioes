import { useState } from 'react';
import { Link, useSearchParams } from 'react-router';

import { onSale, withAutoPrice } from '../../domain/prices/wishlist-prices';
import {
  formValuesOf,
  inRange,
  isUpcoming,
  sortWishlist,
  WISHLIST_SORTS,
  type WishlistItem,
  type WishlistSort,
} from '../../domain/wishlist/wishlist';
import desejo from '../../shared/arte/desejo.webp';
import { Button } from '../../shared/ui/Button';
import { Dialog } from '../../shared/ui/Dialog';
import { EmptyState } from '../../shared/ui/EmptyState';
import { PageHeader } from '../../shared/ui/PageHeader';
import { Select } from '../../shared/ui/Select';
import { Skeleton } from '../../shared/ui/Skeleton';
import { useUserClock } from '../journey/use-journey';
import { PriceAttribution, RefreshNote } from '../prices/PriceAttribution';
import { useCatalogPrices, usePriceRefresh } from '../prices/use-prices';
import { PurchasedRow, WishlistCard, WishlistForm } from './components';
import { useUpdateWishlistItem, useWishlist } from './use-wishlist';

const SORT_LABELS: Record<WishlistSort, string> = {
  prioridade: 'Prioridade',
  faixa: 'Mais perto da faixa',
  lancamento: 'Lançamento',
};

function EditDialog({ item, onClose }: { item: WishlistItem; onClose: () => void }) {
  const update = useUpdateWishlistItem();
  const initial = formValuesOf(item);
  return (
    <Dialog open onClose={onClose} title={`Editar ${item.title}`}>
      <WishlistForm
        initial={initial}
        submitLabel="Salvar"
        pending={update.isPending}
        error={update.error}
        onCancel={onClose}
        onSubmit={(input, values) => {
          update.mutate(
            {
              itemId: item.id,
              input,
              priceChecked: values.currentPrice !== initial.currentPrice,
            },
            { onSuccess: onClose },
          );
        }}
      />
    </Dialog>
  );
}

/**
 * Wishlist (Fase 7B, ADR-034/048): faixa que você aceita pagar, preços que
 * você viu, "Na sua faixa!", próximos lançamentos e "Comprei". Desde a Fase 14C
 * o preço atual e o menor histórico vêm sozinhos do catálogo (Steam e
 * IsThereAnyDeal); o que foi digitado continua valendo quando não há preço automático.
 */
export function WishlistPage() {
  const wishlist = useWishlist();
  const { today } = useUserClock();
  const [params, setParams] = useSearchParams();
  const [editing, setEditing] = useState<WishlistItem | null>(null);
  const refresh = usePriceRefresh('wishlist', true);
  const catalog = useCatalogPrices(wishlist.data?.map((item) => item.gameId) ?? []);
  const ordem = params.get('ordem');
  const sort: WishlistSort = WISHLIST_SORTS.includes(ordem as WishlistSort)
    ? (ordem as WishlistSort)
    : 'prioridade';

  if (wishlist.isPending) {
    return (
      <div aria-busy="true" aria-label="Carregando a wishlist" className="flex flex-col gap-4">
        <Skeleton className="h-10 w-48" />
        <Skeleton className="h-40" />
      </div>
    );
  }
  if (wishlist.isError) {
    return (
      <EmptyState
        title="Não foi possível carregar a wishlist"
        description="Verifique a conexão e tente de novo."
        action={
          <Button variant="secondary" onClick={() => void wishlist.refetch()}>
            Tentar de novo
          </Button>
        }
      />
    );
  }

  const promocao = params.get('promocao') === '1';
  const priced = wishlist.data.map((item) => withAutoPrice(item, catalog.data?.[item.gameId]));
  const active = priced.filter((item) => !item.converted);
  const purchased = priced.filter((item) => item.converted);
  const onSaleCount = active.filter((item) => onSale(item)).length;
  const shown = promocao ? active.filter((item) => onSale(item)) : active;
  const upcoming = sortWishlist(
    shown.filter((item) => isUpcoming(item.firstRelease, today)),
    'lancamento',
  );
  const sorted = sortWishlist(
    shown.filter((item) => !isUpcoming(item.firstRelease, today)),
    sort,
  );
  const matches = active.filter((item) => inRange(item)).length;

  return (
    <div className="flex flex-col gap-8">
      <PageHeader
        title="Wishlist"
        description={
          active.length === 0
            ? 'Os jogos que você quer, com a faixa de preço que aceita pagar.'
            : `${String(active.length)} ${active.length === 1 ? 'jogo' : 'jogos'}${matches > 0 ? `, ${String(matches)} na sua faixa` : ''}.`
        }
      >
        <Button
          variant="secondary"
          disabled={refresh.state.running}
          onClick={() => {
            void refresh.refresh(true);
          }}
        >
          Atualizar preços
        </Button>
        <Link
          to="/wishlist/adicionar"
          className="rounded-md bg-accent px-4 py-2 font-medium text-on-accent hover:bg-accent-hover"
        >
          Adicionar à wishlist
        </Link>
      </PageHeader>
      <RefreshNote {...refresh.state} />

      {active.length === 0 && (
        <EmptyState
          art={desejo}
          title="Qual é o próximo da lista?"
          description="Diga até quanto aceita pagar. O app acompanha o preço na Steam e em outras lojas e avisa aqui quando chegar na sua faixa."
          action={
            <Link to="/wishlist/adicionar" className="text-accent hover:underline tap">
              Escolher um jogo
            </Link>
          }
        />
      )}

      {upcoming.length > 0 && (
        <section aria-labelledby="titulo-proximos" className="flex flex-col gap-3">
          <h2 id="titulo-proximos" className="font-display text-xl">
            Próximos lançamentos
          </h2>
          <div className="grid gap-4 lg:grid-cols-2">
            {upcoming.map((item) => (
              <WishlistCard
                key={item.id}
                item={item}
                today={today}
                onEdit={() => {
                  setEditing(item);
                }}
              />
            ))}
          </div>
        </section>
      )}

      {sorted.length > 0 && (
        <section aria-labelledby="titulo-desejados" className="flex flex-col gap-3">
          <div className="flex flex-wrap items-end justify-between gap-3">
            <h2 id="titulo-desejados" className="font-display text-xl">
              Desejados
            </h2>
            <div className="flex flex-wrap items-center gap-4">
              <label className="flex items-center gap-2 text-sm">
                <input
                  type="checkbox"
                  checked={promocao}
                  onChange={(event) => {
                    const next = new URLSearchParams(params);
                    if (event.target.checked) {
                      next.set('promocao', '1');
                    } else {
                      next.delete('promocao');
                    }
                    setParams(next, { replace: true });
                  }}
                />
                <span>Em promoção ({String(onSaleCount)})</span>
              </label>
              <label className="flex items-center gap-2 text-sm">
                <span className="whitespace-nowrap text-muted">Ordenar por</span>
                <Select
                  value={sort}
                  onChange={(event) => {
                    const next = new URLSearchParams(params);
                    next.set('ordem', event.target.value);
                    setParams(next, { replace: true });
                  }}
                >
                  {WISHLIST_SORTS.map((option) => (
                    <option key={option} value={option}>
                      {SORT_LABELS[option]}
                    </option>
                  ))}
                </Select>
              </label>
            </div>
          </div>
          <div className="grid gap-4 lg:grid-cols-2">
            {sorted.map((item) => (
              <WishlistCard
                key={item.id}
                item={item}
                today={today}
                onEdit={() => {
                  setEditing(item);
                }}
              />
            ))}
          </div>
        </section>
      )}

      {promocao && sorted.length === 0 && upcoming.length === 0 && (
        <p className="text-muted">Nenhum jogo da wishlist está em promoção agora.</p>
      )}

      {catalog.data && Object.values(catalog.data).some((price) => price.best ?? price.low) && (
        <PriceAttribution />
      )}

      {purchased.length > 0 && (
        <section aria-labelledby="titulo-comprados" className="flex flex-col gap-3">
          <h2 id="titulo-comprados" className="font-display text-xl">
            Comprados
          </h2>
          <ul className="flex flex-col gap-2 rounded-xl border border-border bg-surface p-4">
            {purchased.map((item) => (
              <PurchasedRow key={item.id} item={item} />
            ))}
          </ul>
        </section>
      )}

      {editing && (
        <EditDialog
          item={editing}
          onClose={() => {
            setEditing(null);
          }}
        />
      )}
    </div>
  );
}
