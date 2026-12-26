import { air, bell, pitch, speaker } from './sound';

/**
 * Trilha da Retrospectiva (ADR-101): composição própria, tocada na hora pelo navegador, sem arquivo de
 * áudio. Cada clima é um ciclo de quatro acordes com dedilhado, baixo e, nos mais fortes, percussão.
 * Trocar de capítulo troca o clima com as duas partes se cruzando.
 */
export type Mood = 'amanhecer' | 'estrada' | 'epico' | 'fogueira' | 'noite';

interface Theme {
  /** Batidas por minuto; cada acorde dura quatro batidas. */
  bpm: number;
  /** Notas MIDI de cada acorde, da mais grave à mais aguda. */
  chords: readonly (readonly number[])[];
  /** Qual nota do acorde soa em cada colcheia (`null` é pausa). */
  arp: readonly (number | null)[];
  /** Melodia por cima, em colcheias desde o começo do ciclo: `[quando, nota]`. */
  melody: readonly (readonly [number, number])[];
  drums: 'nenhuma' | 'leve' | 'forte';
  /** Abertura do filtro dos acordes longos: maior é mais brilhante. */
  bright: number;
}

const _ = null;
export const THEMES: Record<Mood, Theme> = {
  amanhecer: {
    bpm: 76,
    chords: [
      [50, 57, 62, 66, 69],
      [47, 54, 62, 66, 71],
      [43, 55, 59, 62, 69],
      [45, 57, 61, 64, 71],
    ],
    arp: [1, 3, 4, 3, 2, 4, 3, _],
    melody: [
      [6, 78],
      [8, 76],
      [12, 74],
      [16, 71],
      [22, 74],
      [24, 76],
      [28, 73],
    ],
    drums: 'nenhuma',
    bright: 900,
  },
  estrada: {
    bpm: 104,
    chords: [
      [48, 55, 60, 64, 67],
      [43, 55, 59, 62, 67],
      [45, 57, 60, 64, 69],
      [41, 53, 57, 60, 67],
    ],
    arp: [1, 2, 3, 4, 3, 2, 4, 3],
    melody: [
      [0, 76],
      [3, 79],
      [6, 74],
      [8, 74],
      [11, 71],
      [16, 72],
      [19, 76],
      [22, 81],
      [24, 79],
      [28, 76],
    ],
    drums: 'leve',
    bright: 1500,
  },
  epico: {
    bpm: 112,
    chords: [
      [45, 57, 60, 64, 69],
      [41, 53, 60, 65, 69],
      [48, 55, 60, 64, 67],
      [43, 55, 59, 62, 67],
    ],
    arp: [1, 1, 3, 1, 4, 1, 3, 2],
    melody: [
      [0, 69],
      [4, 72],
      [6, 76],
      [8, 77],
      [12, 76],
      [14, 72],
      [16, 79],
      [22, 76],
      [24, 74],
      [28, 71],
      [30, 74],
    ],
    drums: 'forte',
    bright: 2100,
  },
  fogueira: {
    bpm: 84,
    chords: [
      [43, 55, 59, 62, 67],
      [48, 55, 60, 64, 67],
      [40, 55, 59, 64, 67],
      [50, 57, 62, 66, 69],
    ],
    arp: [1, _, 3, 2, 4, _, 3, 2],
    melody: [
      [4, 71],
      [6, 74],
      [12, 72],
      [14, 71],
      [20, 67],
      [22, 71],
      [28, 69],
    ],
    drums: 'nenhuma',
    bright: 1000,
  },
  noite: {
    bpm: 66,
    chords: [
      [41, 53, 57, 60, 64],
      [40, 52, 55, 59, 64],
      [45, 52, 57, 60, 64],
      [43, 55, 60, 62, 67],
    ],
    arp: [1, 2, 4, 3, _, 4, 3, _],
    melody: [
      [4, 76],
      [8, 74],
      [14, 71],
      [16, 72],
      [24, 74],
      [28, 79],
    ],
    drums: 'nenhuma',
    bright: 760,
  },
};

/** Acorde longo e macio: duas ondas quase iguais por nota, com filtro que abre e fecha. */
function pad(audio: BaseAudioContext, out: AudioNode, theme: Theme, bar: number, at: number) {
  const length = 240 / theme.bpm;
  const filter = audio.createBiquadFilter();
  filter.type = 'lowpass';
  filter.frequency.setValueAtTime(theme.bright * 0.5, at);
  filter.frequency.linearRampToValueAtTime(theme.bright, at + length * 0.5);
  filter.frequency.linearRampToValueAtTime(theme.bright * 0.5, at + length + 0.6);
  const volume = audio.createGain();
  volume.gain.setValueAtTime(0, at);
  volume.gain.linearRampToValueAtTime(0.085, at + length * 0.3);
  volume.gain.setValueAtTime(0.085, at + length * 0.8);
  volume.gain.linearRampToValueAtTime(0, at + length + 0.6);
  filter.connect(volume);
  volume.connect(out);
  for (const midi of (theme.chords[bar % 4] ?? []).slice(1)) {
    for (const detune of [-6, 7]) {
      const wave = audio.createOscillator();
      wave.type = 'sawtooth';
      wave.frequency.value = pitch(midi);
      wave.detune.value = detune;
      wave.connect(filter);
      wave.start(at);
      wave.stop(at + length + 0.7);
    }
  }
}

