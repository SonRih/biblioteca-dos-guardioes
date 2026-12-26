import type { PlayerStyle } from '../../domain/stats/player-style';
import type { Retrospective } from '../../domain/stats/retrospective';
import amanhecer from '../../shared/arte/amanhecer.webp';
import noite from '../../shared/arte/noite.webp';
import { formatCount, formatTime } from '../stats/format';
import { STYLE_ART } from '../progress/style-art';
import {
  display,
  drawCover,
  drawGame,
  loadFonts,
  loadImage,
  paragraph,
  text,
  wrapText,
  type CardGame,
  type Context,
} from '../../shared/share/canvas';

/**
 * Cartões da Retrospectiva em imagem (ADR-090): desenhados no aparelho, em 1080 × 1350. Nada é
 * enviado: baixar ou compartilhar é decisão de quem está vendo.
 */
export const CARD_WIDTH = 1080;
export const CARD_HEIGHT = 1350;

export interface CardData {
  retro: Retrospective;
  name: string;
  style: PlayerStyle | null;
  /** Jogos zerados no ano, para o cartão da estante. */
  completed: CardGame[];
}

export const CARD_KINDS = ['resumo', 'jogo', 'estilo', 'zerados'] as const;
export type CardKind = (typeof CARD_KINDS)[number];

export const CARD_LABELS: Record<CardKind, string> = {
  resumo: 'O ano',
  jogo: 'Jogo mais jogado',
  estilo: 'Meu estilo',
  zerados: 'Zerados',
};

export function yearSeconds(retro: Retrospective): number {
  const { playtime } = retro.recap.overview;
  return playtime.sessions_seconds + playtime.approx_seconds;
}

/** Só os cartões que têm dado para mostrar. */
export function availableCards({ retro, style, completed }: CardData): CardKind[] {
  return CARD_KINDS.filter(
    (kind) =>
      kind === 'resumo' ||
      (kind === 'jogo' && Boolean(retro.recap.top_games[0]?.title)) ||
      (kind === 'estilo' && style !== null) ||
      (kind === 'zerados' && completed.length > 0),
  );
}

/** O mesmo conteúdo em texto, para leitor de tela. */
export function describeCard(kind: CardKind, data: CardData): string {
  const { retro, name, style, completed } = data;
  const year = String(retro.recap.year);
  const top = retro.recap.top_games[0];
  if (kind === 'jogo') {
    return `Cartão de ${name}: ${top?.title ?? ''} foi o jogo mais jogado de ${year}, com ${formatTime(top?.value ?? 0)}.`;
  }
  if (kind === 'estilo') {
    return `Cartão de ${name}: em ${year}, ${style?.name ?? ''}. ${style?.reason ?? ''}`;
  }
  if (kind === 'zerados') {
    return `Cartão de ${name}: zerados de ${year}: ${completed.map((game) => game.title).join(', ')}.`;
  }
  return `Cartão de ${name}: ${year}. ${summaryRows(retro)
    .map(([label, value]) => `${label}: ${value}`)
    .join('; ')}.`;
}

function summaryRows(retro: Retrospective): [string, string][] {
  const { recap } = retro;
  const rows: [string, string][] = [
    ['Tempo de jogo', formatTime(yearSeconds(retro))],
    ['Jogos zerados', formatCount(recap.overview.completions.unique_games)],
    ['Dias de jornada', formatCount(recap.activity.active_days)],
  ];
  if (recap.top_games[0]?.title) rows.push(['Mais jogado', recap.top_games[0].title]);
  if (recap.top_genres[0]?.label) rows.push(['Gênero', recap.top_genres[0].label]);
  return rows;
}

function shade(ctx: Context, stops: [number, string][]) {
  const fill = ctx.createLinearGradient(0, 0, 0, CARD_HEIGHT);
  for (const [at, color] of stops) fill.addColorStop(at, color);
  ctx.fillStyle = fill;
  ctx.fillRect(0, 0, CARD_WIDTH, CARD_HEIGHT);
}

const PAD = 80;
const INNER = CARD_WIDTH - PAD * 2;

