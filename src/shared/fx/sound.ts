import { effectsPrefs } from './prefs';

/**
 * Som das aberturas (ADR-095), feito na hora pelo navegador: nenhum arquivo de áudio. Só toca com o som
 * ligado e depois de um toque da pessoa, como os navegadores exigem.
 */
let context: AudioContext | null = null;
let output: GainNode | null = null;

export function speaker(): { audio: BaseAudioContext; out: GainNode } | null {
  if (!effectsPrefs().sound || typeof AudioContext === 'undefined') {
    return null;
  }
  if (!context || !output) {
    context = new AudioContext();
    output = room(context);
  }
  void context.resume();
  return { audio: context, out: output };
}

/** Volume geral e um eco curto, para soar como numa sala. */
export function room(audio: BaseAudioContext): GainNode {
  const input = audio.createGain();
  input.gain.value = 0.34;
  const limiter = audio.createDynamicsCompressor();
  limiter.threshold.value = -14;
  const echo = audio.createDelay(1);
  echo.delayTime.value = 0.23;
  const back = audio.createGain();
  back.gain.value = 0.28;
  const soft = audio.createBiquadFilter();
  soft.type = 'lowpass';
  soft.frequency.value = 3200;
  input.connect(limiter);
  input.connect(echo);
  echo.connect(soft);
  soft.connect(back);
  back.connect(echo);
  back.connect(limiter);
  limiter.connect(audio.destination);
  return input;
}

export const pitch = (midi: number) => 440 * 2 ** ((midi - 69) / 12);

/** Uma nota de caixinha de música: ataque seco e três parciais que somem cada uma no seu tempo. */
export function bell(audio: BaseAudioContext, out: AudioNode, midi: number, at: number, loud = 1) {
  const partials = [
    [1, 0.5, 1.9],
    [2.01, 0.2, 0.9],
    [4.97, 0.09, 0.28],
  ] as const;
  for (const [ratio, level, fade] of partials) {
    const wave = audio.createOscillator();
    const volume = audio.createGain();
    wave.frequency.value = pitch(midi) * ratio;
    volume.gain.setValueAtTime(0, at);
    volume.gain.linearRampToValueAtTime(level * loud, at + 0.006);
    volume.gain.exponentialRampToValueAtTime(0.0004, at + fade);
    wave.connect(volume);
    volume.connect(out);
    wave.start(at);
    wave.stop(at + fade + 0.05);
  }
}

/** Sopro filtrado: papel mexendo, vento, tampa voando. */
export function air(
  audio: BaseAudioContext,
  out: AudioNode,
  at: number,
  length: number,
  from: number,
  to: number,
  loud: number,
) {
  const samples = Math.max(1, Math.round(audio.sampleRate * length));
  const noise = audio.createBuffer(1, samples, audio.sampleRate);
  const data = noise.getChannelData(0);
  for (let i = 0; i < samples; i += 1) data[i] = Math.random() * 2 - 1;
  const source = audio.createBufferSource();
  source.buffer = noise;
  const filter = audio.createBiquadFilter();
  filter.type = 'bandpass';
  filter.Q.value = 0.9;
  filter.frequency.setValueAtTime(from, at);
  filter.frequency.exponentialRampToValueAtTime(to, at + length);
  const volume = audio.createGain();
  volume.gain.setValueAtTime(0.0001, at);
  volume.gain.exponentialRampToValueAtTime(loud, at + length * 0.3);
  volume.gain.exponentialRampToValueAtTime(0.0001, at + length);
  source.connect(filter);
  filter.connect(volume);
  volume.connect(out);
  source.start(at);
}

/**
 * "Noite Feliz" (Franz Xaver Gruber, 1818, domínio público) em caixinha de música. Cada par é nota e
 * duração em colcheias; a mão esquerda abre o acorde de cada compasso.
 */
