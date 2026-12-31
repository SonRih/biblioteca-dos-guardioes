import type { CharacterLook } from '../../domain/characters/look';
import { skinModel } from '../../domain/wardrobe/models';
import {
  displaySkin,
  skinPiece,
  type EventPrize,
  type GameEvent,
} from '../../domain/wardrobe/wardrobe';
import { cn } from '../../shared/cn';
import { Button } from '../../shared/ui/Button';
import { avatarFrameArt } from '../account/components/avatar-borders';
import { CharacterFigure } from '../characters/CharacterFigure';
import { TurnButton } from '../characters/TurnButton';
import { roomDecor } from '../companions/rooms';
import { useUserClock } from '../journey/use-journey';
import { ProfileBanner } from '../profile/ProfileBanner';
import { useClaimSkin } from '../progress/use-progress';
import { eventInfo, eventWhen } from './event';
import { QuestList } from './QuestList';
import { RoomPreview } from './RoomPreview';

/** Só a skin gira; moldura, banner e sala não têm costas. */
function TurnPrize({ prize, look }: { prize: EventPrize; look: CharacterLook }) {
  const piece = skinPiece(prize.assetRef);
  return piece ? <TurnButton look={displaySkin(look, piece)} name={prize.name} /> : null;
}

function Prize({ prize, look }: { prize: EventPrize; look: CharacterLook }) {
  const piece = skinPiece(prize.assetRef);
  if (piece) {
    return <CharacterFigure look={skinModel(piece)} className="h-44 w-auto" />;
  }
  if (roomDecor(prize.assetRef)) {
    return <RoomPreview look={look} decor={prize.assetRef} className="max-w-72" />;
  }
  const frame = avatarFrameArt(prize.assetRef);
  if (frame) {
    return <img src={frame} alt="" className="size-36" />;
  }
  return (
    <span className="relative block aspect-[5/2] w-full max-w-72 overflow-hidden rounded-lg">
      <ProfileBanner art={prize.assetRef} shaded={false} />
    </span>
  );
}

/** O evento de agora ou o próximo: missões e o baú com um prêmio para escolher. */
export function EventPanel({
  event,
  look,
  onClaimed,
}: {
  event: GameEvent;
  look: CharacterLook;
  onClaimed: (prize: EventPrize) => void;
}) {
  const { today } = useUserClock();
  const claim = useClaimSkin();
  const ready = event.open && event.done >= event.needs && event.picked === null;
  const missing = event.needs - event.done;
  const info = eventInfo(event.series);
  const titleId = `titulo-evento-${event.key}`;
  return (
    <section
      id={event.key}
      aria-labelledby={titleId}
      className="relative isolate scroll-mt-24 overflow-hidden rounded-3xl border border-[#c8231c]/60 bg-[#1b0b1f]"
    >
      <img
        src={info?.art}
        alt=""
        className="h-40 w-full object-cover object-[72%_50%] [mask-image:linear-gradient(black_55%,transparent)] sm:h-64 2xl:h-80"
      />
      <div className="flex flex-col gap-6 p-5 pt-0 sm:p-8 sm:pt-0">
        <div className="-mt-6 flex flex-wrap items-baseline justify-between gap-x-6 gap-y-1">
          <h2 id={titleId} className="font-display text-3xl sm:text-4xl">
            {event.name}
          </h2>
          <p className="text-[#ffc98a]">{eventWhen(event, today)}</p>
        </div>
        <div className="grid grid-cols-[minmax(0,1fr)] gap-8 lg:grid-cols-[minmax(0,2fr)_minmax(0,3fr)]">
          <div className="flex flex-col gap-4">
            <p>
              {event.picked
                ? info?.after
                : ready
                  ? 'Missões cumpridas. Escolha um prêmio.'
                  : event.open
                    ? `Cumpra mais ${missing === 1 ? 'uma missão' : `${String(missing)} missões`} para abrir o baú e escolher um prêmio.`
                    : `Cumpra ${String(event.needs)} das ${String(event.quests.length)} missões durante o evento para abrir o baú e escolher um prêmio.`}
            </p>
            <QuestList quests={event.quests} />
            <p className="text-sm text-muted">
              Vale o que você registrar aqui durante o evento. Importação não conta.
            </p>
          </div>
          <ul aria-label="Prêmios do baú" className="grid gap-4 sm:grid-cols-3">
            {event.prizes.map((prize) => (
              <li
                key={prize.id}
                className={cn(
                  'flex flex-col items-center gap-3 rounded-2xl border bg-black/25 p-4 text-center',
                  prize.owned ? 'border-accent' : 'border-white/10',
                )}
              >
                <span aria-hidden="true" className="grid h-44 w-full place-items-center">
                  <Prize prize={prize} look={look} />
                </span>
                <span className="font-display leading-tight">
                  {prize.name}
                  {prize.unique && (
                    <span className="mt-1 block font-sans text-sm text-[#a9e0ff]">
                      Só nesta edição, não volta
                    </span>
                  )}
                </span>
                <TurnPrize prize={prize} look={look} />
                {prize.owned ? (
                  <span className="mt-auto text-sm text-accent">É seu</span>
                ) : (
                  ready && (
                    <Button
                      size="sm"
                      className="mt-auto"
                      loading={claim.isPending && claim.variables.id === prize.id}
                      disabled={claim.isPending}
                      aria-label={`Escolher ${prize.name}`}
                      onClick={() => {
                        claim.mutate(
                          {
                            id: prize.id,
                            name: prize.name,
                            eventKey: event.key,
                            quiet: skinPiece(prize.assetRef) !== null,
                          },
                          {
                            onSuccess: () => {
                              onClaimed(prize);
                            },
                          },
                        );
                      }}
                    >
                      Escolher
                    </Button>
                  )
                )}
              </li>
            ))}
          </ul>
        </div>
      </div>
    </section>
  );
}