function signature(ctx: Context, name: string, color: string) {
  ctx.fillStyle = color;
  ctx.font = text(32, 600);
  ctx.textAlign = 'left';
  ctx.fillText('Biblioteca dos Guardiões', PAD, CARD_HEIGHT - 64);
  ctx.textAlign = 'right';
  const [short = ''] = wrapText((value) => ctx.measureText(value).width, name, 420, 1);
  ctx.fillText(short, CARD_WIDTH - PAD, CARD_HEIGHT - 64);
  ctx.textAlign = 'left';
}

async function drawSummary(ctx: Context, { retro, name }: CardData) {
  const covers = retro.recap.top_games
    .flatMap((game) =>
      game.title ? [{ title: game.title, cover_url: game.cover_url ?? null }] : [],
    )
    .slice(0, 4);
  const [art, ...images] = await Promise.all([
    loadImage(amanhecer),
    ...covers.map((game) => loadImage(game.cover_url)),
  ]);
  if (art) drawCover(ctx, art, 0, 0, CARD_WIDTH, 760, 0.8, 0.2);
  shade(ctx, [
    [0, 'rgb(40 14 8 / 0.5)'],
    [0.3, 'rgb(40 14 8 / 0.45)'],
    [0.54, '#170c0a'],
    [1, '#170c0a'],
  ]);
  ctx.fillStyle = '#fff4df';
  ctx.font = display(270);
  ctx.fillText(String(retro.recap.year), PAD - 14, 290);
  ctx.font = display(48, 700);
  ctx.fillText('Minha retrospectiva', PAD, 370);
  const gap = 24;
  const w = (INNER - gap * 3) / 4;
  covers.forEach((game, index) => {
    drawGame(ctx, game, images[index] ?? null, PAD + index * (w + gap), 470, w);
  });
  let y = covers.length > 0 ? 900 : 700;
  for (const [label, value] of summaryRows(retro)) {
    ctx.fillStyle = '#e8c9a0';
    ctx.font = text(36);
    ctx.textAlign = 'left';
    ctx.fillText(label, PAD, y);
    ctx.fillStyle = '#ffffff';
    ctx.font = display(42, 700);
    ctx.textAlign = 'right';
    const [short = ''] = wrapText((part) => ctx.measureText(part).width, value, 590, 1);
    ctx.fillText(short, CARD_WIDTH - PAD, y);
    y += 72;
  }
  signature(ctx, name, '#f0a63a');
}

async function drawTopGame(ctx: Context, { retro, name }: CardData) {
  const top = retro.recap.top_games[0];
  if (!top?.title) return;
  const game = { title: top.title, cover_url: top.cover_url ?? null };
  const image = await loadImage(game.cover_url);
  ctx.fillStyle = '#33212b';
  ctx.fillRect(0, 0, CARD_WIDTH, CARD_HEIGHT);
  if (image) {
    // Desfoque sem `ctx.filter` (o Safari não tem): a capa em miniatura, ampliada com suavização.
    const small = document.createElement('canvas');
    small.width = 12;
    small.height = 15;
    const mini = small.getContext('2d');
    if (mini) {
      drawCover(mini, image, 0, 0, 12, 15);
      ctx.imageSmoothingQuality = 'high';
      ctx.drawImage(small, 1, 1, 10, 13, 0, 0, CARD_WIDTH, CARD_HEIGHT);
    }
  }
  shade(ctx, [
    [0, 'rgb(0 0 0 / 0.35)'],
    [0.5, 'rgb(0 0 0 / 0.4)'],
    [1, 'rgb(0 0 0 / 0.88)'],
  ]);
  ctx.fillStyle = '#ffffff';
  ctx.font = display(50, 700);
  ctx.fillText(`Meu jogo mais jogado de ${String(retro.recap.year)}`, PAD, 130);
  drawGame(ctx, game, image, PAD, 200, 440);
  ctx.fillStyle = '#ffffff';
  ctx.font = display(72);
  const y = paragraph(ctx, game.title, PAD, 960, 72, INNER, 2);
  ctx.fillStyle = '#ffd27a';
  ctx.font = display(120);
  ctx.fillText(formatTime(top.value ?? 0), PAD, y + 90);
  signature(ctx, name, '#ffffff');
}

