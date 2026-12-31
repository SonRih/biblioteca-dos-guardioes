import { useState } from 'react';

import {
  handSkin,
  SKIN_HATS,
  SKIN_OUTFITS,
  STYLES,
  type Style,
} from '../../domain/characters/catalog';
import { repaint, unpaint, type CharacterLook } from '../../domain/characters/look';
import { cn } from '../../shared/cn';
import { fileOf, zonesOf } from './alto/traje';
import { GRID, PieceChoice } from './Choice';
import { ColorZones, Swatches } from './ColorZones';
import { choose, pieceSlot, type Slot } from './creator-tabs';
import { piecePhoto } from './photos';

type Update = (update: (look: CharacterLook) => CharacterLook) => void;

export function StyleFilter({
  value,
  onChange,
}: {
  value: Style | null;
  onChange: (value: Style | null) => void;
}) {
  const all: [Style | null, string][] = [
    [null, 'Todos'],
    ...(Object.entries(STYLES) as [Style, string][]),
  ];
  return (
    <div role="group" aria-label="Estilo" className="flex flex-wrap gap-2">
      {all.map(([key, label]) => (
        <button
          key={label}
          type="button"
          aria-pressed={value === key}
          onClick={() => {
            onChange(key);
          }}
          className={cn(
            'h-9 rounded-full border px-3 text-sm',
            value === key
              ? 'border-accent bg-accent/15 text-accent'
              : 'border-white/20 hover:border-white/50',
          )}
        >
          {label}
        </button>
      ))}
    </div>
  );
}

const named = (options: readonly { value: string }[]) =>
  new Set<string>(options.map(({ value }) => value));
const SKIN_CLOTHES = named(SKIN_OUTFITS);
const SKIN_HEADS = named(SKIN_HATS);
/** A skin de que esta opção faz parte; nulo quando a peça é livre. */
function skinOf(slot: Slot, value: string): string | null {
  if (slot.key === 'left' || slot.key === 'right') return handSkin(value);
  if (slot.key === 'hat') return SKIN_HEADS.has(value) ? value : null;
  return ['outfit', 'legs', 'feet', 'gloves'].includes(slot.key) && SKIN_CLOTHES.has(value)
    ? value
    : null;
}

/** As opções de uma parte do personagem, com as cores do que está vestido logo acima. */
export function SlotPanel({
  slot,
  look,
  owned,
  set,
}: {
  slot: Slot;
  look: CharacterLook;
  /** As skins que a pessoa tem: só as peças delas aparecem. */
  owned: ReadonlySet<string>;
  set: Update;
}) {
  const [style, setStyle] = useState<Style | null>(null);
  const { color } = slot;
  const piece = pieceSlot(slot.key);
  const free = slot.options.filter(({ value }) => {
    const skin = skinOf(slot, value);
    return skin === null || owned.has(skin);
  });
  const empty = slot.own ?? slot.none;
  const styled = free.some((option) => option.style);
  const options: { value: string | null; label: string }[] = [
    ...(empty && !style ? [{ value: null, label: empty }] : []),
    ...free.filter((option) => !style || option.style === style),
  ];
  const label = slot.options.find(({ value }) => value === look[slot.key])?.label ?? slot.title;
  const photoOf = (value: string | null) => {
    // "Do traje" mostra o que o traje traz nesta mão.
    const file =
      value === 'traje' && piece
        ? fileOf({ ...look, [piece]: 'traje' }, piece)
        : value === null || value === 'nada'
          ? null
          : slot.photo(value);
    return file && piecePhoto(file);
  };
  return (
    <fieldset className="flex flex-col gap-4">
      <legend className="sr-only">{slot.title}</legend>
      {color && (look[slot.key] !== null || slot.key !== 'beard') && (
        <section aria-label={color.title} className="flex flex-col gap-3">
          <h3 className="text-sm font-medium">{color.title}</h3>
          <Swatches
            title={color.title}
            palette={color.palette}
            value={look[color.key]}
            none={color.none}
            onChange={(value) => {
              set((current) => ({ ...current, [color.key]: value }));
            }}
          />
        </section>
      )}
      {piece && (
        <ColorZones
          key={`${piece}/${String(look[piece])}/${look.outfit}`}
          piece={label}
          zones={zonesOf(look, piece)}
          onPaint={(zone, own) => {
            set((current) => repaint(current, piece, zone, own));
          }}
          onReset={() => {
            set((current) => unpaint(current, piece));
          }}
        />
      )}
      {styled && <StyleFilter value={style} onChange={setStyle} />}
      <div className={GRID}>
        {options.map(({ value, label: name }) => (
          <PieceChoice
            key={value ?? 'nenhum'}
            photo={photoOf(value)}
            label={name}
            tall={slot.view === 'corpo' && slot.key === 'outfit'}
            selected={look[slot.key] === value}
            onSelect={() => {
              set((current) => choose(current, slot, value));
            }}
          />
        ))}
      </div>
    </fieldset>
  );
}

/** Várias partes na mesma aba: uma por vez, com o nome do que está vestido em cada uma. */
export function SlotTabs({
  slots,
  open,
  onOpen,
}: {
  slots: readonly Slot[];
  open: Slot;
  onOpen: (slot: Slot) => void;
}) {
  if (slots.length < 2) return <h2 className="font-display text-lg">{open.title}</h2>;
  return (
    <div role="group" aria-label="Partes" className="flex flex-wrap gap-1.5">
      {slots.map((slot) => (
        <button
          key={slot.key}
          type="button"
          aria-pressed={slot === open}
          onClick={() => {
            onOpen(slot);
          }}
          className={cn(
            'h-10 rounded-lg px-3.5 font-medium',
            slot === open ? 'bg-white/15 text-text' : 'text-muted hover:bg-white/[0.07]',
          )}
        >
          {slot.title}
        </button>
      ))}
    </div>
  );
}
