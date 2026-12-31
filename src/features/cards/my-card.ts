import type { CharacterLook } from '../../domain/characters/look';
import amanhecer from '../../shared/arte/amanhecer.webp';
import noite from '../../shared/arte/noite.webp';
import {
  display,
  drawCover,
  drawGame,
  loadFonts,
  loadImage,
  text,
  wrapText,
  type CardGame,
  type Context,
} from '../../shared/share/canvas';
import { readyPhoto } from '../characters/photos';
import { picture } from '../characters/pictures';

/** Formatos que as redes pedem, em pixels. */
export const FORMATS = {
  retrato: { label: 'Post', width: 1080, height: 1350 },
  historia: { label: 'Stories', width: 1080, height: 1920 },
  quadrado: { label: 'Quadrado', width: 1080, height: 1080 },
} as const;
export type Format = keyof typeof FORMATS;

export const SCENES = {
  noite: { label: 'Noite', art: noite, base: '#0a0b20', accent: '#ffd27a', focus: [0.12, 0] },
  amanhecer: {
    label: 'Amanhecer',
    art: amanhecer,
    base: '#170c0a',
    accent: '#ffb84d',
    focus: [0.8, 0.2],
  },
  grafite: { label: 'Grafite', art: null, base: '#141418', accent: '#f0a63a', focus: [0, 0] },
  violeta: { label: 'Violeta', art: null, base: '#24123f', accent: '#c9a6ff', focus: [0, 0] },
} as const;
export type Scene = keyof typeof SCENES;

export interface MyCard {
  format: Format;
  scene: Scene;
  name: string;
  title: string | null;
  /** Nulo quando a pessoa não quer o personagem no cartão. */
  look: CharacterLook | null;
  /** Rótulo e valor, até três; vazio quando a pessoa não quer números. */
  numbers: readonly (readonly [label: string, value: string])[];
  /** Até quatro jogos, na ordem escolhida. */
  games: readonly CardGame[];
}

const PAD = 80;

/** O mesmo conteúdo em texto, para leitor de tela. */
export function describeMyCard({ name, title, numbers, games, look }: MyCard): string {
  return [
    `Cartão de ${name}${title ? `, ${title}` : ''}`,
    look && 'com o personagem',
    ...numbers.map(([label, value]) => `${label}: ${value}`),
    games.length > 0 && `jogos: ${games.map((game) => game.title).join(', ')}`,
  ]
    .filter(Boolean)
    .join('; ');
}

function background(ctx: Context, scene: Scene, art: HTMLImageElement | null) {
  const { width, height } = ctx.canvas;
  const { base, accent, focus } = SCENES[scene];
  ctx.fillStyle = base;
  ctx.fillRect(0, 0, width, height);
  if (art) {
    drawCover(ctx, art, 0, 0, width, height, ...focus);
    const shade = ctx.createLinearGradient(0, 0, 0, height);
    shade.addColorStop(0, `${base}66`);
    shade.addColorStop(0.55, `${base}99`);
    shade.addColorStop(1, base);
    ctx.fillStyle = shade;
  } else {
    const light = ctx.createRadialGradient(
      width * 0.7,
      height * 0.4,
      0,
      width * 0.7,
      height * 0.4,
      width * 0.8,
    );
    light.addColorStop(0, `${accent}4d`);
    light.addColorStop(1, `${accent}00`);
    ctx.fillStyle = light;
  }
  ctx.fillRect(0, 0, width, height);
}

async function character(look: CharacterLook): Promise<HTMLImageElement | null> {
  try {
    return await loadImage(readyPhoto(look, 'pe') ?? (await picture(look, 'pe')));
  } catch {
    return null; // aparelho sem 3D: o cartão sai sem o personagem
  }
}

/** Monta num canvas à parte: trocar de opção rápido não mistura dois cartões. */
export async function renderMyCard(card: MyCard): Promise<HTMLCanvasElement | null> {
  const { width, height } = FORMATS[card.format];
  const { accent, art } = SCENES[card.scene];
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;
  const games = card.games.slice(0, 4);
  const [scene, figure, covers] = await Promise.all([
    loadImage(art),
    card.look ? character(card.look) : null,
    Promise.all(games.map((game) => loadImage(game.cover_url))),
    loadFonts(),
  ]);
  background(ctx, card.scene, scene);

  const gap = 24;
  const cover = (width - PAD * 2 - gap * 3) / 4;
  const floor = height - 130;
  const coversTop = games.length > 0 ? floor - cover * 1.5 : floor;

  if (figure) {
    // Os pés param logo acima das capas; o alto do boneco fica livre para o nome.
    const tall = Math.min(coversTop - 150, 980);
    const wide = tall * 0.8;
    const left = card.numbers.length > 0 ? width - wide * 0.98 : (width - wide) / 2;
    const feet = coversTop - 10;
    ctx.save();
    ctx.filter = 'none';
    const glow = ctx.createRadialGradient(
      left + wide / 2,
      feet - tall * 0.45,
      0,
      left + wide / 2,
      feet - tall * 0.45,
      wide * 0.62,
    );
    glow.addColorStop(0, `${accent}66`);
    glow.addColorStop(1, `${accent}00`);
    ctx.fillStyle = glow;
    ctx.fillRect(0, 0, width, height);
    ctx.fillStyle = 'rgb(0 0 0 / 0.45)';
    ctx.beginPath();
    ctx.ellipse(left + wide / 2, feet - tall * 0.06, wide * 0.27, tall * 0.03, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.drawImage(figure, left, feet - tall, wide, tall);
    ctx.restore();
  }

  const fit = (value: string, room: number) =>
    wrapText((part) => ctx.measureText(part).width, value, room, 1)[0] ?? '';
  ctx.textAlign = 'left';
  ctx.fillStyle = '#ffffff';
  ctx.shadowColor = 'rgb(0 0 0 / 0.5)';
  ctx.shadowBlur = 18;
  ctx.font = display(card.name.length > 14 ? 68 : 88);
  ctx.fillText(fit(card.name, width - PAD * 2), PAD, 150);
  if (card.title) {
    ctx.fillStyle = accent;
    ctx.font = display(38, 700);
    ctx.fillText(fit(card.title, width - PAD * 2), PAD, 212);
  }
  const step = card.format === 'quadrado' ? 118 : 150;
  let y = card.format === 'historia' ? 420 : card.format === 'quadrado' ? 312 : 350;
  for (const [label, value] of card.numbers) {
    ctx.fillStyle = '#ffffff';
    ctx.font = display(72);
    ctx.fillText(fit(value, 400), PAD, y);
    ctx.fillStyle = 'rgb(255 255 255 / 0.8)';
    ctx.font = text(32, 600);
    ctx.fillText(label, PAD, y + 42);
    y += step;
  }
  ctx.shadowBlur = 0;

  const row = games.length * cover + (games.length - 1) * gap;
  games.forEach((game, index) => {
    const x = (width - row) / 2 + index * (cover + gap);
    drawGame(ctx, game, covers[index] ?? null, x, coversTop, cover);
  });

  ctx.fillStyle = accent;
  ctx.font = text(32, 600);
  ctx.textAlign = 'center';
  ctx.fillText('Biblioteca dos Guardiões', width / 2, height - 50);
  return canvas;
}