async function drawStyle(ctx: Context, { retro, name, style }: CardData) {
  if (!style) return;
  const [art, emblem] = await Promise.all([loadImage(noite), loadImage(STYLE_ART[style.key])]);
  if (art) drawCover(ctx, art, 0, 0, CARD_WIDTH, CARD_HEIGHT, 0.12, 0);
  shade(ctx, [
    [0, 'rgb(8 9 28 / 0.2)'],
    [0.55, 'rgb(8 9 28 / 0.25)'],
    [1, 'rgb(8 9 28 / 0.92)'],
  ]);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#e9ecff';
  ctx.font = display(50, 700);
  ctx.fillText(`Meu estilo em ${String(retro.recap.year)}`, CARD_WIDTH / 2, 130);
  if (emblem) ctx.drawImage(emblem, (CARD_WIDTH - 820) / 2, 160, 820, 656);
  ctx.fillStyle = '#ffd27a';
  ctx.font = display(style.name.length > 13 ? 82 : 116);
  ctx.fillText(style.name, CARD_WIDTH / 2, 930);
  ctx.fillStyle = '#ffffff';
  ctx.font = text(42, 600);
  const y = paragraph(ctx, style.motto, CARD_WIDTH / 2, 1010, 42, 860, 2);
  ctx.fillStyle = '#c3caff';
  ctx.font = text(36);
  paragraph(ctx, style.reason, CARD_WIDTH / 2, y + 24, 36, 860, 3);
  signature(ctx, name, '#e9ecff');
}

async function drawCompleted(ctx: Context, { retro, name, completed }: CardData) {
  const shown = completed.slice(0, 12);
  const images = await Promise.all(shown.map((game) => loadImage(game.cover_url)));
  ctx.fillStyle = '#f0a63a';
  ctx.fillRect(0, 0, CARD_WIDTH, CARD_HEIGHT);
  ctx.fillStyle = '#1a1204';
  ctx.font = display(150);
  const total = String(retro.recap.overview.completions.unique_games);
  ctx.fillText(total, PAD - 6, 190);
  const after = PAD + ctx.measureText(total).width + 24;
  ctx.font = display(50, 700);
  ctx.fillText(total === '1' ? 'jogo zerado' : 'jogos zerados', after, 130);
  ctx.fillText(`em ${String(retro.recap.year)}`, after, 190);
  // As colunas que deixam as capas maiores dentro da área livre.
  const area = { w: INNER, h: 960 };
  const gap = 22;
  const best = [1, 2, 3, 4, 5, 6]
    .map((columns) => {
      const rows = Math.ceil(shown.length / columns);
      const w = Math.min(
        (area.w - gap * (columns - 1)) / columns,
        (area.h - gap * (rows - 1)) / rows / 1.5,
      );
      return { columns, rows, w };
    })
    .sort((a, b) => b.w - a.w)[0];
  if (best) {
    const top = 240 + (area.h - best.rows * best.w * 1.5 - (best.rows - 1) * gap) / 2;
    shown.forEach((game, index) => {
      const row = Math.floor(index / best.columns);
      const inRow = Math.min(best.columns, shown.length - row * best.columns);
      const left = PAD + (area.w - inRow * best.w - (inRow - 1) * gap) / 2;
      drawGame(
        ctx,
        game,
        images[index] ?? null,
        left + (index % best.columns) * (best.w + gap),
        top + row * (best.w * 1.5 + gap),
        best.w,
      );
    });
  }
  signature(ctx, name, '#1a1204');
}

const DRAW: Record<CardKind, (ctx: Context, data: CardData) => Promise<void>> = {
  resumo: drawSummary,
  jogo: drawTopGame,
  estilo: drawStyle,
  zerados: drawCompleted,
};

/** Desenha num canvas à parte e só no fim copia: trocar de cartão rápido não mistura os dois. */
export async function renderCard(
  kind: CardKind,
  data: CardData,
): Promise<HTMLCanvasElement | null> {
  const canvas = document.createElement('canvas');
  canvas.width = CARD_WIDTH;
  canvas.height = CARD_HEIGHT;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    return null;
  }
  await loadFonts();
  await DRAW[kind](ctx, data);
  return canvas;
}
