import type { ReactNode } from 'react';
import { Link } from 'react-router';

import { AURAS } from '../../domain/characters/catalog';
import type { CharacterLook } from '../../domain/characters/look';
import { displayLook, type WardrobeItem } from '../../domain/wardrobe/wardrobe';
import { cn } from '../../shared/cn';
import { Button } from '../../shared/ui/Button';
import { useToast } from '../../shared/ui/toast-context';
import { CharacterFigure } from '../characters/CharacterFigure';
import { roomDecor } from '../companions/rooms';
import { useCompanionActions } from '../companions/use-companions';
import { keepsakeArt } from '../gifts/gift-art';
import { KeepsakeCover } from '../gifts/KeepsakeCard';
import { useSetRoomDecor } from '../progress/use-progress';
import { RarityLabel } from './Rarity';
import { RoomPreview } from './RoomPreview';

/** Edição única (ADR-095): a festa dela aconteceu uma vez só. Azul de gelo com fio dourado. */
const UNIQUE =
  'border-[#9fdcff]/70 bg-[radial-gradient(circle_at_50%_26%,rgb(120_200_255/0.3),transparent_60%),linear-gradient(160deg,#10263c,#141a2c_60%,#2a2413)]';

/** Efeito, decoração ou lembrança que a pessoa já tem. */
export function ItemCard({
  item,
  look,
  decor,
}: {
  item: WardrobeItem;
  look: CharacterLook;
  decor: string | null;
}) {
  const { setLook } = useCompanionActions();
  const setDecor = useSetRoomDecor();
  const toast = useToast();
  let preview: ReactNode;
  let action: ReactNode;
  if (item.type === 'CHARACTER_AURA') {
    const aura = AURAS.find(({ value }) => `aura-${value}` === item.assetRef)?.value;
    if (!aura) return null;
    const on = look.aura === aura;
    preview = (
      <CharacterFigure look={{ ...displayLook(look), aura }} className="mx-auto w-full max-w-52" />
    );
    action = (
      <Button
        variant={on ? 'secondary' : 'primary'}
        loading={setLook.isPending}
        onClick={() => {
          setLook.mutate(
            { companionId: null, look: { ...look, aura: on ? null : aura } },
            {
              onError: () => {
                toast.show({ tone: 'error', title: 'Não foi possível trocar o efeito.' });
              },
            },
          );
        }}
      >
        {on ? 'Tirar o efeito' : 'Usar o efeito'}
      </Button>
    );
  } else if (item.type === 'ROOM_DECOR') {
    if (!roomDecor(item.assetRef)) return null;
    const on = decor === item.assetRef;
    preview = <RoomPreview look={look} decor={item.assetRef} className="mx-auto w-full max-w-52" />;
    action = (
      <Button
        variant={on ? 'secondary' : 'primary'}
        loading={setDecor.isPending}
        onClick={() => {
          setDecor.mutate(on ? null : item.id);
        }}
      >
        {on ? 'Tirar da sala' : 'Pôr na sala'}
      </Button>
    );
  } else {
    if (!keepsakeArt(item.assetRef)) return null;
    preview = (
      <KeepsakeCover
        assetRef={item.assetRef}
        className="mx-auto aspect-[4/5] w-full max-w-52 -rotate-2"
      />
    );
    action = (
      <Link
        to="/cartas"
        className="inline-flex h-10 items-center justify-center rounded-md border border-border-strong bg-surface-raised px-4 font-medium hover:border-accent/60"
      >
        Ler o cartão
      </Link>
    );
  }
  return (
    <li
      data-item={item.assetRef}
      className={cn(
        'relative isolate flex flex-col gap-4 overflow-hidden rounded-2xl border p-3 sm:p-5',
        item.unique ? UNIQUE : 'border-accent/60 bg-surface',
      )}
    >
      {preview}
      <div className="mt-auto flex flex-col gap-3">
        <h3 className="font-display text-lg leading-tight sm:text-xl">
          {item.name}
          {item.unique && <RarityLabel rarity="UNIQUE" className="mt-0.5" />}
        </h3>
        {action}
      </div>
    </li>
  );
}
