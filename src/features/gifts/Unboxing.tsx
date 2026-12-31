import { useState, type ReactNode, type Ref } from 'react';

import type { EventPrize, PrizeType, WardrobeItem } from '../../domain/wardrobe/wardrobe';
import { cn } from '../../shared/cn';
import { useLiveEffects } from '../../shared/fx/prefs';
import { Button } from '../../shared/ui/Button';
import { RarityLabel } from '../wardrobe/Rarity';
import { ITEM_TEXT, onCharacter, prizeLight, type GiftOwner } from './items';
import { PrizeShow } from './PrizeShow';

/** Um item por vez, saindo da caixa. */
export function Unboxing({
  title,
  uses = {},
  container,
  prizes,
  index,
  owner,
  items = [],
  box,
  stage,
  onNext,
}: {
  title: string;
  /** O que cada item faz, quando este presente diz melhor que o texto geral. */
  uses?: Partial<Record<PrizeType, string>>;
  /** A caixa ou o baú de onde tudo sai, já aberto. */
  container: ReactNode;
  prizes: readonly EventPrize[];
  index: number;
  owner: GiftOwner;
  items?: readonly WardrobeItem[];
  /** De onde a luz sai e aonde ela chega. */
  box: Ref<HTMLDivElement>;
  stage: Ref<HTMLDivElement>;
  onNext: (index: number | null) => void;
}) {
  const live = useLiveEffects();
  /** O último que já terminou de chegar: antes disso, o nome é surpresa. */
  const [arrived, setArrived] = useState<string | null>(null);
  const prize = prizes[index];
  if (!prize) {
    return null;
  }
  const last = index === prizes.length - 1;
  const { label, use } = ITEM_TEXT[prize.type];
  const coming = live && onCharacter(prize) && arrived !== prize.id;
  return (
    <div className="relative m-auto flex w-full max-w-6xl flex-col items-center gap-3 text-center sm:gap-4 short:flex-row short:justify-center short:gap-6">
      <div
        aria-hidden="true"
        className="gift-rays pointer-events-none absolute left-1/2 top-[34%] -z-10 size-[150vmax] -translate-x-1/2 -translate-y-1/2 rounded-full [--ray:rgb(255_214_140/0.13)]"
      />
      <h1 className="sr-only">{title}</h1>
      <div
        ref={stage}
        className="flex min-h-[min(54vh,42rem)] items-center justify-center short:min-h-0 short:[zoom:0.6]"
      >
        <PrizeShow
          prizes={prizes}
          index={index}
          owner={owner}
          items={items}
          onArrive={setArrived}
        />
      </div>
      <div className="flex flex-col items-center gap-3 sm:gap-4">
        <div
          key={prize.id}
          aria-live="polite"
          className={cn('relative z-10', coming ? 'invisible' : 'gift-late')}
        >
          <p className="text-gold">{label}</p>
          <p className="font-display text-2xl text-white sm:text-4xl">{prize.name}</p>
          <RarityLabel rarity={prize.rarity} />
          <p className="mt-1 text-white/85">{uses[prize.type] ?? use}</p>
        </div>
        <div className="relative flex flex-col items-center gap-2">
          <div
            ref={box}
            className="absolute -top-10 right-full mr-2 w-36 max-sm:hidden short:hidden"
          >
            {container}
          </div>
          <Button
            className="h-12 min-w-44 rounded-lg px-7 text-lg"
            onClick={() => {
              onNext(last ? null : index + 1);
            }}
          >
            {last ? 'Ver tudo junto' : 'Tirar mais um'}
          </Button>
          {/* Uma luz por item: as que já saíram ficam acesas, na cor da raridade de cada uma. */}
          <span aria-hidden="true" className="flex h-4 items-center gap-2">
            {prizes.map((item, order) => (
              <span
                key={item.id}
                className={cn(
                  'rounded-full transition-all duration-500',
                  order === index ? 'size-3.5' : 'size-2',
                  order > index && 'bg-white/25',
                )}
                style={
                  order > index
                    ? undefined
                    : {
                        backgroundColor: prizeLight(item),
                        boxShadow: `0 0 ${order === index ? '14px 3px' : '8px'} ${prizeLight(item)}`,
                      }
                }
              />
            ))}
          </span>
          <p className="text-sm text-white/85">
            {index + 1} de {prizes.length}
            {!last && (
              <>
                {', '}
                <button
                  type="button"
                  className="tap underline underline-offset-4 hover:text-white"
                  onClick={() => {
                    onNext(null);
                  }}
                >
                  ver tudo de uma vez
                </button>
              </>
            )}
          </p>
        </div>
      </div>
    </div>
  );
}
