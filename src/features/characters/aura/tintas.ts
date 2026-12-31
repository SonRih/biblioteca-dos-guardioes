/** As pinturas dos efeitos, desenhadas no aparelho na primeira vez. */
export type Art = 'runas' | 'numeros' | 'carta' | 'relogio' | 'escudo';
type Paper = CanvasRenderingContext2D;
const TAU = Math.PI * 2;

function ring(paper: Paper, radius: number, wide: number) {
  paper.lineWidth = wide;
  paper.beginPath();
  paper.arc(0, 0, radius, 0, TAU);
  paper.stroke();
}
/** Um sinal inventado: traços e pontos sorteados sempre do mesmo jeito. */
function sign(paper: Paper, kind: number, size: number) {
  const pick = (slot: number) => Math.abs(Math.sin(kind * 78.233 + slot * 37.719) * 43758.5453) % 1;
  const grid = [-0.32, 0, 0.32].map((x) => x * size);
  const at = (slot: number) =>
    [grid[Math.floor(pick(slot) * 3)] ?? 0, (pick(slot + 9) - 0.5) * size] as const;
  paper.beginPath();
  paper.moveTo(grid[1] ?? 0, -size / 2);
  paper.lineTo(grid[1] ?? 0, size / 2);
  for (let stroke = 0; stroke < 3; stroke += 1) {
    paper.moveTo(...at(stroke * 2));
    paper.lineTo(...at(stroke * 2 + 1));
  }
  paper.stroke();
  if (pick(40) > 0.55) {
    paper.beginPath();
    paper.arc(...at(50), size * 0.09, 0, TAU);
    paper.fill();
  }
}
function polygon(paper: Paper, corners: number, radius: number, turn: number, jump = 1) {
  paper.beginPath();
  for (let corner = 0; corner <= corners; corner += 1) {
    const angle = turn + ((corner * jump) / corners) * TAU;
    paper.lineTo(Math.cos(angle) * radius, Math.sin(angle) * radius);
  }
  paper.closePath();
  paper.stroke();
}

/** O controle do emblema do site, na medida dele (24 × 11). */
const GAMEPAD =
  'M4 0h12c2 0 3 1.5 3.6 4l1 4.2c.4 1.8-.6 3-2 3-1.1 0-1.8-.7-2.5-1.6-.6-.8-1.3-1.2-2.2-1.2H6.1c-.9 0-1.6.4-2.2 1.2C3.2 10.3 2.5 11 1.4 11c-1.4 0-2.4-1.2-2-3L.4 4C1 1.5 2 0 4 0Z';

