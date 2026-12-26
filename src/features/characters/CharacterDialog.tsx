import { useState, type ReactNode } from 'react';
import { Link } from 'react-router';

import {
  AURAS,
  BEARDS,
  FACES,
  HAIR_COLORS,
  HAIRS,
  HATS,
  OUTFIT_COLORS,
  OUTFITS,
  PRESETS,
  randomLook,
  SKIN_HATS,
  SKIN_OUTFITS,
  SKINS,
  type CharacterLook,
} from '../../domain/characters/look';
import { lockedPieces, wearSkin } from '../../domain/wardrobe/wardrobe';
import { cn } from '../../shared/cn';
import { Button } from '../../shared/ui/Button';
import { Dialog } from '../../shared/ui/Dialog';
import { FormError } from '../../shared/ui/FormError';
import { useWardrobe } from '../progress/use-progress';
import { CharacterFigure } from './CharacterFigure';

const TABS = [
  { id: 'modelos', label: 'Modelos' },
  { id: 'skins', label: 'Skins' },
  { id: 'rosto', label: 'Rosto' },
  { id: 'cabelo', label: 'Cabelo' },
  { id: 'roupa', label: 'Roupa' },
  { id: 'cabeca', label: 'Cabeça' },
  { id: 'efeito', label: 'Efeito' },
] as const;
type Tab = (typeof TABS)[number]['id'];

type Zoom = 'corpo' | 'cabeca';

/** Uma opção com o próprio personagem usando aquela peça. */
function PieceButton({
  look,
  label,
  selected,
  zoom,
  locked = false,
  effects = false,
  onSelect,
}: {
  look: CharacterLook;
  label: string;
  selected: boolean;
  zoom: Zoom;
  /** Skin que ainda não foi ganha: dá para experimentar, não para salvar. */
  locked?: boolean;
  /** Miniatura com o efeito em volta. */
  effects?: boolean;
  onSelect: () => void;
}) {
  return (
    <button
      type="button"
      aria-pressed={selected}
      onClick={onSelect}
      className={cn(
        'flex flex-col items-center overflow-hidden rounded-xl border-2 bg-surface-raised pb-1.5 text-center text-sm transition-colors',
        selected ? 'border-accent text-accent' : 'border-transparent hover:border-border-strong',
      )}
    >
      <span className="relative block aspect-square w-full overflow-hidden">
        <CharacterFigure
          look={look}
          scale={0.5}
          effects={effects}
          className={cn(
            'absolute left-1/2 -translate-x-1/2',
            zoom === 'cabeca' ? 'top-[-24%] w-[155%] max-w-none' : 'top-[1%] w-[80%]',
          )}
        />
      </span>
      {label}
      {locked && <span className="text-xs text-muted">Falta ganhar</span>}
    </button>
  );
}

function Pieces<T extends string>({
  title,
  options,
  value,
  none,
  look,
  zoom = 'cabeca',
  apply,
  onChange,
}: {
  title: string;
  options: readonly { value: T; label: string }[];
  value: T | null;
  /** Rótulo da opção "nenhum"; sem ele, a peça é obrigatória. */
  none?: string;
  look: CharacterLook;
  zoom?: Zoom;
  apply: (value: T | null) => Partial<CharacterLook>;
  onChange: (change: Partial<CharacterLook>) => void;
}) {
  const all: { value: T | null; label: string }[] = [
    ...(none ? [{ value: null, label: none }] : []),
    ...options,
  ];
  return (
    <fieldset className="flex flex-col gap-2">
      <legend className="mb-2 font-semibold">{title}</legend>
      <div className="grid grid-cols-3 gap-2 sm:grid-cols-4">
        {all.map((option) => (
          <PieceButton
            key={option.value ?? 'nenhum'}
            label={option.label}
            selected={value === option.value}
            zoom={zoom}
            look={{ ...look, ...apply(option.value) }}
            onSelect={() => {
              onChange(apply(option.value));
            }}
          />
        ))}
      </div>
    </fieldset>
  );
}

function Colors({
  title,
  options,
  value,
  none,
  onChange,
}: {
  title: string;
  options: readonly { value: string; label: string }[];
  value: string | null;
  none?: string;
  onChange: (value: string | null) => void;
}) {
  return (
    <fieldset>
      <legend className="mb-2 font-semibold">{title}</legend>
      <div className="flex flex-wrap items-center gap-2">
        {none && (
          <button
            type="button"
            aria-pressed={value === null}
            onClick={() => {
              onChange(null);
            }}
            className={cn(
              'h-10 rounded-full border-2 px-4 text-sm',
              value === null ? 'border-accent text-accent' : 'border-border-strong',
            )}
          >
            {none}
          </button>
        )}
        {options.map((option) => (
          <button
            key={option.value}
            type="button"
            aria-pressed={value === option.value}
            aria-label={`${title}: ${option.label}`}
            title={option.label}
            onClick={() => {
              onChange(option.value);
            }}
            className={cn(
              'size-10 rounded-full border-2 border-black/40 transition-transform hover:scale-110',
              value === option.value && 'ring-2 ring-accent ring-offset-2 ring-offset-surface',
            )}
            style={{ backgroundColor: option.value }}
          />
        ))}
      </div>
    </fieldset>
  );
}