const CAROL: readonly (readonly [number, number])[] = [
  ...[1, 2].flatMap(
    () =>
      [
        [79, 1.5],
        [81, 0.5],
        [79, 1],
        [76, 3],
      ] as const,
  ),
  ...([
    [86, 2],
    [86, 1],
    [83, 3],
    [84, 2],
    [84, 1],
    [79, 3],
  ] as const),
  ...[1, 2].flatMap(
    () =>
      [
        [81, 2],
        [81, 1],
        [84, 1.5],
        [83, 0.5],
        [81, 1],
        [79, 1.5],
        [81, 0.5],
        [79, 1],
        [76, 3],
      ] as const,
  ),
  ...([
    [86, 2],
    [86, 1],
    [89, 1.5],
    [86, 0.5],
    [83, 1],
    [84, 3],
    [88, 3],
  ] as const),
  ...([
    [84, 1.5],
    [79, 0.5],
    [76, 1],
    [79, 1.5],
    [77, 0.5],
    [74, 1],
    [72, 4],
  ] as const),
];
const C = [48, 55, 64] as const;
const F = [53, 60, 69] as const;
const G = [43, 55, 65] as const;
const CHORDS = [C, C, C, C, G, G, C, C, F, F, C, C, F, F, C, C, G, G, C, C, C, G, C];

export function scoreCarol(audio: BaseAudioContext, out: AudioNode, start: number, beat = 0.38) {
  let at = start;
  for (const [midi, length] of CAROL) {
    bell(audio, out, midi, at, 0.62);
    at += length * beat;
  }
  CHORDS.forEach((chord, bar) => {
    chord.forEach((midi, step) => {
      bell(audio, out, midi + 12, start + (bar * 3 + step) * beat, 0.2);
    });
  });
  return at - start;
}

/**
 * "Ah! vous dirai-je, maman" (melodia francesa, 1761, domínio público), a da estrelinha, na mesma
 * caixinha de música. Cada meio compasso tem o seu acorde.
 */
const STAR_A = [72, 72, 79, 79, 81, 81, 79, 0, 77, 77, 76, 76, 74, 74, 72, 0] as const;
const STAR_B = [79, 79, 77, 77, 76, 76, 74, 0] as const;
const STAR = [...STAR_A, ...STAR_B, ...STAR_B, ...STAR_A];
const STAR_A_CHORDS = [C, C, F, C, F, C, G, C] as const;
const STAR_B_CHORDS = [C, F, C, G] as const;
const STAR_CHORDS = [...STAR_A_CHORDS, ...STAR_B_CHORDS, ...STAR_B_CHORDS, ...STAR_A_CHORDS];

export function scoreStar(audio: BaseAudioContext, out: AudioNode, start: number, beat = 0.42) {
  STAR.forEach((midi, step) => {
    if (midi > 0) bell(audio, out, midi, start + step * beat, 0.6);
  });
  STAR_CHORDS.forEach(([root, third, fifth], half) => {
    const at = start + half * 2 * beat;
    [root, fifth, third, fifth].forEach((midi, step) => {
      bell(audio, out, midi + 12, at + step * beat * 0.5, 0.17);
    });
  });
  return STAR.length * beat;
}

/**
 * "Ode à Alegria" (Ludwig van Beethoven, 1824, domínio público), a das boas-vindas. Nota e duração em tempos.
 */
const JOY_LINE = [[76, 1], [76, 1], [77, 1], [79, 1], [79, 1], [77, 1], [76, 1], [74, 1], [72, 1], [72, 1], [74, 1], [76, 1]] as const; // prettier-ignore
const JOY_ASK = [[76, 1.5], [74, 0.5], [74, 2]] as const; // prettier-ignore
const JOY_REST = [[74, 1.5], [72, 0.5], [72, 2]] as const; // prettier-ignore
const JOY_TURN = [[74, 1], [74, 1], [76, 1], [72, 1], [74, 1], [76, 0.5], [77, 0.5], [76, 1], [72, 1], [74, 1], [76, 0.5], [77, 0.5], [76, 1], [74, 1], [72, 1], [74, 1], [67, 2]] as const; // prettier-ignore
const JOY = [
  ...JOY_LINE,
  ...JOY_ASK,
  ...JOY_LINE,
  ...JOY_REST,
  ...JOY_TURN,
  ...JOY_LINE,
  ...JOY_REST,
];
/** Um acorde a cada dois tempos. */
const JOY_CHORDS = [C, C, C, G, C, G, C, G, C, C, C, G, C, G, G, C, G, C, G, C, G, C, G, G, C, C, C, G, C, G, G, C] as const; // prettier-ignore

