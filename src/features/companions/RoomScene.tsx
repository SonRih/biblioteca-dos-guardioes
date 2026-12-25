import type { CharacterLook } from '../../domain/characters/look';
import { cn } from '../../shared/cn';
import { Lights } from '../../shared/fx/Effects';
import { CharacterFigure } from '../characters/CharacterFigure';
import cabra from './arte/sala-cabra.webp';
import { roomArt, roomDecor } from './rooms';

/** A sala de jogos com quem está no sofá. A altura vem de quem usa. */
export function RoomScene({
  level,
  mine,
  friend = null,
  party = false,
  decor = null,
  className,
}: {
  level: number;
  mine: CharacterLook;
  friend?: CharacterLook | null;
  /** Medalhões da cabra pendurados na sala durante o Ano Novo Chinês (ADR-094). */
  party?: boolean;
  /** O que a pessoa pôs no quarto (`sala-…`). */
  decor?: string | null;
  className?: string;
}) {
  const { room, front } = roomArt(level);
  const decoration = roomDecor(decor);
  // No primeiro nível eles sentam em almofadas, mais perto do chão.
  const seat = level <= 1 ? 'top-[4.9%]' : 'top-0';
  return (
    <div className={cn('aspect-[2000/760]', className)}>
      <img src={room} alt="" className="absolute inset-0 size-full" />
      {party && <img src={cabra} alt="" className="absolute inset-0 size-full" />}
      {decoration && (
        <>
          <img src={decoration.art} alt="" className="absolute inset-0 size-full" />
          <Lights layers={decoration.lights} />
        </>
      )}
      <CharacterFigure
        look={mine}
        pose="esq"
        className={cn('absolute left-[15.5%] h-[96%] w-[36%]', seat)}
      />
      {friend && (
        <CharacterFigure
          look={friend}
          pose="dir"
          className={cn('absolute left-[42%] h-[96%] w-[36%]', seat)}
        />
      )}
      {front && <img src={front} alt="" className="absolute inset-0 size-full" />}
    </div>
  );
}
