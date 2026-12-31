import { Link } from 'react-router';

import { callPet, repaintPet, unpaintPet, type CharacterLook } from '../../domain/characters/look';
import {
  GEAR_LABELS,
  GEAR_LEVELS,
  gearsOf,
  petKind,
  PETS,
  RIDE_LEVEL,
  type PetName,
} from '../../domain/characters/pets';
import { petLevelIn, type Wardrobe } from '../../domain/wardrobe/wardrobe';
import { cn } from '../../shared/cn';
import { RarityLabel } from '../wardrobe/Rarity';
import { petZones } from './alto/traje';
import { GRID, PieceChoice } from './Choice';
import { ColorZones } from './ColorZones';
import { PetLevel, PetStages } from './PetGrowth';
import { petPhoto } from './photos';

type Update = (update: (look: CharacterLook) => CharacterLook) => void;

const OPTION =
  'inline-flex h-10 items-center gap-2 rounded-lg border px-3.5 text-sm font-medium disabled:cursor-not-allowed disabled:opacity-45';

/** O que ele veste e se a pessoa vai montada. O que o nível ainda não abriu aparece, com o nível que falta. */
function Gear({ look, name, set }: { look: CharacterLook; name: PetName; set: Update }) {
  const gears = gearsOf(name);
  const { mount } = petKind(name);
  if (gears.length === 0) return null;
  return (
    <section aria-label="Traje do mascote" className="flex flex-col gap-3">
      <h3 className="text-sm font-medium">Traje</h3>
      <div role="group" aria-label="Traje" className="flex flex-wrap gap-2">
        {[null, ...gears].map((gear) => {
          const need = gear ? GEAR_LEVELS[gear] : 1;
          const open = look.petLevel >= need;
          return (
            <button
              key={gear ?? 'nenhum'}
              type="button"
              aria-pressed={look.gear === gear}
              disabled={!open}
              onClick={() => {
                set((current) => ({ ...current, gear }));
              }}
              className={cn(
                OPTION,
                look.gear === gear
                  ? 'border-accent bg-accent/15 text-accent'
                  : 'border-white/20 hover:border-white/50',
              )}
            >
              {gear ? GEAR_LABELS[gear] : 'Sem traje'}{' '}
              {!open && <span className="font-normal">nível {need}</span>}
            </button>
          );
        })}
      </div>
      {mount && (
        <button
          type="button"
          role="switch"
          aria-checked={look.ride}
          disabled={look.petLevel < RIDE_LEVEL}
          onClick={() => {
            set((current) => ({ ...current, ride: !current.ride }));
          }}
          className={cn(OPTION, 'justify-between self-start border-white/20 hover:border-white/50')}
        >
          Ir montado{' '}
          {look.petLevel < RIDE_LEVEL ? (
            <span className="font-normal">nível {RIDE_LEVEL}</span>
          ) : (
            <span
              aria-hidden="true"
              className={cn(
                'relative h-5 w-9 rounded-full transition-colors',
                look.ride ? 'bg-accent' : 'bg-white/20',
              )}
            >
              <span
                className={cn(
                  'absolute top-0.5 size-4 rounded-full bg-white transition-[left]',
                  look.ride ? 'left-[1.125rem]' : 'left-0.5',
                )}
              />
            </span>
          )}
        </button>
      )}
    </section>
  );
}

/** O mascote no criador (ADR-123): o nível, as fases, o traje, as cores e a escolha de qual vai junto. */
export function PetPanel({
  look,
  wardrobe,
  stage,
  onStage,
  set,
}: {
  look: CharacterLook;
  wardrobe: Wardrobe | undefined;
  /** A fase que a pessoa está espiando no 3D. */
  stage: number | null;
  onStage: (stage: number | null) => void;
  set: Update;
}) {
  const { pet } = look;
  const pieces = PETS.flatMap(({ value, label }) => {
    const piece = wardrobe?.pieces.find(({ assetRef }) => assetRef === `mascote-${value}`);
    return piece ? [{ value, label, piece }] : [];
  });
  const mine = pieces.find(({ value }) => value === pet)?.piece ?? null;
  return (
    <div className="flex flex-col gap-7">
      {pet && (
        <div className="flex flex-col gap-5">
          <header>
            <h2 className="font-display text-xl">
              {petKind(pet).label}
              <RarityLabel rarity={mine?.rarity ?? null} className="mt-0.5" />
            </h2>
            <p className="mt-1 text-sm text-muted">{petKind(pet).motto}.</p>
          </header>
          {mine?.unlockedAt && mine.growth ? (
            <PetLevel growth={mine.growth} />
          ) : (
            <p className="text-sm">
              Você está experimentando. Para levar com você, ganhe no{' '}
              <Link to="/guarda-roupa" className="text-accent">
                guarda-roupa
              </Link>
              .
            </p>
          )}
          <section aria-label="Fases" className="flex flex-col gap-2">
            <p className="text-sm text-muted">
              Ele cresce com o XP que você ganha enquanto está com você. Toque numa fase para ver
              como fica.
            </p>
            <PetStages
              name={pet}
              level={mine?.unlockedAt ? look.petLevel : null}
              picked={stage}
              onPick={(next) => {
                onStage(next === stage ? null : next);
              }}
            />
            {stage !== null && (
              <button
                type="button"
                className="self-start text-sm text-accent underline-offset-4 hover:underline"
                onClick={() => {
                  onStage(null);
                }}
              >
                Voltar ao tamanho de agora
              </button>
            )}
          </section>
          <Gear look={look} name={pet} set={set} />
          <ColorZones
            key={pet}
            piece={petKind(pet).label}
            zones={petZones(look)}
            onPaint={(zone, own) => {
              set((current) => repaintPet(current, zone, own));
            }}
            onReset={() => {
              set(unpaintPet);
            }}
          />
        </div>
      )}
      <fieldset className="flex flex-col gap-3">
        <legend className="mb-3 font-display text-lg">Quem vai com você</legend>
        <div className={GRID}>
          <PieceChoice
            label="Ninguém"
            photo={null}
            selected={pet === null}
            onSelect={() => {
              onStage(null);
              set((current) => callPet(current, null, 1));
            }}
          />
          {pieces.map(({ value, label, piece }) => (
            <PieceChoice
              key={value}
              label={label}
              photo={petPhoto(value)}
              rarity={piece.rarity}
              locked={piece.unlockedAt === null}
              selected={pet === value}
              onSelect={() => {
                onStage(null);
                set((current) => callPet(current, value, petLevelIn(wardrobe, value)));
              }}
            />
          ))}
        </div>
      </fieldset>
    </div>
  );
}
