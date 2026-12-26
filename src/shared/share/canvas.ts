/**
 * Ferramentas de desenho dos cartões para compartilhar (ADR-090): tudo é feito no aparelho, num canvas.
 * Usadas pela Retrospectiva e pelo "Meu cartão".
 */
export type Context = CanvasRenderingContext2D;

export interface CardGame {
  title: string;
  cover_url: string | null;
}

/**
 * Capa para o canvas. Sem permissão do servidor da imagem (CORS), o canvas não poderia ser salvo;
 * nesse caso volta `null` e o cartão usa a capa desenhada com o nome do jogo.
 */
export function loadImage(url: string | null): Promise<HTMLImageElement | null> {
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

export const display = (size: number, weight = 800) =>
  `${String(weight)} ${String(size)}px "Sora Variable", sans-serif`;
export const text = (size: number, weight = 500) =>
  `${String(weight)} ${String(size)}px "Onest Variable", sans-serif`;

export function roundedClip(ctx: Context, x: number, y: number, w: number, h: number, r: number) {
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, r);
  ctx.clip();
}

/** Como `object-fit: cover`, com o ponto de interesse em `fx` e `fy` (0–1). */
export function drawCover(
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

export function drawGame(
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
export function paragraph(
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

/** Espera as letras do app: sem isso, o canvas usaria a letra padrão do aparelho. */
export const loadFonts = () =>
  Promise.all([document.fonts.load(display(40)), document.fonts.load(text(40))]);
