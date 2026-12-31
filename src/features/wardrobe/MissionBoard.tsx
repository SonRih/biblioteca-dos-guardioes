import { Link } from 'react-router';

import type { CharacterLook } from '../../domain/characters/look';
import {
  currentMission,
  missions,
  TRACKS,
  type Mission,
  type Track,
  type Wardrobe,
} from '../../domain/wardrobe/wardrobe';
import { cn } from '../../shared/cn';
import { Button } from '../../shared/ui/Button';
import { useClaimSkin } from '../progress/use-progress';
import { QuestList } from './QuestList';
import { RarityLabel } from './Rarity';
import { RARITY_FRAMES, rarityLight } from './rarity-frames';
import { RewardArt } from './RewardArt';
import { GHOST_LIGHT, TRACK_INFO } from './tracks';

const LINK =
  'inline-flex h-9 items-center justify-center self-start rounded-md border border-border-strong bg-surface-raised px-3 text-sm font-medium hover:border-accent/60';

function Slot({
  track,
  mission,
  look,
  onClaimed,
}: {
  track: Track;
  mission: Mission | null;
  look: CharacterLook;
  onClaimed: (mission: Mission) => void;
}) {
  const claim = useClaimSkin();
  const { label, pick, to, ghost } = TRACK_INFO[track];
  const rarity = mission?.rarity ?? 'UNCOMMON';
  return (
    <li
      className={cn(
        'relative isolate flex gap-4 overflow-hidden rounded-2xl border p-4 sm:gap-6 sm:p-5 lg:flex-col xl:flex-row',
        mission
          ? cn('bg-surface', RARITY_FRAMES[rarity].border)
          : 'border-dashed border-border-strong',
      )}
    >
      <div
        aria-hidden="true"
        className="grid w-28 shrink-0 place-items-center sm:w-44 lg:w-full xl:w-40 2xl:w-48"
        style={{ backgroundImage: mission ? rarityLight(rarity) : GHOST_LIGHT }}
      >
        <RewardArt
          {...(mission ?? ghost)}
          look={look}
          ghost={!mission}
          className="mx-auto h-40 w-auto max-w-full sm:h-48 lg:h-56 xl:h-44 2xl:h-56"
        />
      </div>
      <div className="flex min-w-0 flex-1 flex-col gap-3">
        <div>
          <p className="text-sm text-muted">{label}</p>
          <h3 className="font-display text-xl leading-tight">
            {mission?.name ?? 'Nenhuma missão escolhida'}
            <RarityLabel rarity={mission?.rarity ?? null} className="mt-1" />
          </h3>
        </div>
        {mission && <QuestList quests={mission.quests} />}
        {mission?.ready ? (
          <Button
            className="self-start"
            loading={claim.isPending}
            onClick={() => {
              claim.mutate(
                { id: mission.id, name: mission.name, quiet: true },
                {
                  onSuccess: () => {
                    onClaimed(mission);
                  },
                },
              );
            }}
          >
            Resgatar
          </Button>
        ) : (
          <Link to={to} className={cn(LINK, mission ? 'mt-auto' : 'border-accent text-accent')}>
            {mission ? 'Trocar de missão' : pick}
          </Link>
        )}
      </div>
    </li>
  );
}

/** As missões de agora (ADR-125): uma skin, um mascote e um efeito ou pedestal, correndo juntas. */
export function MissionBoard({
  wardrobe,
  look,
  onClaimed,
}: {
  wardrobe: Wardrobe;
  look: CharacterLook;
  onClaimed: (mission: Mission) => void;
}) {
  const list = missions(wardrobe);
  const left = TRACKS.filter((track) => list.some((mission) => mission.track === track));
  if (left.length === 0) return null;
  const forgotten = list.filter((mission) => mission.ready && !mission.chosen);
  return (
    <section aria-labelledby="titulo-missoes" className="flex flex-col gap-4">
      <div>
        <h2 id="titulo-missoes" className="font-display text-2xl">
          Suas missões
        </h2>
        <p className="max-w-3xl text-muted">
          Uma de cada por vez, e as três correm juntas. Só conta o que você registrar com a missão
          escolhida. Trocar não apaga o que já foi feito.
        </p>
      </div>
      <ul className="grid gap-4 lg:grid-cols-3">
        {left.map((track) => (
          <Slot
            key={track}
            track={track}
            mission={currentMission(list, track)}
            look={look}
            onClaimed={onClaimed}
          />
        ))}
      </ul>
      {forgotten.length > 0 && (
        <p>
          Prontas para resgatar:{' '}
          {forgotten.map((mission, index) => (
            <span key={mission.id}>
              {index > 0 && ', '}
              <Link to={`/guarda-roupa#${mission.id}`} className="text-accent underline">
                {mission.name}
              </Link>
            </span>
          ))}
          .
        </p>
      )}
    </section>
  );
}