function Editor({
  initial,
  saving,
  error,
  canReset,
  onSave,
  onClose,
}: {
  initial: CharacterLook;
  saving: boolean;
  error: string | null;
  canReset: boolean;
  onSave: (look: CharacterLook | null) => void;
  onClose: () => void;
}) {
  const [look, setLook] = useState(initial);
  const [tab, setTab] = useState<Tab>('modelos');
  const wardrobe = useWardrobe().data;
  const skins = wardrobe?.skins ?? [];
  // Só os que a pessoa tem: o efeito de um presente que ela ainda não abriu é surpresa.
  const auras = AURAS.filter(({ value }) =>
    wardrobe?.items.some((item) => item.assetRef === `aura-${value}`),
  );
  const locked = lockedPieces(look, skins);
  const owned = new Set<string>(skins.filter((skin) => skin.unlockedAt).map((skin) => skin.piece));
  const change = (update: Partial<CharacterLook>) => {
    setLook((current) => ({ ...current, ...update }));
  };
  const panels: Record<Tab, ReactNode> = {
    modelos: (
      <fieldset>
        <legend className="mb-2 font-semibold">Comece por um modelo</legend>
        <div className="grid grid-cols-3 gap-2 sm:grid-cols-4">
          {PRESETS.map((preset) => (
            <PieceButton
              key={preset.key}
              label={preset.label}
              look={preset.look}
              zoom="corpo"
              selected={JSON.stringify(preset.look) === JSON.stringify({ ...look, aura: null })}
              onSelect={() => {
                setLook({ ...preset.look, aura: look.aura });
              }}
            />
          ))}
        </div>
      </fieldset>
    ),
    skins: (
      <fieldset>
        <legend className="mb-2 font-semibold">Skins completas</legend>
        <p className="mb-3 text-sm text-muted">
          Dá para experimentar todas; salvar, só as suas. Veja como ganhar cada uma no{' '}
          <Link to="/guarda-roupa" className="text-accent">
            guarda-roupa
          </Link>
          .
        </p>
        <div className="grid grid-cols-3 gap-2 sm:grid-cols-4">
          {skins.map((skin) => (
            <PieceButton
              key={skin.id}
              label={skin.name}
              locked={!skin.unlockedAt}
              look={wearSkin(look, skin.piece)}
              zoom="corpo"
              selected={look.outfit === skin.piece && look.hat === skin.piece}
              onSelect={() => {
                setLook((current) => wearSkin(current, skin.piece));
              }}
            />
          ))}
        </div>
      </fieldset>
    ),
    rosto: (
      <>
        <Colors
          title="Tom de pele"
          options={SKINS}
          value={look.skin}
          onChange={(skin) => {
            if (skin) change({ skin });
          }}
        />
        <Pieces
          title="Expressão"
          options={FACES}
          value={look.face}
          look={look}
          apply={(face) => (face ? { face } : {})}
          onChange={change}
        />
        <Pieces
          title="Barba"
          none="Sem barba"
          options={BEARDS}
          value={look.beard}
          look={look}
          apply={(beard) => ({ beard })}
          onChange={change}
        />
      </>
    ),
    cabelo: (
      <>
        <Colors
          title="Cor do cabelo e da barba"
          options={HAIR_COLORS}
          value={look.hairColor}
          onChange={(hairColor) => {
            if (hairColor) change({ hairColor });
          }}
        />
        <Pieces
          title="Corte"
          none="Careca"
          options={HAIRS}
          value={look.hair}
          // Sem chapéu na miniatura: ele esconderia o corte.
          look={{ ...look, hat: null }}
          apply={(hair) => ({ hair })}
          onChange={change}
        />
      </>
    ),
    roupa: (
      <>
        <Colors
          title="Cor da roupa e do chapéu"
          options={OUTFIT_COLORS}
          value={look.outfitColor}
          onChange={(outfitColor) => {
            if (outfitColor) change({ outfitColor });
          }}
        />
        <Pieces
          title="Roupa"
          options={[...OUTFITS, ...SKIN_OUTFITS.filter((item) => owned.has(item.value))]}
          value={look.outfit}
          look={look}
          zoom="corpo"
          apply={(outfit) => (outfit ? { outfit } : {})}
          onChange={change}
        />
        <Colors
          title="Capa"
          none="Sem capa"
          options={OUTFIT_COLORS}
          value={look.cape}
          onChange={(cape) => {
            change({ cape });
          }}
        />
      </>
    ),
    cabeca: (
      <Pieces
        title="Na cabeça"
        none="Nada"
        options={[...HATS, ...SKIN_HATS.filter((item) => owned.has(item.value))]}
        value={look.hat}
        look={look}
        apply={(hat) => ({ hat })}
        onChange={change}
      />
    ),
    efeito: (
      <fieldset>
        <legend className="mb-2 font-semibold">Em volta do personagem</legend>
        {auras.length === 0 ? (
          <p className="text-muted">
            Você ainda não tem nenhum efeito. Eles vêm em presentes e eventos.
          </p>
        ) : (
          <>
            <p className="mb-3 text-sm text-muted">Partículas e luz, com qualquer roupa.</p>
            <div className="grid grid-cols-3 gap-2 sm:grid-cols-4">
              {[{ value: null, label: 'Nenhum' }, ...auras].map(({ value, label }) => (
                <PieceButton
                  key={value ?? 'nenhum'}
                  label={label}
                  look={{ ...look, aura: value }}
                  zoom="corpo"
                  effects
                  selected={look.aura === value}
                  onSelect={() => {
                    change({ aura: value });
                  }}
                />
              ))}
            </div>
          </>
        )}
      </fieldset>
    ),
  };
  return (
    <div className="flex flex-col gap-5">
      <div className="flex flex-col gap-5 md:grid md:grid-cols-[minmax(0,2fr)_minmax(0,3fr)]">
        {/* No celular o personagem fica preso no topo enquanto as peças rolam. */}
        <div className="flex items-center justify-center gap-3 rounded-2xl bg-surface bg-[radial-gradient(closest-side,rgb(240_166_58/0.28),transparent)] max-md:sticky max-md:-top-6 max-md:z-10 md:flex-col">
          <CharacterFigure look={look} className="h-44 w-auto md:h-auto md:w-full" />
          <Button
            size="sm"
            variant="secondary"
            onClick={() => {
              setLook({ ...randomLook(), aura: look.aura });
            }}
          >
            Me surpreenda
          </Button>
        </div>
        <div className="flex min-w-0 flex-col gap-4">
          <div
            role="group"
            aria-label="Partes do personagem"
            className="flex flex-wrap gap-x-0.5 gap-y-1 sm:gap-x-1"
          >
            {TABS.map((item) => (
              <button
                key={item.id}
                type="button"
                aria-pressed={tab === item.id}
                onClick={() => {
                  setTab(item.id);
                }}
                className={cn(
                  'rounded-lg px-1.5 py-2 text-sm sm:px-2',
                  tab === item.id
                    ? 'bg-accent font-semibold text-on-accent'
                    : 'text-muted hover:bg-surface-raised hover:text-text',
                )}
              >
                {item.label}
              </button>
            ))}
          </div>
          <div className="flex flex-col gap-5 md:h-[min(52vh,30rem)] md:overflow-y-auto md:p-1">
            {panels[tab]}
          </div>
        </div>
      </div>
      {locked.length > 0 && (
        <p role="status" className="text-sm text-accent">
          Você está experimentando {locked.map((skin) => skin.name).join(' e ')}. Para salvar, ganhe
          a skin ou troque a roupa e o chapéu.
        </p>
      )}
      <FormError message={error} />
      <div className="sticky -bottom-6 flex flex-wrap items-center justify-end gap-2 bg-surface py-3 max-md:z-10">
        {canReset && (
          <Button
            variant="ghost"
            className="mr-auto"
            disabled={saving}
            onClick={() => {
              onSave(null);
            }}
          >
            Voltar ao padrão
          </Button>
        )}
        <Button variant="ghost" onClick={onClose}>
          Cancelar
        </Button>
        <Button
          loading={saving}
          disabled={locked.length > 0}
          onClick={() => {
            onSave(look);
          }}
        >
          Salvar personagem
        </Button>
      </div>
    </div>
  );
}

/** Criador de personagem (ADR-092): o do jogador ou o de um companheiro. */
export function CharacterDialog({
  open,
  title,
  initial,
  canReset,
  saving,
  error,
  onSave,
  onClose,
}: {
  open: boolean;
  title: string;
  initial: CharacterLook;
  canReset: boolean;
  saving: boolean;
  error: string | null;
  onSave: (look: CharacterLook | null) => void;
  onClose: () => void;
}) {
  return (
    <Dialog open={open} onClose={onClose} title={title} className="max-w-4xl">
      <Editor
        initial={initial}
        saving={saving}
        error={error}
        canReset={canReset}
        onSave={onSave}
        onClose={onClose}
      />
    </Dialog>
  );
}
