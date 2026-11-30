/**
 * Ses efektleri: hepsi Web Audio ile anlık üretilir, ses dosyası yok.
 * Tarayıcılar sesi ilk dokunuştan önce açmaz; unlockAudio() ilk etkileşimde çağrılır.
 */
const MUTE_KEY = 'gedik.muted';
const CANNON_MUTE_KEY = 'gedik.cannonMuted';

let ctx: AudioContext | null = null;
let master: GainNode | null = null;
let noise: AudioBuffer | null = null;
let muted = (() => {
  try {
    return localStorage.getItem(MUTE_KEY) === '1';
  } catch {
    return false;
  }
})();

function ac(): AudioContext | null {
  if (typeof window === 'undefined' || !('AudioContext' in window)) return null;
  if (!ctx) {
    ctx = new AudioContext();
    master = ctx.createGain();
    master.gain.value = 0.7;
    master.connect(ctx.destination);
    noise = ctx.createBuffer(1, ctx.sampleRate * 3, ctx.sampleRate);
    const d = noise.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  }
  return ctx;
}

export function unlockAudio() {
  const c = ac();
  if (c && c.state === 'suspended') void c.resume();
}

let cannonMuted = (() => {
  try {
    return localStorage.getItem(CANNON_MUTE_KEY) === '1';
  } catch {
    return false;
  }
})();

export const isMuted = () => muted;

/** Sadece süs toplarının sesi; diğer sesleri etkilemez. */
export const isCannonMuted = () => cannonMuted;
export function setCannonMuted(m: boolean) {
  cannonMuted = m;
  try {
    localStorage.setItem(CANNON_MUTE_KEY, m ? '1' : '0');
  } catch {
    /* yoksa sorun değil */
  }
}
export function setMuted(m: boolean) {
  muted = m;
  try {
    localStorage.setItem(MUTE_KEY, m ? '1' : '0');
  } catch {
    /* yoksa sorun değil */
  }
}

function envelope(c: AudioContext, t: number, gain: number, attack: number, dur: number) {
  const g = c.createGain();
  g.gain.setValueAtTime(0.0001, t);
  g.gain.linearRampToValueAtTime(gain, t + attack);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  g.connect(master!);
  return g;
}

interface NoiseOpts {
  at?: number;
  dur: number;
  type: BiquadFilterType;
  freq: number;
  freqEnd?: number;
  q?: number;
  gain: number;
  attack?: number;
}

function playNoise(c: AudioContext, o: NoiseOpts) {
  const t = c.currentTime + (o.at ?? 0);
  const src = c.createBufferSource();
  src.buffer = noise;
  src.loop = true;
  const f = c.createBiquadFilter();
  f.type = o.type;
  f.frequency.setValueAtTime(o.freq, t);
  if (o.freqEnd) f.frequency.exponentialRampToValueAtTime(o.freqEnd, t + o.dur);
  f.Q.value = o.q ?? 1;
  src.connect(f).connect(envelope(c, t, o.gain, o.attack ?? 0.004, o.dur));
  src.start(t, Math.random() * 2);
  src.stop(t + o.dur + 0.05);
}

interface ToneOpts {
  at?: number;
  dur: number;
  freq: number;
  freqEnd?: number;
  type?: OscillatorType;
  gain: number;
  attack?: number;
}

function playTone(c: AudioContext, o: ToneOpts) {
  const t = c.currentTime + (o.at ?? 0);
  const osc = c.createOscillator();
  osc.type = o.type ?? 'sine';
  osc.frequency.setValueAtTime(o.freq, t);
  if (o.freqEnd) osc.frequency.exponentialRampToValueAtTime(o.freqEnd, t + o.dur);
  osc.connect(envelope(c, t, o.gain, o.attack ?? 0.003, o.dur));
  osc.start(t);
  osc.stop(t + o.dur + 0.05);
}

function run(fn: (c: AudioContext) => void) {
  if (muted) return;
  const c = ac();
  if (!c) return;
  if (c.state === 'suspended') void c.resume();
  fn(c);
}

const r = (a: number, b: number) => a + Math.random() * (b - a);

