import { useId } from 'react';

import { priceStoreLabel, type CatalogPrice } from '../../../domain/prices/types';
import { formatMoney } from '../../../domain/purchases/purchases';
import { formatInstantDate, formatLocalDate } from '../../../shared/format';
import type { LibraryItem } from '../../../domain/library/library';
import type { GameDetail } from '../../../domain/game/types';
import { usePlatforms } from '../../library/library-queries';
import { PriceAttribution } from '../../prices/PriceAttribution';
import { useCatalogPrices } from '../../prices/use-prices';

const PRODUCT_NOTICE: Partial<Record<CatalogPrice['appType'], string>> = {
  DEMO: 'Esta entrada é uma demo: ela não entra no valor nem no custo da biblioteca.',
  PROGRAM: 'Este título é um programa, não um jogo: ele não entra no valor nem no custo.',
  DLC: 'Esta entrada é uma DLC.',
  SOUNDTRACK: 'Esta entrada é uma trilha sonora.',
  OTHER: 'Este título não é tratado como jogo na biblioteca.',
};

function Chips({ label, values }: { label: string; values: string[] }) {
  return (
    <div className="flex flex-col gap-1">
      <dt className="text-sm text-muted">{label}</dt>
      <dd>
        {values.length === 0 ? (
          <span className="text-muted">não informado</span>
        ) : (
          <ul className="flex flex-wrap gap-2">
            {values.map((value) => (
              <li key={value} className="rounded-full border border-border px-3 py-0.5 text-sm">
                {value}
              </li>
            ))}
          </ul>
        )}
      </dd>
    </div>
  );
}

/**
 * Dados do jogo na loja (Fase 14D, ADR-069): desenvolvedora, publicadora, onde roda e preço
 * atual/menor histórico, com link oficial. É informação do catálogo: não altera nada do dono.
 * Jogo manual (sem catálogo) não mostra a seção.
 */
export function StoreInfo({ item, detail }: { item: LibraryItem; detail: GameDetail }) {
  const headingId = useId();
  const prices = useCatalogPrices(item.isManual ? [] : [item.gameId]);
  const platforms = usePlatforms();
  const price = prices.data?.[item.gameId];
  if (item.isManual || !price) {
    return null;
  }
  const { store } = price;
  // Console por família (PlayStation, Xbox, Nintendo), sem repetir quando há PS4 e PS5.
  const all = platforms.data ?? [];
  const consoles = [
    ...new Set(
      all
        .filter((platform) => platform.kind === 'CONSOLE')
        .filter((platform) => detail.catalogPlatformIds.includes(platform.id))
        .map(
          (platform) => all.find((other) => other.id === platform.parentId)?.name ?? platform.name,
        ),
    ),
  ];
  const runs = [
    ...(store?.windows ? ['Windows'] : []),
    ...(store?.mac ? ['macOS'] : []),
    ...(store?.linux ? ['Linux'] : []),
    ...consoles,
  ];
  const notice = PRODUCT_NOTICE[price.appType];
  const hasPrice = price.best ?? price.low ?? price.steam;
  if (!store && runs.length === 0 && !hasPrice && !notice) {
    return null;
  }
  const current = price.best ?? null;
  return (
    <section aria-labelledby={headingId} className="flex flex-col gap-4">
      <h2 id={headingId} className="font-display text-xl">
        Sobre o jogo
      </h2>
      {notice && (
        <p role="note" className="rounded-lg border border-border bg-surface-raised p-3 text-sm">
          {notice}
        </p>
      )}
      <dl className="flex flex-col gap-4">
        <Chips label="Desenvolvedora" values={store?.developers ?? []} />
        <Chips label="Publicadora" values={store?.publishers ?? []} />
        <Chips label="Onde roda" values={runs} />
      </dl>
      {hasPrice && (
        <dl className="flex flex-col gap-1 text-sm">
          {current ? (
            <div className="flex flex-wrap gap-1">
              <dt className="text-muted">Preço agora:</dt>
              <dd>
                <span className="tabular-nums">{formatMoney(current.amount, 'BRL')}</span> na{' '}
                {priceStoreLabel(current.store)}
                {(current.discount ?? 0) > 0 && ` (−${String(current.discount)}%)`}
                <span className="text-muted">
                  {' '}
                  · visto em {formatInstantDate(current.observedAt)}
                </span>
                {current.url && (
                  <>
                    {' · '}
                    <a
                      href={current.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-accent underline"
                    >
                      Ver na loja
                    </a>
                  </>
                )}
              </dd>
            </div>
          ) : (
            price.steam && (
              <div className="flex flex-wrap gap-1">
                <dt className="text-muted">Preço na Steam:</dt>
                <dd>
                  <span className="tabular-nums">
                    {price.steam.isFree ? 'Grátis' : formatMoney(price.steam.amount, 'BRL')}
                  </span>
                  {price.steam.url && (
                    <>
                      {' · '}
                      <a
                        href={price.steam.url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="text-accent underline"
                      >
                        Ver na loja
                      </a>
                    </>
                  )}
                </dd>
              </div>
            )
          )}
          {price.low && (
            <div className="flex flex-wrap gap-1">
              <dt className="text-muted">Menor preço histórico:</dt>
              <dd>
                <span className="tabular-nums">{formatMoney(price.low.amount, 'BRL')}</span>
                {price.low.store && ` na ${priceStoreLabel(price.low.store)}`}
                {price.low.on && ` em ${formatLocalDate(price.low.on, 'long')}`}
              </dd>
            </div>
          )}
        </dl>
      )}
      {hasPrice && <PriceAttribution />}
      {store?.itadUrl && (
        <a
          href={store.itadUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="text-sm text-accent underline"
        >
          Comparar preços no IsThereAnyDeal
        </a>
      )}
    </section>
  );
}
