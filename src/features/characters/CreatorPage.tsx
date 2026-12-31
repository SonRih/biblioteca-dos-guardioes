import { useEffect, useState, type ReactNode } from 'react';
import { Link, useNavigate } from 'react-router';

import {
  AURAS,
  BODIES,
  OUTFIT_COLORS,
  LEGENDS,
  PETS,
  SKIN_LEFT_HANDS,
  SKIN_OUTFITS,
  SKIN_RIGHT_HANDS,
  SKINS,
  STYLES,
  type Style,
} from '../../domain/characters/catalog';
import {
  closedSkin,
  DEFAULT_LOOK,
  figureOf,
  fullLegend,
  collectionStep,
  showpiece,
  PRESETS,
  randomLook,
  type CharacterLook,
} from '../../domain/characters/look';
import {
  displayLook,
  displaySkin,
  lockedPieces,
  standOpen,
  wearSkin,
  type Wardrobe,
} from '../../domain/wardrobe/wardrobe';
import { cn } from '../../shared/cn';
import { Button } from '../../shared/ui/Button';
import { Dialog } from '../../shared/ui/Dialog';
import { FormError } from '../../shared/ui/FormError';
import { useWardrobe } from '../progress/use-progress';
import { CharacterFigure } from './CharacterFigure';
import { Choice, GRID } from './Choice';
import { choose, CREATOR_TABS, isWhole, wearing, type Slot } from './creator-tabs';
import { paints } from './draw';
import { EntranceFx } from './Entrance';
import { Pedestal } from './Pedestal';
import { LEGEND_STANDS, standOf } from './stands';
import { StagePicker } from './StagePicker';
import { SavedLooks, type Saved } from './SavedLooks';
import { TurnStage } from './TurnButton';

/** Desfazer e refazer: cada escolha é um passo, e nada é salvo até a pessoa mandar. */
function useHistory(initial: CharacterLook) {
  const [steps, setSteps] = useState({
    past: [] as CharacterLook[],
    look: initial,
    next: [] as CharacterLook[],
  });
  return {
    look: steps.look,
    canUndo: steps.past.length > 0,
    canRedo: steps.next.length > 0,
    set: (update: (look: CharacterLook) => CharacterLook) => {
      setSteps(({ past, look }) => {
        const changed = update(look);
        return JSON.stringify(changed) === JSON.stringify(look)
          ? { past, look, next: [] }
          : { past: [...past.slice(-49), look], look: changed, next: [] };
      });
    },
    undo: () => {
      setSteps(({ past, look, next }) => {
        const previous = past.at(-1);
        return previous
          ? { past: past.slice(0, -1), look: previous, next: [look, ...next] }
          : { past, look, next };
      });
    },
    redo: () => {
      setSteps(({ past, look, next }) => {
        const [following, ...rest] = next;
        return following
          ? { past: [...past, look], look: following, next: rest }
          : { past, look, next };
      });
    },
  };
}

function Swatches({
  title,
  palette,
  value,
  none,
  onChange,
}: {
  title: string;
  palette: readonly { value: string; label: string }[];
  value: string | null;
  none?: string | undefined;
  onChange: (value: string | null) => void;
}) {
  return (
    <div role="group" aria-label={title} className="flex flex-wrap items-center gap-2">
      {none && (
        <button
          type="button"
          aria-pressed={value === null}
          onClick={() => {
            onChange(null);
          }}
          className={cn(
            'h-9 rounded-full border px-3 text-sm',
            value === null ? 'border-accent text-accent' : 'border-white/25 hover:border-white/60',
          )}
        >
          {none}
        </button>
      )}
      {palette.map((option) => (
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
            'size-9 rounded-full border border-white/25 transition-transform hover:scale-110',
            value === option.value && 'outline-2 outline-offset-2 outline-accent',
          )}
          style={{ backgroundColor: option.value }}
        />
      ))}
    </div>
  );
}

