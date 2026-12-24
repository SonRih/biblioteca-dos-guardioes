import { companionKey, type Companion } from '../../domain/companions/types';
import arqueira from './arte/heroi-arqueira.webp';
import astronauta from './arte/heroi-astronauta.webp';
import cavaleiro from './arte/heroi-cavaleiro.webp';
import mago from './arte/heroi-mago.webp';
import ninja from './arte/heroi-ninja.webp';
import pirata from './arte/heroi-pirata.webp';
import samurai from './arte/heroi-samurai.webp';
import viking from './arte/heroi-viking.webp';

/**
 * Bonecos 3D dos heróis sem foto (pedido do dono, 24/12). Arte própria, gerada por
 * `scripts/arte/herois.py`. São genéricos: não descrevem a pessoa, só dão um rosto ao card.
 * `hint`: quando o nome do herói lembra um boneco ("samuraik"), ele fica com esse.
 */
export const HERO_FIGURES = [
  { hint: 'cavaleir', src: cavaleiro },
  { hint: 'arqueir', src: arqueira },
  { hint: 'samurai', src: samurai },
  { hint: 'astronaut', src: astronauta },
  { hint: 'mago', src: mago },
  { hint: 'ninja', src: ninja },
  { hint: 'viking', src: viking },
  { hint: 'pirata', src: pirata },
] as const;

type Hero = Pick<Companion, 'id' | 'name' | 'nickname'>;

/**
 * Boneco de cada herói, na ordem do cadastro (o id é UUID v7: ordenar por id é ordenar por data),
 * repetindo o mínimo possível. Quem já tem um não muda quando entra gente nova.
 */
export function heroFigure(id: string, heroes: readonly Hero[]): string {
  const uses = HERO_FIGURES.map(() => 0);
  for (const hero of [...heroes].sort((a, b) => (a.id < b.id ? -1 : 1))) {
    const label = companionKey(`${hero.name} ${hero.nickname ?? ''}`);
    const named = HERO_FIGURES.findIndex((figure) => label.includes(figure.hint));
    const chosen = named >= 0 ? named : uses.indexOf(Math.min(...uses));
    uses[chosen] = (uses[chosen] ?? 0) + 1;
    if (hero.id === id) {
      return HERO_FIGURES[chosen]?.src ?? HERO_FIGURES[0].src;
    }
  }
  return HERO_FIGURES[0].src;
}
