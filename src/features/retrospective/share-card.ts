import type { PlayerStyle } from '../../domain/stats/player-style';
import type { Retrospective } from '../../domain/stats/retrospective';
import amanhecer from '../../shared/arte/amanhecer.webp';
import noite from '../../shared/arte/noite.webp';
import { formatCount, formatTime } from '../stats/format';
import { STYLE_ART } from '../progress/style-art';

/**
 * Cartões da Retrospectiva em imagem (ADR-090): desenhados no aparelho, em 1080 × 1350. Nada é
 * enviado: baixar ou compartilhar é decisão de quem está vendo.
 */
export const CARD_WIDTH = 1080;
export const CARD_HEIGHT = 1350;

export interface CardGame {
  title: string;
  cover_url: string | null;
}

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

/**
 * Capa para o canvas. Sem permissão do servidor da imagem (CORS), o canvas não poderia ser salvo;
 * nesse caso volta `null` e o cartão usa a capa desenhada com o nome do jogo.
 */
function loadImage(url: string | null): Promise<HTMLImageElement | null> {
  if (!url) {
    return Promise.resolve(null);
  }
  return new Promise((resolve) => {
    const image = new Image();
    const external = /^https?:/.test(url);
    if (external) {
      image.crossOrigin = 'anonymous';
      image.referrerPolicy = 'no-referrer';
    }
    const timer = window.setTimeout(() => {
      resolve(null);
    }, 8000);
    const finish = (value: HTMLImageElement | null) => {
      window.clearTimeout(timer);
      resolve(value);
    };
    image.onload = () => {
      finish(image);
    };
    image.onerror = () => {
      finish(null);
    };
    // A capa já em cache pela página veio sem CORS; o parâmetro pede uma cópia própria.
    image.src = external && !url.includes('?') ? `${url}?cartao=1` : url;
  });
}

type Context = CanvasRenderingContext2D;

const display = (size: number, weight = 800) =>
  `${String(weight)} ${String(size)}px "Sora Variable", sans-serif`;
const text = (size: number, weight = 500) =>
  `${String(weight)} ${String(size)}px "Onest Variable", sans-serif`;

function roundedClip(ctx: Context, x: number, y: number, w: number, h: number, r: number) {
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, r);
  ctx.clip();
}

/** Como `object-fit: cover`, com o ponto de interesse em `fx` e `fy` (0–1). */
function drawCover(
  ctx: Context,
  image: HTMLImageElement,
  x: number,
  y: number,
  w: number,
  h: number,
  fx = 0.5,
  fy = 0.5,
) {
  const scale = Math.max(w / image.naturalWidth, h / image.naturalHeight);
  const sw = w / scale;
  const sh = h / scale;
  ctx.drawImage(
    image,
    (image.naturalWidth - sw) * fx,
    (image.naturalHeight - sh) * fy,
    sw,
    sh,
    x,
    y,
    w,
    h,
  );
}

/** Quebra em até `lines` linhas; a última ganha reticências se faltar espaço. */
export function wrapText(
  measure: (value: string) => number,
  value: string,
  width: number,
  lines: number,
): string[] {
  const result: string[] = [];
  let line = '';
  for (const word of value.split(/\s+/)) {
    const next = line ? `${line} ${word}` : word;
    if (line && measure(next) > width) {
      result.push(line);
      line = word;
    } else {
      line = next;
    }
  }
  if (line) result.push(line);
  const visible = result.slice(0, lines);
  const last = visible.at(-1);
  if (last === undefined) return [];
  let end = last;
  if (result.length > lines || measure(last) > width) {
    while (end.length > 1 && measure(`${end}…`) > width) end = end.slice(0, -1);
    end = `${end.trimEnd()}…`;
  }
  return [...visible.slice(0, -1), end];
}

function drawGame(
  ctx: Context,
  game: CardGame,
  image: HTMLImageElement | null,
  x: number,
  y: number,
  w: number,
) {
  const h = w * 1.5;
  ctx.save();
  ctx.shadowColor = 'rgb(0 0 0 / 0.55)';
  ctx.shadowBlur = w * 0.12;
  ctx.shadowOffsetY = w * 0.05;
  ctx.fillStyle = '#2c2c31';
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, w * 0.05);
  ctx.fill();
  ctx.restore();
  ctx.save();
  roundedClip(ctx, x, y, w, h, w * 0.05);
  if (image) {
    drawCover(ctx, image, x, y, w, h);
  } else {
    const fill = ctx.createLinearGradient(x, y, x + w, y + h);
    fill.addColorStop(0, '#5a3820');
    fill.addColorStop(1, '#1d1a22');
    ctx.fillStyle = fill;
    ctx.fillRect(x, y, w, h);
    const size = Math.max(20, w * 0.12);
    ctx.font = display(size, 700);
    ctx.fillStyle = '#ffe2b0';
    ctx.textAlign = 'left';
    const lines = wrapText((value) => ctx.measureText(value).width, game.title, w * 0.84, 4);
    lines.forEach((line, index) => {
      ctx.fillText(line, x + w * 0.08, y + h - w * 0.1 - (lines.length - 1 - index) * size * 1.15);
    });
  }
  ctx.restore();
}

/** Escreve em linhas e devolve onde a próxima começa. */
function paragraph(
  ctx: Context,
  value: string,
  x: number,
  y: number,
  size: number,
  width: number,
  lines: number,
): number {
  const rows = wrapText((part) => ctx.measureText(part).width, value, width, lines);
  rows.forEach((row, index) => {
    ctx.fillText(row, x, y + index * size * 1.12);
  });
  return y + rows.length * size * 1.12;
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
  await Promise.all([document.fonts.load(display(40)), document.fonts.load(text(40))]);
  await DRAW[kind](ctx, data);
  return canvas;
}