function tone(audio: BaseAudioContext, out: AudioNode, midi: number, at: number, length: number) {
  const wave = audio.createOscillator();
  wave.type = 'triangle';
  wave.frequency.value = pitch(midi);
  const volume = audio.createGain();
  volume.gain.setValueAtTime(0, at);
  volume.gain.linearRampToValueAtTime(0.42, at + 0.02);
  volume.gain.exponentialRampToValueAtTime(0.001, at + length);
  wave.connect(volume);
  volume.connect(out);
  wave.start(at);
  wave.stop(at + length + 0.05);
}

function drum(audio: BaseAudioContext, out: AudioNode, at: number, loud: number) {
  const wave = audio.createOscillator();
  wave.frequency.setValueAtTime(130, at);
  wave.frequency.exponentialRampToValueAtTime(42, at + 0.16);
  const volume = audio.createGain();
  volume.gain.setValueAtTime(loud, at);
  volume.gain.exponentialRampToValueAtTime(0.001, at + 0.42);
  wave.connect(volume);
  volume.connect(out);
  wave.start(at);
  wave.stop(at + 0.45);
}

/** Escreve um compasso (um acorde) e devolve quanto ele dura, em segundos. */
export function scoreBar(
  audio: BaseAudioContext,
  out: AudioNode,
  mood: Mood,
  bar: number,
  at: number,
): number {
  const theme = THEMES[mood];
  const step = 30 / theme.bpm;
  const chord = theme.chords[bar % 4] ?? [];
  const cycle = Math.floor(bar / 4);
  pad(audio, out, theme, bar, at);
  tone(audio, out, chord[0] ?? 48, at, step * 7);
  if (theme.drums !== 'nenhuma') tone(audio, out, chord[0] ?? 48, at + step * 4, step * 3);
  theme.arp.forEach((note, index) => {
    const midi = note === null ? undefined : chord[note];
    if (midi !== undefined)
      bell(audio, out, midi + 12, at + index * step, index === 0 ? 0.2 : 0.14);
  });
  // A melodia entra na segunda volta e descansa a cada quatro, para não cansar.
  if (cycle % 4 !== 0) {
    for (const [when, midi] of theme.melody) {
      if (Math.floor(when / 8) === bar % 4) bell(audio, out, midi, at + (when % 8) * step, 0.36);
    }
  }
  if (theme.drums !== 'nenhuma') {
    const strong = theme.drums === 'forte';
    for (const beat of strong ? [0, 3, 4, 7] : [0, 4]) {
      drum(audio, out, at + beat * step, strong ? 0.6 : 0.4);
    }
    for (const beat of [1, 3, 5, 7]) air(audio, out, at + beat * step, 0.06, 7000, 5200, 0.07);
  }
  return step * 8;
}

let playing: { mood: Mood; gain: GainNode; timer: number } | null = null;

/** Para a trilha, sumindo aos poucos. */
export function stopSoundtrack(): void {
  if (!playing) return;
  window.clearInterval(playing.timer);
  playing.gain.gain.setTargetAtTime(0, playing.gain.context.currentTime, 0.5);
  playing = null;
}

/** Toca o clima pedido até mudar ou parar. Não faz nada com o som desligado. */
export function playSoundtrack(mood: Mood): void {
  if (playing?.mood === mood) return;
  stopSoundtrack();
  const sound = speaker();
  if (!sound) return;
  const { audio, out } = sound;
  const gain = audio.createGain();
  gain.gain.setValueAtTime(0, audio.currentTime);
  gain.gain.setTargetAtTime(1, audio.currentTime + 0.05, 0.7);
  gain.connect(out);
  let bar = 0;
  let next = audio.currentTime + 0.1;
  // Só agenda o que está para tocar: com a aba escondida o relógio atrasa, e a música retoma daqui.
  const fill = () => {
    if (next < audio.currentTime) next = audio.currentTime + 0.1;
    while (next < audio.currentTime + 1.5) {
      next += scoreBar(audio, gain, mood, bar, next);
      bar += 1;
    }
  };
  fill();
  playing = { mood, gain, timer: window.setInterval(fill, 400) };
}
