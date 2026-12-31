import { useEffect, useRef, useState, type ReactNode } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router';

import { AURAS, BODIES, LEGENDS, SKINS, STANDS, type Style } from '../../domain/characters/catalog';
import {
  atStage,
  closedSkin,
  DEFAULT_LOOK,
  fullLegend,
  keepPet,
  PRESETS,
  randomLook,
  withoutPet,
  type CharacterLook,
} from '../../domain/characters/look';
import { skinModel } from '../../domain/wardrobe/models';
import {
  displayLook,
  lockedPieces,
  petLevelIn,
  standOpen,
  wearSkin,
  type Wardrobe,
} from '../../domain/wardrobe/wardrobe';
import { cn } from '../../shared/cn';
import { Button } from '../../shared/ui/Button';
import { Dialog } from '../../shared/ui/Dialog';
import { FormError } from '../../shared/ui/FormError';
import { useWardrobe } from '../progress/use-progress';
import { RarityLabel } from '../wardrobe/Rarity';
import { Choice, GRID } from './Choice';
import { Swatches } from './ColorZones';
import { CreatorStage } from './CreatorStage';
import { CREATOR_TABS, wearing, STAGE_MODES, type StageMode } from './creator-tabs';
import { PetPanel } from './PetPanel';
import { SavedLooks, type Saved } from './SavedLooks';
import { SlotPanel, SlotTabs, StyleFilter } from './SlotPanel';
import { StagePicker } from './StagePicker';
import { standArt } from './stands';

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

/** Mascote e efeito acompanham a pessoa: trocar de modelo não os tira. */
const dressed = (current: CharacterLook, model: CharacterLook): CharacterLook => ({
  ...keepPet(current, model),
  aura: current.aura,
});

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

/** O Guardião e a Guardiã primeiro: são o ponto de partida de todo mundo. */
const STARTERS = new Set(['guardiao', 'guardia']);
const MODELS = [
  ...PRESETS.filter(({ key }) => STARTERS.has(key)),
  ...PRESETS.filter(({ key }) => !STARTERS.has(key)),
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
            selected={
              JSON.stringify(preset.look) === JSON.stringify({ ...withoutPet(look), aura: null })
            }
            onSelect={() => {
              set((current) => dressed(current, preset.look));
            }}
          />
        ))}
      </div>
    </fieldset>
  );
}