export function scoreJoy(audio: BaseAudioContext, out: AudioNode, start: number, beat = 0.4) {
  let at = start;
  for (const [midi, length] of JOY) {
    bell(audio, out, midi, at, 0.6);
    at += length * beat;
  }
  JOY_CHORDS.forEach(([root, third, fifth], half) => {
    [root, fifth, third, fifth].forEach((midi, step) => {
      bell(audio, out, midi + 12, start + (half * 2 + step * 0.5) * beat, 0.17);
    });
  });
  return at - start;
}

const MUSIC = { natal: scoreCarol, estrelinha: scoreStar, alegria: scoreJoy } as const;
export type MusicName = keyof typeof MUSIC;

export function scoreOpening(audio: BaseAudioContext, out: AudioNode, start: number) {
  air(audio, out, start, 0.9, 300, 5200, 0.5);
  [60, 64, 67, 72, 76, 79, 84, 88, 91, 96].forEach((midi, step) => {
    bell(audio, out, midi, start + 0.05 + step * 0.055, 0.42);
  });
  for (const midi of [48, 60, 67, 76, 86]) bell(audio, out, midi, start + 0.7, 0.5);
}

type Score = (audio: BaseAudioContext, out: GainNode, at: number) => void;

function play(score: Score): GainNode | null {
  const sound = speaker();
  if (!sound) {
    return null;
  }
  const track = sound.audio.createGain();
  track.connect(sound.out);
  score(sound.audio, track, sound.audio.currentTime + 0.03);
  return track;
}

/** A música que está tocando, para poder parar. */
let music: GainNode | null = null;

/** Abaixa a música até sumir (ao abrir o presente, sair da tela ou desligar o som). */
export function stopMusic(): void {
  if (music) {
    const { gain, context: audio } = music;
    gain.setTargetAtTime(0, audio.currentTime, 0.12);
    music = null;
  }
}

/** A caixinha de música do presente. */
export const playMusic = (name: MusicName) => {
  stopMusic();
  music = play(MUSIC[name]);
};

/** A caixa sacudindo: papel e fita. */
export const playShake = () => {
  play((audio, out, at) => {
    [0, 0.2, 0.42, 0.62, 0.84].forEach((delay, index) => {
      air(audio, out, at + delay, 0.15, 2600 + index * 300, 1500, 0.32);
    });
  });
};

/** A luz entrando na caixa: um sopro que sobe, três batidas cada vez mais fortes e um tremor no fim. */
export const playCharge = () => {
  play((audio, out, at) => {
    air(audio, out, at, 1.75, 180, 3600, 0.42);
    [0.28, 0.72, 1.12].forEach((delay, index) => {
      const thump = audio.createOscillator();
      const volume = audio.createGain();
      const when = at + delay;
      thump.frequency.setValueAtTime(130 + index * 14, when);
      thump.frequency.exponentialRampToValueAtTime(42, when + 0.22);
      volume.gain.setValueAtTime(0.0001, when);
      volume.gain.linearRampToValueAtTime(0.55 + index * 0.2, when + 0.012);
      volume.gain.exponentialRampToValueAtTime(0.0004, when + 0.32);
      thump.connect(volume);
      volume.connect(out);
      thump.start(when);
      thump.stop(when + 0.36);
      air(audio, out, when, 0.14, 2600 + index * 300, 1500, 0.22);
    });
    [60, 64, 67, 71, 74].forEach((midi, step) => {
      bell(audio, out, midi + 12, at + 1.18 + step * 0.1, 0.12 + step * 0.05);
    });
  });
};

/** A tampa voando e o acorde. */
export const playOpening = () => {
  play(scoreOpening);
};

/** Um item saindo: três notas, cada vez um pouco mais agudas. */
export const playItem = (index: number) => {
  play((audio, out, at) => {
    const root = 72 + ([0, 2, 4, 5, 7, 9, 12][index % 7] ?? 0);
    [0, 4, 7].forEach((step, order) => {
      bell(audio, out, root + step, at + order * 0.09, 0.45);
    });
  });
};