function StyleFilter({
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

/** As opções de uma parte do personagem, com a cor logo acima quando a peça tem cor. */
function SlotPanel({
  slot,
  look,
  owned,
  set,
}: {
  slot: Slot;
  look: CharacterLook;
  owned: ReadonlySet<string>;
  set: (update: (look: CharacterLook) => CharacterLook) => void;
}) {
  const [style, setStyle] = useState<Style | null>(null);
  const { color } = slot;
  const painted = color && paints(look, color.key);
  // Num modelo inteiro só a cor muda; a roupa continua aqui, para trocar de modelo.
  const fixed = isWhole(look) && slot.key !== 'outfit';
  if (fixed && !painted) return null;
  const styled = slot.options.some((option) => option.style);
  const free = slot.options.filter(
    (option) => !(SKIN_PARTS[slot.key]?.has(option.value) ?? false) || owned.has(option.value),
  );
  const options = [
    ...(slot.none && !style ? [{ value: null, label: slot.none }] : []),
    ...free.filter((option) => !style || option.style === style),
  ];
  return (
    <fieldset className="flex flex-col gap-3">
      <legend className="mb-3 font-display text-lg">{fixed ? color?.title : slot.title}</legend>
      {styled && <StyleFilter value={style} onChange={setStyle} />}
      {painted && (
        <Swatches
          title={color.title}
          palette={color.palette}
          value={look[color.key]}
          none={color.none}
          onChange={(value) => {
            set((current) => ({ ...current, [color.key]: value }));
          }}
        />
      )}
      {!fixed && (
        <div className={GRID}>
          {options.map((option) => (
            <Choice
              key={option.value ?? 'nenhum'}
              label={option.label}
              selected={look[slot.key] === option.value}
              zoom={slot.zoom}
              look={{ ...choose(look, slot, option.value), ...slot.clear }}
              onSelect={() => {
                set((current) => {
                  const next = choose(current, slot, option.value);
                  return closedSkin(current) && next.outfit !== current.outfit
                    ? { ...next, hat: null }
                    : next;
                });
              }}
            />
          ))}
        </div>
      )}
    </fieldset>
  );
}

/** Mascote e efeito acompanham a pessoa: trocar de modelo não os tira. */
const extras = ({ pet, petColor, aura }: CharacterLook) => ({ pet, petColor, aura });
const NO_EXTRAS = extras(DEFAULT_LOOK);

const named = (options: readonly { value: string }[]) =>
  new Set<string>(options.map(({ value }) => value));
/** O que, em cada parte, vem de uma skin: só aparece para quem a ganhou. */
const SKIN_PARTS: Partial<Record<keyof CharacterLook, ReadonlySet<string>>> = {
  outfit: named(SKIN_OUTFITS),
  hat: named(SKIN_OUTFITS),
  left: named(SKIN_LEFT_HANDS),
  right: named(SKIN_RIGHT_HANDS),
};

type View = 'corpo' | 'girar' | 'rosto' | 'miniatura';
const VIEWS: Record<View, string> = {
  corpo: 'Corpo',
  girar: '3D',
  rosto: 'Rosto',
  miniatura: 'Miniaturas',
};

/** O personagem no pedestal, de corpo inteiro, de perto ou nos tamanhos em que aparece no app. */
function Stage({ look, view, name }: { look: CharacterLook; view: View; name: string }) {
  if (view === 'miniatura') {
    return (
      <div className="flex size-full items-center justify-center gap-6 sm:gap-10">
        {[
          ['Salão', 'h-44 w-36 sm:h-64 sm:w-52'],
          ['Lista', 'size-20 sm:size-28'],
          ['Menu', 'size-11 sm:size-14'],
        ].map(([label, size]) => (
          <figure key={label} className="flex flex-col items-center gap-2 text-sm text-muted">
            <span
              className={cn('relative block overflow-hidden rounded-2xl bg-white/[0.06]', size)}
            >
              <CharacterFigure
                look={look}
                pose={label === 'Salão' ? 'pe' : 'rosto'}
                className={cn(
                  'absolute left-1/2 max-w-none -translate-x-1/2',
                  label === 'Salão' ? 'bottom-[2%] w-[100%]' : '-top-[6%] w-[128%]',
                )}
              />
            </span>
            <figcaption>{label}</figcaption>
          </figure>
        ))}
      </div>
    );
  }
  if (view === 'girar') {
    return (
      <div className="flex size-full items-start justify-center overflow-hidden pt-[3%]">
        <div className="aspect-[4/5] h-[78%]">
          <TurnStage look={look} aside />
          <span className="sr-only">{name}</span>
        </div>
      </div>
    );
  }
  if (view === 'rosto') {
    return (
      <div className="flex size-full items-end justify-center overflow-hidden">
        <div className="fade-in aspect-square h-[88%] shrink-0">
          <CharacterFigure look={look} pose="rosto" className="relative size-full" />
          <span className="sr-only">{name}</span>
        </div>
      </div>
    );
  }
  return (
    <div className="flex size-full items-center justify-center overflow-hidden">
      <div className="relative aspect-[4/5] h-[90%] -translate-y-[4%]">
        <Pedestal glow stand={standOf(look)} />
        <CharacterFigure look={look} className="relative size-full" />
        {(showpiece(look) ?? collectionStep(look)) && <EntranceFx key={look.outfit} look={look} />}
        <span className="sr-only">{name}</span>
      </div>
    </div>
  );
}

const NAMES = new Intl.ListFormat('pt-BR');
const NOTHING = { value: null, label: 'Nenhum', rarity: null, locked: false };

const TABS = [
  { id: 'modelos', label: 'Modelos' },
  { id: 'visuais', label: 'Meus visuais' },
  { id: 'pele', label: 'Corpo' },
  ...CREATOR_TABS.map(({ id, label }) => ({ id, label })),
  { id: 'mascote', label: 'Mascote' },
  { id: 'efeito', label: 'Efeito' },
  { id: 'pedestal', label: 'Pedestal' },
  { id: 'skins', label: 'Skins' },
];

/** O Guardião primeiro: é a base nova, com corpo e cores para mudar (ADR-121). */
const MODELS = [
  ...PRESETS.filter(({ look }) => figureOf(look)),
  ...PRESETS.filter(({ look }) => !figureOf(look)),
];

function Models({
  look,
  set,
}: {
  look: CharacterLook;
  set: (update: (look: CharacterLook) => CharacterLook) => void;
}) {
  const [style, setStyle] = useState<Style | null>(null);
  return (
    <fieldset className="flex flex-col gap-3">
      <legend className="mb-1 font-display text-lg">Comece por um modelo</legend>
      <p className="mb-3 text-sm text-muted">
        É só o ponto de partida: troque o que quiser depois.
      </p>
      <StyleFilter value={style} onChange={setStyle} />
      <div className={GRID}>
        {MODELS.filter((preset) => !style || preset.style === style).map((preset) => (
          <Choice
            key={preset.key}
            label={preset.label}
            look={preset.look}
            zoom="corpo"
            selected={JSON.stringify(preset.look) === JSON.stringify({ ...look, ...NO_EXTRAS })}
            onSelect={() => {
              set((current) => ({ ...preset.look, ...extras(current) }));
            }}
          />
        ))}
      </div>
    </fieldset>
  );
}

/** Os pedestais das lendárias: experimentar é livre; salvar pede a coleção inteira. */
function Stands({
  look,
  wardrobe,
  set,
}: {
  look: CharacterLook;
  wardrobe: Wardrobe | undefined;
  set: (update: (look: CharacterLook) => CharacterLook) => void;
}) {
  return (
    <fieldset className="flex flex-col gap-3">
      <legend className="mb-1 font-display text-lg">Pedestal</legend>
      <p className="mb-3 text-sm text-muted">
        A lendária completa traz o dela. Com as três skins de uma coleção, o pedestal vale para
        qualquer roupa.
      </p>
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
        {[{ value: null, label: 'Automático' }, ...LEGENDS].map(({ value, label }) => {
          const open = value === null || standOpen(wardrobe, value);
          return (
            <button
              key={value ?? 'automatico'}
              type="button"
              aria-pressed={look.stand === value}
              onClick={() => {
                set((current) => ({ ...current, stand: value }));
              }}
              className={cn(
                'flex flex-col items-center justify-end gap-2 rounded-xl border p-3 text-center text-sm',
                look.stand === value
                  ? 'border-accent bg-accent/10'
                  : 'border-white/15 hover:border-white/40',
              )}
            >
              {value && (
                <img
                  src={LEGEND_STANDS[value]}
                  alt=""
                  className={cn('w-full', !open && 'opacity-60 saturate-50')}
                />
              )}
              {label}
              {!open && <span className="text-muted">Falta completar a coleção</span>}
            </button>
          );
        })}
      </div>
    </fieldset>
  );
}

/**
 * Criador de Guardiões (ADR-096), em tela cheia: o personagem no centro, as partes de um lado e as
 * opções do outro. No celular, o personagem fica no alto e as opções rolam embaixo.
 */
export function Creator({
  title,
  initial,
  saving,
  error,
  canReset,
  back,
  saved,
  onSave,
}: {
  title: string;
  initial: CharacterLook;
  saving: boolean;
  error: string | null;
  /** Já existe um personagem salvo, que dá para voltar ao padrão. */
  canReset: boolean;
  /** Para onde o botão de sair leva. */
  back: string;
  /** Visuais guardados; só o próprio jogador tem. */
  saved?: Saved;
  onSave: (look: CharacterLook | null) => void;
}) {
  const { look, set, undo, redo, canUndo, canRedo } = useHistory(initial);
  const [tab, setTab] = useState('modelos');
  const [view, setView] = useState<View>('corpo');
  const [leaving, setLeaving] = useState(false);
  const navigate = useNavigate();
  const wardrobe = useWardrobe().data;
  const skins = wardrobe?.skins ?? [];
  const locked = lockedPieces(look, wardrobe);
  const owned = new Set<string>(skins.filter((skin) => skin.unlockedAt).map((skin) => skin.piece));
  // O efeito de um presente que a pessoa ainda não abriu é surpresa: só aparece depois de ganho.
  const auras = AURAS.flatMap(({ value, label }) => {
    const piece = wardrobe?.pieces.find((item) => item.assetRef === `aura-${value}`);
    return (piece ?? wardrobe?.items.find((item) => item.assetRef === `aura-${value}`))
      ? [{ value, label, rarity: piece?.rarity ?? null, locked: piece?.unlockedAt === null }]
      : [];
  });
  const pets = PETS.flatMap(({ value, label, color }) => {
    const piece = wardrobe?.pieces.find((item) => item.assetRef === `mascote-${value}`);
    return piece
      ? [{ value, label, color, rarity: piece.rarity, locked: piece.unlockedAt === null }]
      : [];
  });
  const changed = JSON.stringify(look) !== JSON.stringify(initial);

  useEffect(() => {
    document.title = `${title} — Biblioteca dos Guardiões`;
  }, [title]);

  const slots = CREATOR_TABS.find((item) => item.id === tab)?.slots;
  let panel: ReactNode;
  if (tab === 'modelos') {
    panel = <Models look={look} set={set} />;
  } else if (tab === 'visuais' && saved) {
    panel = (
      <SavedLooks
        saved={saved}
        look={look}
        blocked={locked.length > 0}
        onUse={(chosen) => {
          set(() => chosen);
        }}
      />
    );
  } else if (tab === 'pele') {
    panel = (
      <div className="flex flex-col gap-8">
        <fieldset>
          <legend className="mb-3 font-display text-lg">Corpo</legend>
          <div className={GRID}>
            {BODIES.map(({ value, label }) => (
              <Choice
                key={value}
                label={label}
                look={{ ...displayLook(look), body: value }}
                zoom="corpo"
                selected={look.body === value}
                onSelect={() => {
                  set((current) => ({ ...current, body: value }));
                }}
              />
            ))}
          </div>
        </fieldset>
        <fieldset className="flex flex-col gap-3">
          <legend className="mb-3 font-display text-lg">Tom de pele</legend>
          <Swatches
            title="Tom de pele"
            palette={SKINS}
            value={look.skin}
            onChange={(skin) => {
              if (skin) set((current) => ({ ...current, skin }));
            }}
          />
        </fieldset>
      </div>
    );
  } else if (tab === 'mascote') {
    panel = (
      <fieldset className="flex flex-col gap-3">
        <legend className="mb-1 font-display text-lg">Mascote</legend>
        <p className="mb-3 text-sm text-muted">
          Um companheiro em miniatura. Dá para experimentar todos; para salvar, ganhe o seu no{' '}
          <Link to="/guarda-roupa" className="text-accent">
            guarda-roupa
          </Link>
          .
        </p>
        {look.pet && (
          <Swatches
            title="Cor do mascote"
            palette={OUTFIT_COLORS}
            value={look.petColor}
            onChange={(petColor) => {
              if (petColor) set((current) => ({ ...current, petColor }));
            }}
          />
        )}
        <div className={GRID}>
          {[{ ...NOTHING, color: look.petColor }, ...pets].map(
            ({ value, label, color, rarity, locked: missing }) => (
              <Choice
                key={value ?? 'nenhum'}
                label={label}
                rarity={rarity}
                locked={missing}
                look={{
                  ...look,
                  pet: value,
                  petColor: look.pet === value ? look.petColor : color,
                }}
                zoom={value ? 'mascote' : 'corpo'}
                selected={look.pet === value}
                onSelect={() => {
                  set((current) =>
                    current.pet === value ? current : { ...current, pet: value, petColor: color },
                  );
                }}
              />
            ),
          )}
        </div>
      </fieldset>
    );
  } else if (tab === 'efeito') {
    panel = (
      <fieldset className="flex flex-col gap-3">
        <legend className="mb-3 font-display text-lg">Em volta do personagem</legend>
        <div className={GRID}>
          {[NOTHING, ...auras].map(({ value, label, rarity, locked: missing }) => (
            <Choice
              key={value ?? 'nenhum'}
              label={label}
              rarity={rarity}
              locked={missing}
              look={{ ...look, aura: value }}
              zoom="corpo"
              effects
              selected={look.aura === value}
              onSelect={() => {
                set((current) => ({ ...current, aura: value }));
              }}
            />
          ))}
        </div>
      </fieldset>
    );
  } else if (tab === 'pedestal') {
    panel = <Stands look={look} wardrobe={wardrobe} set={set} />;
  } else if (tab === 'skins') {
    panel = (
      <fieldset className="flex flex-col gap-3">
        <legend className="mb-1 font-display text-lg">Skins completas</legend>
        {fullLegend(look) && (
          <StagePicker
            value={look.stage}
            finished={skins.find((skin) => skin.piece === look.outfit)?.finished ?? 0}
            onChange={(stage) => {
              set((current) => ({ ...current, stage }));
            }}
          />
        )}
        <p className="mb-3 text-sm text-muted">
          Dá para experimentar todas; salvar, só as suas. Veja como ganhar cada uma no{' '}
          <Link to="/guarda-roupa" className="text-accent">
            guarda-roupa
          </Link>
          .
        </p>
        <div className={GRID}>
          {skins.map((skin) => (
            <Choice
              key={skin.id}
              label={skin.name}
              locked={!skin.unlockedAt}
              rarity={skin.rarity}
              look={displaySkin(look, skin.piece)}
              zoom="corpo"
              selected={look.outfit === skin.piece && look.hat === skin.piece}
              onSelect={() => {
                set((current) => wearSkin(current, skin.piece));
              }}
            />
          ))}
        </div>
      </fieldset>
    );
  } else {
    panel = slots?.map((slot) => (
      <SlotPanel key={slot.key} slot={slot} look={look} owned={owned} set={set} />
    ));
  }

  const TOOL =
    'inline-flex h-11 items-center justify-center whitespace-nowrap rounded-lg border border-white/20 bg-black/40 px-4 text-sm font-medium backdrop-blur-sm hover:border-white/60 disabled:opacity-40 disabled:hover:border-white/20';

  return (
    <main
      aria-label={title}
      className="flex h-dvh flex-col bg-[#0c0c0e] bg-[radial-gradient(60%_70%_at_42%_50%,rgb(240_166_58/0.16),transparent)] side:bg-[radial-gradient(38%_62%_at_38%_52%,rgb(240_166_58/0.2),transparent)]"
    >
      <header className="flex items-center gap-3 border-b border-white/10 px-3 py-2.5 sm:px-6">
        <button
          type="button"
          className={cn(TOOL, 'border-transparent px-2 sm:px-4')}
          onClick={() => {
            if (changed) setLeaving(true);
            else void navigate(back);
          }}
        >
          Voltar
        </button>
        <h1 className="min-w-0 flex-1 truncate font-display text-lg sm:text-2xl">{title}</h1>
        <Button
          className="h-11 rounded-lg px-5 font-semibold"
          loading={saving}
          disabled={locked.length > 0 || !changed}
          onClick={() => {
            onSave(look);
          }}
        >
          Salvar
        </Button>
      </header>
      <div className="flex min-h-0 flex-1 flex-col side:grid max-lg:side:grid-cols-[8rem_minmax(0,1fr)_40%] lg:grid-cols-[12.5rem_minmax(0,1fr)_minmax(24rem,38%)]">
        <div
          role="group"
          aria-label="Partes do personagem"
          className="order-2 flex shrink-0 gap-1.5 overflow-x-auto border-b border-white/10 px-3 py-2.5 side:order-1 side:flex-col side:gap-1 side:overflow-y-auto side:border-b-0 side:border-r side:p-4"
        >
          {TABS.filter((item) => item.id !== 'visuais' || saved).map((item) => {
            const parts = CREATOR_TABS.find((candidate) => candidate.id === item.id)?.slots;
            return (
              <button
                key={item.id}
                type="button"
                aria-pressed={tab === item.id}
                onClick={() => {
                  setTab(item.id);
                }}
                className={cn(
                  'shrink-0 rounded-lg px-4 py-2.5 text-left side:py-2',
                  tab === item.id ? 'bg-accent text-on-accent' : 'hover:bg-white/[0.07]',
                )}
              >
                <span className="block font-medium">{item.label}</span>
                {parts && (
                  <span
                    className={cn(
                      'block truncate text-xs max-lg:hidden',
                      tab === item.id ? 'text-on-accent/80' : 'text-muted',
                    )}
                  >
                    {wearing(look, parts)}
                  </span>
                )}
              </button>
            );
          })}
        </div>
        <div className="relative order-1 h-[38dvh] shrink-0 side:order-2 side:h-auto">
          <Stage look={look} view={view} name={title} />
          <div className="absolute inset-x-3 top-3 flex justify-between gap-2 lg:inset-x-6 lg:top-5">
            <div className="flex gap-2">
              <button type="button" className={TOOL} disabled={!canUndo} onClick={undo}>
                Desfazer
              </button>
              <button
                type="button"
                className={cn(TOOL, 'max-sm:hidden sm:max-lg:landscape:hidden')}
                disabled={!canRedo}
                onClick={redo}
              >
                Refazer
              </button>
            </div>
            <button
              type="button"
              className={TOOL}
              onClick={() => {
                set((current) => ({ ...randomLook(), ...extras(current) }));
              }}
            >
              Me surpreenda
            </button>
          </div>
          <div className="absolute inset-x-3 bottom-3 flex items-end justify-between gap-2 lg:inset-x-6 lg:bottom-5">
            <div
              role="group"
              aria-label="Como ver"
              className="flex rounded-lg border border-white/20 bg-black/75 p-0.5 backdrop-blur-sm"
            >
              {(Object.entries(VIEWS) as [View, string][]).map(([key, label]) => (
                <button
                  key={key}
                  type="button"
                  aria-pressed={view === key}
                  onClick={() => {
                    setView(key);
                  }}
                  className={cn(
                    'h-10 rounded-md px-3 text-sm',
                    view === key ? 'bg-white/15 text-text' : 'text-muted hover:text-text',
                  )}
                >
                  {label}
                </button>
              ))}
            </div>
            <button
              type="button"
              className={cn(TOOL, 'max-xl:hidden')}
              disabled={!changed}
              onClick={() => {
                set(() => initial);
              }}
            >
              Voltar ao que estava salvo
            </button>
          </div>
        </div>
        <div className="order-3 flex min-h-0 flex-1 flex-col gap-8 overflow-y-auto p-4 side:border-l side:border-white/10 lg:p-6">
          {isWhole(look) && (
            <div className="mb-5 flex flex-wrap items-center justify-between gap-3 rounded-lg border border-white/15 bg-white/[0.05] px-4 py-3 text-sm">
              <p>
                {closedSkin(look)
                  ? 'Personagem pronto: o rosto, o cabelo e a roupa são dele. O seu fica guardado e volta quando você tirar a skin.'
                  : 'O Guardião vem inteiro. Escolha o corpo e as cores de pele, olhos, cabelo e moletom. Para trocar cada peça, monte por partes.'}
              </p>
              <button
                type="button"
                className={TOOL}
                onClick={() => {
                  set((current) => ({
                    ...current,
                    outfit: DEFAULT_LOOK.outfit,
                    outfitColor: DEFAULT_LOOK.outfitColor,
                    hat: null,
                  }));
                }}
              >
                {closedSkin(look) ? 'Tirar a skin' : 'Montar por partes'}
              </button>
            </div>
          )}
          {locked.length > 0 && (
            <p
              role="status"
              className="rounded-lg border border-accent/50 bg-accent/10 p-3 text-sm"
            >
              Você está experimentando {NAMES.format(locked.map((piece) => piece.name))}. Para
              salvar, ganhe no guarda-roupa ou escolha outra peça.
            </p>
          )}
          <FormError message={error} />
          {panel}
          {canReset && tab === 'modelos' && (
            <Button
              variant="ghost"
              className="self-start"
              disabled={saving}
              onClick={() => {
                onSave(null);
              }}
            >
              Voltar ao padrão do app
            </Button>
          )}
        </div>
      </div>
      <Dialog
        open={leaving}
        title="Sair sem salvar?"
        description="As mudanças deste personagem ainda não foram salvas."
        onClose={() => {
          setLeaving(false);
        }}
      >
        <div className="flex flex-wrap justify-end gap-2">
          <Button
            variant="ghost"
            onClick={() => {
              void navigate(back);
            }}
          >
            Sair sem salvar
          </Button>
          <Button
            onClick={() => {
              setLeaving(false);
            }}
          >
            Continuar montando
          </Button>
        </div>
      </Dialog>
    </main>
  );
}
