import { petOf, type CharacterLook } from '../../domain/characters/look';
import { petKind, petSize } from '../../domain/characters/pets';
import { cn } from '../../shared/cn';
import { Lights } from '../../shared/fx/Effects';
import { CharacterFigure } from '../characters/CharacterFigure';
import { ROOM_SPOTS, setBack } from '../characters/pictures';
import { roomArt, roomDecor } from './rooms';

const WHOLE = 'absolute inset-0 size-full';
const share = (value: number) => `${String(value * 100)}%`;
/** Na garagem eles sentam em pufes, mais perto do chão. */
const LOW = 0.049;

/** Quem está sentado, no lugar dele do sofá. */
function Seat({ look, side, low }: { look: CharacterLook; side: 'esq' | 'dir'; low: boolean }) {
  const [left, top, width, height] = ROOM_SPOTS[side];
  return (
    <span
      className="absolute"
      style={{
        left: share(left),
        top: share(top + (low ? LOW : 0)),
        width: share(width),
        height: share(height),
      }}
    >
      <CharacterFigure look={look} pose={side} className="size-full" />
    </span>
  );
}

/**
 * O mascote de cada um mora na sala, do lado do dono e virado para o meio: no chão, na frente do sofá, ou voando atrás dele, para a
 * asa não passar no rosto de ninguém. `flying`: qual dos dois é a vez de desenhar.
 */
function RoomPet({
  look,
  side,
  flying,
}: {
  look: CharacterLook;
  side: 'esq' | 'dir';
  flying: boolean;
}) {
  const pet = petOf(look);
  if (!pet) return null;
  const [right, top, width, height] = ROOM_SPOTS.chao;
  const { flies, mount } = petKind(pet.name);
  if ((flies && !mount) !== flying) return null;
  const size = petSize(pet.name, pet.level);
  return (
    <span
      data-mascote={pet.name}
      className="absolute"
      style={{
        left: share(side === 'dir' ? right : 1 - right - width),
        top: share(top),
        width: share(width),
        height: share(height),
      }}
    >
      <span
        className="absolute left-1/2 aspect-[4/1] -translate-1/2 bg-[radial-gradient(closest-side,rgb(0_0_0/0.65),transparent)]"
        style={{
          top: share(0.914 - setBack(size) * 0.052),
          width: share(size * 0.5),
          opacity: flying ? 0.5 : 1,
        }}
      />
      <CharacterFigure
        look={look}
        pose="chao"
        className={cn(WHOLE, side === 'esq' && '-scale-x-100')}
      />
    </span>
  );
}

/** O estalo do soquinho, onde os punhos se encontram. */
function Spark({ low }: { low: boolean }) {
  return (
    <svg
      viewBox="0 0 100 50"
      aria-hidden="true"
      className="fx-breathe absolute left-[47.6%] w-[8%] -translate-x-1/2 -translate-y-full stroke-[#ffe6a8] drop-shadow-[0_0_6px_#ffb347]"
      style={{ top: share(0.5 + (low ? LOW : 0)) }}
      strokeWidth="3.4"
      strokeLinecap="round"
    >
      {Array.from({ length: 9 }, (_, index) => {
        const angle = Math.PI * (0.08 + (0.84 * index) / 8);
        const [near, far] = [23, index % 2 ? 44 : 36];
        return (
          <path
            key={index}
            d={`M${String(50 - Math.cos(angle) * near)} ${String(50 - Math.sin(angle) * near)}L${String(50 - Math.cos(angle) * far)} ${String(50 - Math.sin(angle) * far)}`}
          />
        );
      })}
    </svg>
  );
}

/** A sala da dupla (ADR-126) com quem está no sofá e os mascotes no chão. A altura vem de quem usa. */
export function RoomScene({
  level,
  mine,
  friend = null,
  party = null,
  decor = null,
  className,
}: {
  level: number;
  mine: CharacterLook;
  friend?: CharacterLook | null;
  /** O enfeite da festa de agora (`partyArt`). */
  party?: string | null;
  /** O que a pessoa pôs na sala (`sala-…`). */
  decor?: string | null;
  className?: string;
}) {
  const { room, front, lights } = roomArt(level);
  const decoration = roomDecor(decor);
  const low = level <= 1;
  return (
    <div className={cn('aspect-[2000/760]', className)}>
      <img src={room} alt="" className={WHOLE} />
      <Lights layers={lights} calm />
      {party && party !== decoration?.art && <img src={party} alt="" className={WHOLE} />}
      {decoration && (
        <>
          <img src={decoration.art} alt="" className={WHOLE} />
          <Lights layers={decoration.lights} />
        </>
      )}
      <RoomPet look={mine} side="esq" flying />
      {friend && <RoomPet look={friend} side="dir" flying />}
      <Seat look={mine} side="esq" low={low} />
      {friend && <Seat look={friend} side="dir" low={low} />}
      {friend && <Spark low={low} />}
      <RoomPet look={mine} side="esq" flying={false} />
      {friend && <RoomPet look={friend} side="dir" flying={false} />}
      <img src={front} alt="" className={WHOLE} />
    </div>
  );
}