const PAINTS: Record<Art, (paper: Paper, size: number) => void> = {
  /** Vermelho: o campo; verde: o desenho e a borda. */
  escudo(paper, size) {
    const field = paper.createRadialGradient(
      size / 2,
      size * 0.42,
      0,
      size / 2,
      size / 2,
      size / 2,
    );
    field.addColorStop(0, 'rgb(150,0,0)');
    field.addColorStop(1, 'rgb(20,0,0)');
    paper.fillStyle = field;
    paper.fillRect(0, 0, size, size);
    paper.fillStyle = 'rgb(0,255,0)';
    paper.strokeStyle = 'rgb(0,255,0)';
    paper.save();
    paper.translate(size * 0.245, size * 0.3);
    paper.scale(size * 0.0243, size * 0.0243);
    paper.fill(new Path2D(GAMEPAD));
    paper.fillStyle = 'rgb(90,0,0)';
    paper.fillRect(3.6, 4.6, 3.6, 1.2);
    paper.fillRect(4.8, 3.4, 1.2, 3.6);
    for (const [x, y] of [
      [14.6, 4.4],
      [16.8, 6.3],
    ] as const) {
      paper.beginPath();
      paper.arc(x, y, 0.95, 0, TAU);
      paper.fill();
    }
    paper.restore();
    for (const x of [0.375, 0.5, 0.625]) {
      paper.beginPath();
      paper.roundRect(size * (x - 0.043), size * 0.66, size * 0.086, size * 0.08, size * 0.016);
      paper.fill();
    }
  },
  runas(paper, size) {
    paper.translate(size / 2, size / 2);
    paper.scale(size / 2, size / 2);
    paper.strokeStyle = '#fff';
    paper.fillStyle = '#fff';
    paper.lineCap = 'round';
    ring(paper, 0.97, 0.014);
    ring(paper, 0.83, 0.007);
    for (let mark = 0; mark < 24; mark += 1) {
      paper.save();
      paper.rotate((mark / 24) * TAU);
      paper.translate(0, -0.9);
      paper.lineWidth = 0.011;
      sign(paper, mark + 3, 0.085);
      paper.restore();
    }
    ring(paper, 0.785, 0.012);
    paper.lineWidth = 0.009;
    polygon(paper, 3, 0.77, -Math.PI / 2);
    polygon(paper, 3, 0.77, Math.PI / 2);
    for (let dot = 0; dot < 6; dot += 1) {
      const angle = (dot / 6) * TAU + Math.PI / 6;
      const [x, y] = [Math.cos(angle) * 0.655, Math.sin(angle) * 0.655];
      paper.save();
      paper.globalCompositeOperation = 'destination-out';
      paper.beginPath();
      paper.arc(x, y, 0.082, 0, TAU);
      paper.fill();
      paper.restore();
      paper.save();
      paper.translate(x, y);
      ring(paper, 0.078, 0.008);
      paper.rotate(angle + Math.PI / 2);
      paper.lineWidth = 0.009;
      sign(paper, dot + 41, 0.075);
      paper.restore();
    }
    ring(paper, 0.5, 0.012);
    ring(paper, 0.45, 0.006);
    for (let ray = 0; ray < 36; ray += 1) {
      const angle = (ray / 36) * TAU;
      paper.lineWidth = 0.007;
      paper.beginPath();
      const from = ray % 3 === 0 ? 0.39 : 0.42;
      paper.moveTo(Math.cos(angle) * from, Math.sin(angle) * from);
      paper.lineTo(Math.cos(angle) * 0.45, Math.sin(angle) * 0.45);
      paper.stroke();
    }
    paper.lineWidth = 0.008;
    polygon(paper, 8, 0.36, 0, 3);
    ring(paper, 0.13, 0.01);
  },
  relogio(paper, size) {
    paper.translate(size / 2, size / 2);
    paper.scale(size / 2, size / 2);
    paper.strokeStyle = '#fff';
    paper.fillStyle = '#fff';
    ring(paper, 0.965, 0.03);
    ring(paper, 0.9, 0.008);
    for (let tick = 0; tick < 60; tick += 1) {
      const angle = (tick / 60) * TAU;
      paper.lineWidth = tick % 5 === 0 ? 0.022 : 0.008;
      paper.beginPath();
      paper.moveTo(Math.cos(angle) * 0.9, Math.sin(angle) * 0.9);
      const to = tick % 5 === 0 ? 0.845 : 0.87;
      paper.lineTo(Math.cos(angle) * to, Math.sin(angle) * to);
      paper.stroke();
    }
    paper.textAlign = 'center';
    paper.textBaseline = 'middle';
    paper.font = '700 0.17px Georgia, "Times New Roman", serif';
    ['XII', 'I', 'II', 'III', 'IIII', 'V', 'VI', 'VII', 'VIII', 'IX', 'X', 'XI'].forEach(
      (hour, index) => {
        paper.save();
        paper.rotate((index / 12) * TAU);
        paper.translate(0, -0.725);
        paper.fillText(hour, 0, 0);
        paper.restore();
      },
    );
    ring(paper, 0.6, 0.012);
    ring(paper, 0.57, 0.005);
    paper.lineWidth = 0.006;
    for (let leaf = 0; leaf < 24; leaf += 1) {
      paper.save();
      paper.rotate((leaf / 24) * TAU);
      paper.beginPath();
      paper.moveTo(0, -0.2);
      paper.quadraticCurveTo(0.09, -0.4, 0, -0.565);
      paper.quadraticCurveTo(-0.09, -0.4, 0, -0.2);
      paper.stroke();
      paper.restore();
    }
    ring(paper, 0.2, 0.01);
  },
  numeros(paper, size) {
    // Cinco colunas por quatro linhas: o centro da face fica um pouco abaixo do meio.
    paper.fillStyle = '#fff';
    paper.strokeStyle = '#fff';
    paper.textAlign = 'center';
    paper.textBaseline = 'middle';
    for (let face = 0; face < 20; face += 1) {
      const [column, row] = [face % 5, Math.floor(face / 5)];
      const [wide, tall] = [size / 5, size / 4];
      const [x, y] = [column * wide, size - (row + 1) * tall];
      const number = ((face * 7) % 20) + 1;
      paper.font = `800 ${String(Math.round(wide * 0.36))}px system-ui, sans-serif`;
      paper.fillText(String(number), x + wide / 2, y + tall * 0.6);
      if (number === 6 || number === 9)
        paper.fillRect(x + wide * 0.4, y + tall * 0.76, wide * 0.2, tall * 0.02);
      paper.lineWidth = size * 0.0035;
      paper.beginPath();
      paper.moveTo(x + wide * 0.5, y + tall * 0.07);
      paper.lineTo(x + wide * 0.08, y + tall * 0.865);
      paper.lineTo(x + wide * 0.92, y + tall * 0.865);
      paper.closePath();
      paper.stroke();
    }
  },
  /** Vermelho: o fundo claro; verde: os traços; azul: os brancos. Frente à esquerda, verso à direita. */
  carta(paper, size) {
    const half = size / 2;
    const frame = (x: number, by: number, wide: number, color: string) => {
      paper.strokeStyle = color;
      paper.lineWidth = wide;
      paper.beginPath();
      paper.roundRect(x + by, by * 1.4, half - by * 2, size - by * 2.8, half * 0.07);
      paper.stroke();
    };
    paper.fillStyle = 'rgb(60,0,0)';
    paper.fillRect(0, 0, size, size);
    const shine = paper.createRadialGradient(half / 2, half, 0, half / 2, half, half * 0.95);
    shine.addColorStop(0, 'rgb(235,0,0)');
    shine.addColorStop(1, 'rgb(40,0,0)');
    paper.fillStyle = shine;
    paper.fillRect(0, 0, half, size);
    frame(0, half * 0.055, half * 0.03, 'rgb(0,255,0)');
    frame(0, half * 0.105, half * 0.008, 'rgb(0,255,0)');
    // Na frente, um controle; no verso, a malha de losangos com o escudo no meio.
    paper.save();
    paper.translate(half / 2, half);
    // A pintura é quadrada e a carta não: estica de volta.
    paper.scale(1, 0.72);
    paper.fillStyle = 'rgb(0,0,255)';
    const w = half * 0.3;
    paper.beginPath();
    paper.moveTo(-w, -w * 0.32);
    paper.quadraticCurveTo(-w * 0.9, -w * 0.62, -w * 0.5, -w * 0.6);
    paper.lineTo(w * 0.5, -w * 0.6);
    paper.quadraticCurveTo(w * 0.9, -w * 0.62, w, -w * 0.32);
    paper.quadraticCurveTo(w * 1.32, w * 0.72, w * 0.94, w * 0.74);
    paper.quadraticCurveTo(w * 0.72, w * 0.74, w * 0.46, w * 0.22);
    paper.lineTo(-w * 0.46, w * 0.22);
    paper.quadraticCurveTo(-w * 0.72, w * 0.74, -w * 0.94, w * 0.74);
    paper.quadraticCurveTo(-w * 1.32, w * 0.72, -w, -w * 0.32);
    paper.fill();
    paper.fillStyle = 'rgb(70,0,0)';
    paper.fillRect(-w * 0.76, -w * 0.21, w * 0.42, w * 0.13);
    paper.fillRect(-w * 0.615, -w * 0.355, w * 0.13, w * 0.42);
    for (const [x, y] of [
      [0.42, -0.14],
      [0.7, -0.14],
      [0.56, -0.28],
      [0.56, 0],
    ] as const) {
      paper.beginPath();
      paper.arc(w * x, w * y, w * 0.075, 0, TAU);
      paper.fill();
    }
    paper.restore();
    paper.save();
    paper.beginPath();
    paper.rect(half, 0, half, size);
    paper.clip();
    paper.strokeStyle = 'rgb(200,60,0)';
    paper.lineWidth = half * 0.012;
    for (let line = -14; line < 28; line += 1) {
      const x = half + line * half * 0.1;
      paper.beginPath();
      paper.moveTo(x, 0);
      paper.lineTo(x + size * 0.72, size);
      paper.moveTo(x, size);
      paper.lineTo(x + size * 0.72, 0);
      paper.stroke();
    }
    paper.restore();
    frame(half, half * 0.055, half * 0.03, 'rgb(0,255,0)');
    paper.save();
    paper.translate(half * 1.5, half);
    paper.scale(1, 0.72);
    paper.fillStyle = 'rgb(120,0,0)';
    paper.strokeStyle = 'rgb(0,255,0)';
    paper.lineWidth = half * 0.025;
    paper.beginPath();
    const s = half * 0.24;
    paper.moveTo(0, -s);
    paper.lineTo(s * 0.86, -s * 0.66);
    paper.quadraticCurveTo(s * 0.9, s * 0.5, 0, s * 1.1);
    paper.quadraticCurveTo(-s * 0.9, s * 0.5, -s * 0.86, -s * 0.66);
    paper.closePath();
    paper.fill();
    paper.stroke();
    paper.restore();
  },
};

export function arts(gl: WebGL2RenderingContext) {
  const ready = new Map<Art, WebGLTexture>();
  return (name: Art) => {
    let texture = ready.get(name);
    if (!texture) {
      const canvas = document.createElement('canvas');
      canvas.width = 1024;
      canvas.height = 1024;
      const paper = canvas.getContext('2d');
      if (paper) PAINTS[name](paper, 1024);
      texture = gl.createTexture();
      gl.bindTexture(gl.TEXTURE_2D, texture);
      gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, canvas);
      gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
      gl.generateMipmap(gl.TEXTURE_2D);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
      ready.set(name, texture);
    }
    return texture;
  };
}
