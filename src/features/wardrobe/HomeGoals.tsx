import { Link } from 'react-router';

import { questLabel } from '../../domain/wardrobe/quests';
import {
  currentMission,
  missions,
  TRACKS,
  type Mission,
  type Track,
} from '../../domain/wardrobe/wardrobe';
import { cn } from '../../shared/cn';
import { useMyLook } from '../companions/use-companions';
import { useWardrobe } from '../progress/use-progress';
import { Bar, QuestCount } from './QuestList';
import { RewardArt } from './RewardArt';
import { GHOST_LIGHT, TRACK_INFO } from './tracks';

/** A etapa mais perto do fim e quantas faltam depois dela. */
function NextStep({ mission }: { mission: Mission }) {
  const missing = mission.quests
    .filter((quest) => !quest.done)
    .sort((a, b) => b.value / b.target - a.value / a.target);
  const [next] = missing;
  if (!next) {
    return <span className="text-emerald-300">Missão cumprida. É só resgatar.</span>;
  }
  return (
    <>
      <span>{questLabel(next)}</span>
      <Bar value={next.value} target={next.target} label={questLabel(next)} />
      <span className="flex justify-between gap-3 text-muted">
        <QuestCount quest={next} />
        {missing.length > 1 && (
          <span>
            e mais {missing.length - 1} {missing.length === 2 ? 'etapa' : 'etapas'}
          </span>
        )}
      </span>
    </>
  );
}

/** As missões de agora no Início (ADR-125); a trilha livre convida a escolher. */
export function HomeGoals() {
  const look = useMyLook();
  const wardrobe = useWardrobe().data;
  const list = wardrobe ? missions(wardrobe) : [];
  const left = TRACKS.filter((track) => list.some((mission) => mission.track === track));
  if (left.length === 0) {
    return null;
  }
  const card = (track: Track) => {
    const mission = currentMission(list, track);
    const { label, pick, to, ghost } = TRACK_INFO[track];
    return (
      <Link
        to={mission ? `/guarda-roupa#${mission.id}` : to}
        className={cn(
          'flex h-full items-center gap-4 overflow-hidden rounded-2xl border p-3 pr-5 transition-colors hover:border-accent',
          mission
            ? 'bg-[radial-gradient(circle_at_18%_50%,rgb(240_166_58/0.24),transparent_55%)]'
            : 'border-dashed',
          mission?.ready ? 'border-emerald-400/70' : 'border-border-strong',
        )}
      >
        <span
          aria-hidden="true"
          className="grid w-28 shrink-0 place-items-center xl:w-32"
          style={mission ? undefined : { backgroundImage: GHOST_LIGHT }}
        >
          <RewardArt {...(mission ?? ghost)} look={look} ghost={!mission} className="w-full" />
        </span>
        <span className="flex min-w-0 flex-1 flex-col gap-2 text-sm">
          <span>
            <span className="block text-muted">{label}</span>
            {mission && (
              <span className="block font-display text-lg leading-tight">{mission.name}</span>
            )}
          </span>
          {mission ? (
            <NextStep mission={mission} />
          ) : (
            <span className="font-medium text-accent">{pick}</span>
          )}
        </span>
      </Link>
    );
  };
  return (
    <section aria-labelledby="titulo-skins" className="flex flex-col gap-4">
      <div className="flex items-baseline justify-between gap-3">
        <h2 id="titulo-skins" className="font-display text-xl">
          Para conquistar
        </h2>
        <Link to="/guarda-roupa" className="text-sm text-accent hover:underline tap">
          Ver Guarda-roupa
        </Link>
      </div>
      <ul className="grid gap-4 md:grid-cols-3">
        {left.map((track) => (
          <li key={track}>{card(track)}</li>
        ))}
      </ul>
    </section>
  );
}