export const sfx = {
  /** Kazma: toprağa üç vuruş, her vuruşta küçük bir metal tınısı. */
  dig: () =>
    run((c) => {
      for (let i = 0; i < 3; i++) {
        const at = i * 0.17;
        playNoise(c, { at, dur: 0.09, type: 'lowpass', freq: 500, gain: 0.55 });
        playNoise(c, { at, dur: 0.05, type: 'bandpass', freq: 2600, q: 4, gain: 0.35 });
        playTone(c, { at, dur: 0.14, freq: r(1700, 2100), type: 'triangle', gain: 0.07 });
      }
    }),

  /** Göçük: derin gürleme ve düşen taşlar. */
  rockfall: () =>
    run((c) => {
      playNoise(c, { dur: 1.6, type: 'lowpass', freq: 280, freqEnd: 90, gain: 0.9, attack: 0.08 });
      for (let i = 0; i < 7; i++) {
        const at = r(0.1, 1.1);
        playTone(c, { at, dur: 0.18, freq: r(80, 130), freqEnd: 40, gain: 0.45 });
        playNoise(c, { at, dur: 0.07, type: 'bandpass', freq: r(700, 1400), q: 2, gain: 0.25 });
      }
    }),

  /** Barut patlaması: çatırtı, gürleme ve derin bir darbe. */
  explosion: () =>
    run((c) => {
      playNoise(c, { dur: 3, type: 'lowpass', freq: 4000, freqEnd: 70, gain: 1.3, attack: 0.005 });
      playTone(c, { dur: 1.6, freq: 75, freqEnd: 24, gain: 1.1, attack: 0.005 });
      for (let i = 0; i < 26; i++) {
        playNoise(c, { at: r(0.05, 1.8), dur: 0.03, type: 'highpass', freq: 2500, gain: r(0.1, 0.3) });
      }
    }),

  /** Alet kırılması. */
  crack: () =>
    run((c) => {
      playNoise(c, { dur: 0.06, type: 'highpass', freq: 3000, gain: 0.6 });
      playTone(c, { dur: 0.16, freq: 240, freqEnd: 70, type: 'square', gain: 0.12 });
    }),

  /** Tamir: iki çekiç tınısı. */
  repair: () =>
    run((c) => {
      playTone(c, { dur: 0.3, freq: 1250, type: 'triangle', gain: 0.18 });
      playTone(c, { at: 0.18, dur: 0.35, freq: 1560, type: 'triangle', gain: 0.18 });
    }),

  /** Su baskını: akan su ve kabarcıklar. */
  flood: () =>
    run((c) => {
      playNoise(c, { dur: 1.8, type: 'bandpass', freq: 500, freqEnd: 1300, q: 1.5, gain: 0.6, attack: 0.2 });
      for (let i = 0; i < 10; i++) playTone(c, { at: r(0.1, 1.4), dur: 0.08, freq: r(300, 700), freqEnd: r(800, 1200), gain: 0.08 });
    }),

  /** Bizans pususu: kılıç çekilmesi. */
  ambush: () =>
    run((c) => {
      playNoise(c, { dur: 0.5, type: 'highpass', freq: 4000, freqEnd: 7000, gain: 0.35, attack: 0.08 });
      playTone(c, { dur: 0.6, freq: 880, freqEnd: 860, type: 'sawtooth', gain: 0.06 });
    }),

  /** Uzaktan top atışı: boğuk gümbürtü, ardından surda gülle çarpması. Kasıtlı olarak kısık. */
  cannon: () =>
    !cannonMuted &&
    run((c) => {
      playNoise(c, { dur: 1.3, type: 'lowpass', freq: 900, freqEnd: 70, gain: 0.32, attack: 0.004 });
      playTone(c, { dur: 0.9, freq: 58, freqEnd: 28, gain: 0.35, attack: 0.004 });
      playNoise(c, { at: 1.1, dur: 0.35, type: 'lowpass', freq: 500, freqEnd: 120, gain: 0.18 });
      playTone(c, { at: 1.1, dur: 0.25, freq: 90, freqEnd: 40, gain: 0.15 });
    }),

  /** Sıra sende. */
  turn: () =>
    run((c) => {
      playTone(c, { dur: 0.18, freq: 660, gain: 0.22 });
      playTone(c, { at: 0.16, dur: 0.3, freq: 990, gain: 0.22 });
    }),

  /** Kart seçimi. */
  tick: () => run((c) => playTone(c, { dur: 0.05, freq: 1300, gain: 0.05 })),
};

export function vibrate(pattern: number | number[]) {
  if (muted) return;
  try {
    navigator.vibrate?.(pattern);
  } catch {
    /* desteklenmiyor */
  }
}
