import { useLiveEffects } from '../../shared/fx/prefs';
import type { EventPrize, WardrobeItem } from '../../domain/wardrobe/wardrobe';
import { gradeFor } from '../characters/auras';
import { TurnStage } from '../characters/TurnButton';
import { GiftItem } from './GiftItem';
import { dressed, onCharacter, type GiftOwner } from './items';

/**
 * Um item que acabou de sair. O que é do personagem aparece nele, em 3D, somando ao que já saiu: o efeito acende, o pedestal sobe, o
 * mascote chega e a skin entra por último, com a entrada da raridade dela. O resto se mostra sozinho.
 */
export function PrizeShow({
  prizes,
  index,
  owner,
  items = [],
  onArrive,
}: {
  /** Na ordem em que saem. */
  prizes: readonly EventPrize[];
  index: number;
  owner: GiftOwner;
  /** O registro guardado de cada um, quando já foi ganho (o cartão tem o texto dele). */
  items?: readonly WardrobeItem[];
  /** Já dá para dizer o nome. */
  onArrive: (id: string) => void;
}) {
  const live = useLiveEffects();
  const prize = prizes[index];
  if (!prize) return null;
  if (!onCharacter(prize)) {
    return (
      <div key={prize.id} className="gift-rise">
        <GiftItem
          prize={prize}
          owner={owner}
          item={items.find((candidate) => candidate.id === prize.id)}
        />
      </div>
    );
  }
  const { type, rarity } = prize;
  // A skin e o mascote trazem a entrada inteira; o pedestal cai com a pessoa, e o efeito acende nela.
  const entrance =
    type === 'CHARACTER_SKIN' || type === 'CHARACTER_PET'
      ? gradeFor(rarity)
      : type === 'CHARACTER_STAND'
        ? 'epica'
        : 'rara';
  return (
    // A mesma tela 3D para todos: a pessoa fica em cena e vai ganhando cada um.
    <div
      key="palco"
      className="relative mb-[min(calc(var(--palco,52vh)*0.13),5.5rem)] aspect-[4/5] h-[min(var(--palco,52vh),42rem)] max-w-[88vw] gift-late"
    >
      <TurnStage
        look={dressed(owner.look, prizes.slice(0, index + 1))}
        view={type === 'CHARACTER_PET' ? 'mascote' : 'corpo'}
        entrance={live ? entrance : null}
        cue={prize.id}
        bare
        onArrive={() => {
          onArrive(prize.id);
        }}
      />
    </div>
  );
}