/** Os pedestais: os de missão e presente, e os que cada coleção completa libera. Experimentar é livre; salvar, só os da pessoa. */
function Stands({
  look,
  wardrobe,
  set,
}: {
  look: CharacterLook;
  wardrobe: Wardrobe | undefined;
  set: (update: (look: CharacterLook) => CharacterLook) => void;
}) {
  // O de um presente que a pessoa ainda não abriu é surpresa: só aparece depois de ganho.
  const prizes = STANDS.flatMap(({ value, label }) => {
    const piece = wardrobe?.pieces.find((item) => item.assetRef === `pedestal-${value}`);
    return piece ? [{ value, label, rarity: piece.rarity }] : [];
  });
  const options = [
    { value: null, label: 'Automático', rarity: null },
    ...prizes,
    ...LEGENDS.map((legend) => ({ ...legend, rarity: null })),
  ];
  return (
    <fieldset className="flex flex-col gap-3">
      <legend className="mb-1 font-display text-lg">Pedestal</legend>
      <p className="mb-3 text-sm text-muted">
        No automático, cada roupa fica no pedestal dela. Os outros valem para qualquer roupa: uns
        vêm de missões, outros de completar uma coleção.
      </p>
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
        {options.map(({ value, label, rarity }) => {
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
                  src={standArt(value)}
                  alt=""
                  loading="lazy"
                  className={cn('w-full', !open && 'opacity-60 saturate-50')}
                />
              )}
              {label}
              <RarityLabel rarity={rarity} />
              {!open && (
                <span className="text-muted">
                  {rarity ? 'Falta ganhar' : 'Falta completar a coleção'}
                </span>
              )}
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
  // Quem vem do guarda-roupa já chega na parte pedida.
  const [asked] = useSearchParams();
  const [tab, setTab] = useState(() => {
    const part = asked.get('parte');
    return TABS.some(({ id }) => id === part) ? String(part) : 'modelos';
  });
  const [part, setPart] = useState<string | null>(null);
  /** A fase do mascote que está só sendo espiada: não muda o que vai ser salvo. */
  const [stage, setStage] = useState<number | null>(null);
  const [mode, setMode] = useState<StageMode>('perto');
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
  const changed = JSON.stringify(look) !== JSON.stringify(initial);
  // No celular as partes rolam para o lado: quem chega direto numa delas a vê marcada.
  const active = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    active.current?.scrollIntoView({ block: 'nearest', inline: 'center' });
  }, []);

  useEffect(() => {
    document.title = `${title} — Biblioteca dos Guardiões`;
  }, [title]);

  const slots = CREATOR_TABS.find((item) => item.id === tab)?.slots ?? [];
  const slot = slots.find(({ key }) => key === part) ?? slots[0];
  const closed = closedSkin(look);
  let panel: ReactNode;
  if (tab === 'modelos') {
    panel = <Models look={look} set={set} />;
  } else if (tab === 'visuais' && saved) {
    // O visual guardado não sabe quanto o mascote cresceu desde então.
    const items = saved.items.map((item) => {
      const { pet } = item.look;
      return pet ? { ...item, look: { ...item.look, petLevel: petLevelIn(wardrobe, pet) } } : item;
    });
    panel = (
      <SavedLooks
        saved={{ ...saved, items }}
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
    panel = <PetPanel look={look} wardrobe={wardrobe} stage={stage} onStage={setStage} set={set} />;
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
              look={skinModel(skin.piece)}
              selected={look.outfit === skin.piece && look.hat === skin.piece}
              onSelect={() => {
                set((current) => wearSkin(current, skin.piece));
              }}
            />
          ))}
        </div>
      </fieldset>
    );
  } else if (slot && (!closed || slot.key === 'outfit')) {
    panel = (
      <div className="flex flex-col gap-5">
        <SlotTabs
          slots={closed ? [slot] : slots}
          open={slot}
          onOpen={({ key }) => {
            setPart(key);
          }}
        />
        <SlotPanel key={slot.key} slot={slot} look={look} owned={owned} set={set} />
      </div>
    );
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
                ref={tab === item.id ? active : undefined}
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
        <div className="relative order-1 h-[42dvh] shrink-0 overflow-hidden side:order-2 side:h-auto">
          <CreatorStage
            look={tab === 'mascote' && stage !== null ? atStage(look, stage) : look}
            mode={mode}
            focus={tab === 'mascote' && look.pet ? 'mascote' : (slot?.view ?? 'corpo')}
            name={title}
          />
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
                set((current) => dressed(current, randomLook()));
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
              {(Object.entries(STAGE_MODES) as [StageMode, string][]).map(([key, label]) => (
                <button
                  key={key}
                  type="button"
                  aria-pressed={mode === key}
                  onClick={() => {
                    setMode(key);
                  }}
                  className={cn(
                    'h-10 rounded-md px-3 text-sm',
                    mode === key ? 'bg-white/15 text-text' : 'text-muted hover:text-text',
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
          {closed && (
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-white/15 bg-white/[0.05] px-4 py-3 text-sm">
              <p>
                Personagem pronto: o rosto, o cabelo e a roupa são dele. O seu fica guardado e volta
                quando você tirar a skin.
              </p>
              <button
                type="button"
                className={TOOL}
                onClick={() => {
                  set((current) =>
                    keepPet(current, {
                      ...current,
                      outfit: DEFAULT_LOOK.outfit,
                      hat: null,
                      paints: {},
                    }),
                  );
                }}
              >
                Tirar a skin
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
