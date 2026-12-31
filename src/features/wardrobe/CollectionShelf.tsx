import type { ReactNode } from 'react';

import { waitingFor, type COLLECTIONS, type WardrobeSkin } from '../../domain/wardrobe/wardrobe';
import { cn } from '../../shared/cn';
import { LEGEND_STANDS } from '../characters/stands';
import { RarityLabel } from './Rarity';

/** Onde a pessoa está na coleção e o que falta para a próxima etapa. */
function CollectionPath({ skins }: { skins: readonly WardrobeSkin[] }) {
  const next = skins.find((skin) => !skin.unlockedAt && !waitingFor(skins, skin));
  const missing = next?.quests.filter((quest) => !quest.done).length ?? 0;
  return (
    <div className="flex flex-col gap-3">
      <ol className="flex flex-wrap items-center gap-x-2 gap-y-1">
        {skins.map((skin, index) => (
          <li
            key={skin.id}
            aria-current={skin === next ? 'step' : undefined}
            className={cn(
              'flex items-center gap-2',
              !skin.unlockedAt && skin !== next && 'opacity-60',
            )}
          >
            {index > 0 && <span aria-hidden="true" className="h-px w-5 bg-border-strong sm:w-10" />}
            <span
              className={cn(
                'rounded-full border px-3 py-1',
                skin.unlockedAt
                  ? 'border-emerald-400/60 bg-emerald-400/10'
                  : skin === next
                    ? 'border-accent'
                    : 'border-border',
              )}
            >
              <RarityLabel rarity={skin.rarity} />
              <span className="sr-only">
                {skin.unlockedAt ? 'conquistada' : skin === next ? 'etapa de agora' : 'bloqueada'}
              </span>
            </span>
          </li>
        ))}
      </ol>
      {next && (
        <p className="text-muted">
          {missing === 0
            ? `${next.name} está pronta para resgatar.`
            : next.chosen
              ? `Em missão: ${next.name}. Falta${missing === 1 ? ' uma etapa' : `m ${String(missing)} etapas`}.`
              : `Próxima: ${next.name}.`}
        </p>
      )}
    </div>
  );
}

/** Uma coleção (ADR-106, ADR-112): rara, épica e lendária, nesta ordem, e o pedestal que as três liberam. */
export function CollectionShelf({
  collection,
  skins,
  card,
}: {
  collection: (typeof COLLECTIONS)[number];
  skins: readonly WardrobeSkin[];
  card: (skin: WardrobeSkin) => ReactNode;
}) {
  const mine = skins.filter((skin) => skin.collection === collection.key);
  if (mine.length === 0) return null;
  const owned = mine.filter((skin) => skin.unlockedAt).length;
  const complete = owned === mine.length;
  const { stand } = collection;
  const id = `titulo-colecao-${collection.key.toLowerCase()}`;
  return (
    <section aria-labelledby={id} className="flex flex-col gap-4">
      <div className="flex items-center justify-between gap-4 sm:gap-8">
        <div>
          <h2 id={id} className="font-display text-2xl">
            {collection.label}
          </h2>
          <p className="text-muted">
            {stand === null
              ? `${String(owned)} de ${String(mine.length)}. Personagens prontos: vêm com rosto, cabelo e efeito próprios.`
              : complete
                ? 'Coleção completa: o pedestal vale para qualquer roupa.'
                : `${String(owned)} de ${String(mine.length)}. Com as três, o pedestal vale para qualquer roupa.`}
          </p>
          <div className="mt-3">
            <CollectionPath skins={mine} />
          </div>
        </div>
        {stand && (
          <img
            src={LEGEND_STANDS[stand]}
            alt=""
            className={cn('w-28 shrink-0 sm:w-56', !complete && 'opacity-60 saturate-50')}
          />
        )}
      </div>
      <ul className="grid grid-cols-2 gap-3 sm:gap-5 xl:grid-cols-4">{mine.map(card)}</ul>
    </section>
  );
}
